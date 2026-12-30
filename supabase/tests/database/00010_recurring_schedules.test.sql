begin;
set local search_path = public, extensions;
select plan(47);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-000000001001', 'recurring-owner@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000001002', 'recurring-peer@example.test', 'authenticated', 'authenticated');
insert into public.categories (id, user_id, name, type) values
  ('00000000-0000-0000-0000-000000001011', '00000000-0000-0000-0000-000000001001', 'Media', 'expense');
insert into public.categories (id, user_id, name, type) values
  ('00000000-0000-0000-0000-000000001012', '00000000-0000-0000-0000-000000001002', 'Private', 'expense'),
  ('00000000-0000-0000-0000-000000001013', '00000000-0000-0000-0000-000000001001', 'Salary', 'income');
insert into public.bank_cards (id, user_id, card_name, card_type, balance, is_hidden) values
  ('00000000-0000-0000-0000-000000001021', '00000000-0000-0000-0000-000000001001', 'Daily', 'debit', 10000, false),
  ('00000000-0000-0000-0000-000000001022', '00000000-0000-0000-0000-000000001002', 'Other', 'debit', 10000, false),
  ('00000000-0000-0000-0000-000000001023', '00000000-0000-0000-0000-000000001001', 'Hidden', 'debit', 10000, true);
insert into public.e_wallets (id, user_id, wallet_name, wallet_type, balance) values
  ('00000000-0000-0000-0000-000000001024', '00000000-0000-0000-0000-000000001001', 'Personal', 'gcash', 200),
  ('00000000-0000-0000-0000-000000001025', '00000000-0000-0000-0000-000000001001', 'Lent', 'lent', 200);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000001001';
set local role authenticated;
select (now() at time zone 'Asia/Manila')::date as today \gset
select is(
  public.create_recurring_schedule_checked(
    '00000000-0000-0000-0000-000000001031', 'Netflix', 549,
    '00000000-0000-0000-0000-000000001011', :'today'
  ),
  '00000000-0000-0000-0000-000000001031'::uuid, 'Creating a monthly subscription returns the requested identity'
);
select is(
  (select amount from public.recurring_occurrences where sequence_no = 1),
  549.00::numeric, 'The first obligation has the expected amount'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Bill', 1, '00000000-0000-0000-0000-000000001012', current_date)$$,
  'P0002', null, 'Reject a private category owned by someone else'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Bill', 1, '00000000-0000-0000-0000-000000001013', current_date)$$,
  'P0002', null, 'Reject income categories'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Bill', 1, '00000000-0000-0000-0000-000000001011', current_date, '00000000-0000-0000-0000-000000001022')$$,
  'P0002', null, 'Reject a card that belongs to someone else'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Bill', 1, '00000000-0000-0000-0000-000000001011', current_date, '00000000-0000-0000-0000-000000001023')$$,
  'P0002', null, 'Reject hidden cards'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Bill', 1, '00000000-0000-0000-0000-000000001011', current_date, null, '00000000-0000-0000-0000-000000001025')$$,
  'P0002', null, 'A lent balance is not a payment source'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Bill', 0.009, '00000000-0000-0000-0000-000000001011', current_date)$$,
  '23514', null, 'Reject excess precision instead of rounding a financial obligation'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Bill', 'NaN', '00000000-0000-0000-0000-000000001011', current_date)$$,
  '23514', null, 'Reject non-finite money'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), ' ', 10, '00000000-0000-0000-0000-000000001011', current_date)$$,
  '23514', null, 'Reject a blank name'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Bill', 0, '00000000-0000-0000-0000-000000001011', current_date)$$,
  '23514', null, 'Reject a zero amount'
);
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Bill', 10, '00000000-0000-0000-0000-000000001011', current_date, p_reminder_days => 4)$$,
  '23514', null, 'Reject out of range reminder leads'
);
select is((select count(*) from public.recurring_schedules), 1::bigint, 'Rejected inputs leave no schedules');
select is(
  (select due_date from public.recurring_occurrences where sequence_no = 2),
  (:'today'::date + interval '1 month')::date, 'Initial synchronization also covers the next month'
);
select public.create_recurring_schedule_checked(
  '00000000-0000-0000-0000-000000001032', ' Web hosting ', 149.50, '00000000-0000-0000-0000-000000001011',
  '2024-01-31', '00000000-0000-0000-0000-000000001021', null, '  Monthly ', null
);
select is(
  (select array_agg(due_date order by sequence_no) from public.recurring_occurrences
    where schedule_id = '00000000-0000-0000-0000-000000001032' and sequence_no <= 3),
  array[date '2024-01-31', date '2024-02-29', date '2024-03-31'], 'Clamp February without losing the original day'
);
select ok((select name = 'Web hosting' and note = 'Monthly' and reminder_days is null
  from public.recurring_schedules where id = '00000000-0000-0000-0000-000000001032'), 'Trim text and preserve reminders Off');
select is(
  (select count(*) from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001032'),
  (select count(*) from generate_series(0, 3600) as s
    where (date '2024-01-31' + make_interval(months => s))::date <= :'today'::date + 45),
  'A long absence is recovered once through a 45-day horizon'
);
select public.create_recurring_schedule_checked(
  '00000000-0000-0000-0000-000000001033', 'Later', 12345678.90, '00000000-0000-0000-0000-000000001011',
  :'today'::date + 300, null, '00000000-0000-0000-0000-000000001024'
);
select is((select count(*) from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001033'),
  1::bigint, 'Always expose the first date of a far-future schedule');
select array_agg(id order by id) as occurrence_ids from public.recurring_occurrences \gset
select public.sync_recurring_occurrences_checked();
select public.sync_recurring_occurrences_checked();
select is((select array_agg(id order by id) from public.recurring_occurrences), :'occurrence_ids'::uuid[], 'Resume and retry preserve occurrence identities');
select is(
  public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001031', 'Netflix', 549,
    '00000000-0000-0000-0000-000000001011', :'today'),
  '00000000-0000-0000-0000-000000001031'::uuid, 'Retrying the same request returns its schedule'
);
reset role;
update public.bank_cards set is_hidden = true, status = 'archived', is_active = false
  where id = '00000000-0000-0000-0000-000000001021';
set local role authenticated;
select is(
  public.create_recurring_schedule_checked(
    '00000000-0000-0000-0000-000000001032', ' Web hosting ', 149.50, '00000000-0000-0000-0000-000000001011',
    '2024-01-31', '00000000-0000-0000-0000-000000001021', null, '  Monthly ', null
  ),
  '00000000-0000-0000-0000-000000001032'::uuid, 'Identical retry still succeeds after linked card is archived and hidden'
);
reset role;
update public.bank_cards set is_hidden = false, status = 'active', is_active = true
  where id = '00000000-0000-0000-0000-000000001021';
set local role authenticated;
select throws_ok(
  $$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Too far', 10, '00000000-0000-0000-0000-000000001011', '9999-11-01')$$,
  '23514', null, 'Reject start dates past October 9999'
);
select is(
  public.create_recurring_schedule_checked(
    '00000000-0000-0000-0000-000000001035', 'Max date', 10, '00000000-0000-0000-0000-000000001011', '9999-10-31'
  ),
  '00000000-0000-0000-0000-000000001035'::uuid, 'Accept maximum supported anchor date'
);
select is(
  (select count(*) from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001035'),
  1::bigint, 'Maximum anchor produces one occurrence without date overflow'
);
select public.create_recurring_schedule_checked(
  '00000000-0000-0000-0000-000000001036', 'Century', 25, '00000000-0000-0000-0000-000000001011', '1900-01-01'
);
select is(
  (select count(*) from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001036'),
  (select count(*) from generate_series(0, 2000) as s
    where (date '1900-01-01' + make_interval(months => s))::date <= :'today'::date + 45),
  'Worst-case 1900-01-01 anchor generates every expected occurrence in one pass'
);
reset role;
delete from public.recurring_schedules where id in ('00000000-0000-0000-0000-000000001035', '00000000-0000-0000-0000-000000001036');
set local role authenticated;
select throws_ok(
  format('select public.create_recurring_schedule_checked(%L, ''Netflix'', 599, %L, %L)',
    '00000000-0000-0000-0000-000000001031', '00000000-0000-0000-0000-000000001011', :'today'),
  '23505', null, 'Reusing the identity with a different amount is rejected'
);
select is((select balance from public.bank_cards where id = '00000000-0000-0000-0000-000000001021'), 10000::numeric, 'Card is unchanged');
select is((select balance from public.e_wallets where id = '00000000-0000-0000-0000-000000001024'), 200::numeric, 'Wallet is unchanged');
select is((select count(*) from public.transactions), 0::bigint, 'No ledger entry was written');
select is((select count(*) from public.budgets), 0::bigint, 'No budget was created');
select is((select count(*) from public.monthly_reports), 0::bigint, 'No financial report was created');
select is((select count(*) from public.debts), 0::bigint, 'A subscription does not create a liability');
select throws_ok(
  $$update public.recurring_schedules set amount = 1$$, '42501', null, 'Schedules cannot be changed by direct writes'
);
select throws_ok(
  $$delete from public.recurring_occurrences$$, '42501', null, 'History cannot be removed by direct writes'
);
select ok(not has_function_privilege('anon','public.sync_recurring_occurrences_checked()','execute'), 'Visitors cannot run catch-up');
select ok(not has_table_privilege('anon','public.recurring_occurrences','select'), 'Visitors cannot read occurrence data');
reset role;
select ok(not has_function_privilege('authenticated','private.fill_recurring_schedule(public.recurring_schedules)','execute'),
  'Clients cannot supply their own schedule rows to the generator');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000001002';
select is((select count(*) from public.recurring_schedules), 0::bigint, 'Another user cannot read schedules');
select is((select count(*) from public.recurring_occurrences), 0::bigint, 'Another user cannot read history');
select throws_ok(
  $$select public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001031', 'Netflix', 549,
    '00000000-0000-0000-0000-000000001012', current_date)$$,
  '23505', null, 'A different owner cannot reuse the schedule identifier'
);
select public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001034', 'Peer plan', 700,
    '00000000-0000-0000-0000-000000001012', current_date);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000001001';
reset role;
delete from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001032' and sequence_no > 2;
set local role authenticated;
set local time zone 'America/Los_Angeles';
select public.sync_recurring_occurrences_checked();
select is((select count(*) from public.recurring_occurrences), cardinality(:'occurrence_ids'::uuid[])::bigint,
  'Resume after prolonged inactivity generates all missing periods even when the device travels');
select lives_ok($$select public.delete_user_data_checked()$$, 'User data deletion includes tracked obligations');
reset role;
select is((select count(*) from public.recurring_schedules where user_id = auth.uid()), 0::bigint, 'No remaining private schedules');
select is((select count(*) from public.recurring_occurrences where user_id = auth.uid()), 0::bigint, 'No remaining private occurrences');
select is((select count(*) from public.recurring_schedules where user_id <> auth.uid()), 1::bigint, 'Another owner keeps their plan');
select ok(exists(select 1 from public.recurring_occurrences where user_id <> auth.uid()), 'Another owner keeps their history');
set local request.jwt.claim.sub = '';
set local role authenticated;
select throws_ok($$select public.sync_recurring_occurrences_checked()$$, '42501', null, 'A missing user identity fails closed');
select * from finish();
rollback;
