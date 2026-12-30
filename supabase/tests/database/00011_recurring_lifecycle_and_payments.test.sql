begin;
set local search_path = public, extensions;
select no_plan();

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-000000001101', 'lifecycle-owner@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000001102', 'lifecycle-peer@example.test', 'authenticated', 'authenticated');
insert into public.categories (id, user_id, name, type) values
  ('00000000-0000-0000-0000-000000001111', '00000000-0000-0000-0000-000000001101', 'Media', 'expense');
insert into public.bank_cards (id, user_id, card_name, card_type, balance, is_hidden) values
  ('00000000-0000-0000-0000-000000001121', '00000000-0000-0000-0000-000000001101', 'Daily', 'debit', 10000, false),
  ('00000000-0000-0000-0000-000000001122', '00000000-0000-0000-0000-000000001102', 'Peer card', 'debit', 10000, false);

create function pg_temp.plan(p_id text) returns public.recurring_schedules language sql as
  $$select s from public.recurring_schedules s where id = p_id::uuid$$;
create function pg_temp.item(p_id text, p_sequence integer) returns public.recurring_occurrences language sql as
  $$select o from public.recurring_occurrences o where schedule_id = p_id::uuid and sequence_no = p_sequence$$;
create function pg_temp.card() returns numeric language sql as
  $$select balance from public.bank_cards where id = '00000000-0000-0000-0000-000000001121'$$;
create function pg_temp.pay(p_request uuid, p_item uuid, p_amount numeric default 549) returns jsonb language sql as
  $$select public.record_recurring_expense_checked(p_request, p_item, p_amount, private_today.d,
    '00000000-0000-0000-0000-000000001111', '00000000-0000-0000-0000-000000001121')
    from (select (statement_timestamp() at time zone 'Asia/Manila')::date as d) private_today$$;
create function pg_temp.repay(p_request uuid, p_item uuid, p_amount numeric) returns jsonb language sql as
  $$select public.record_recurring_repayment_checked(p_request, p_item, p_amount,
    (statement_timestamp() at time zone 'Asia/Manila')::date, '00000000-0000-0000-0000-000000001121')$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000001101';
set local role authenticated;
select (now() at time zone 'Asia/Manila')::date as today \gset

select public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001131', 'Leap', 100,
  '00000000-0000-0000-0000-000000001111', '2020-02-29', p_interval_unit => 'year', p_end_date => '2025-02-28');
select is((select array_agg(due_date order by sequence_no) from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001131'),
  array['2020-02-29','2021-02-28','2022-02-28','2023-02-28','2024-02-29','2025-02-28']::date[],
  'An annual February 29 plan clamps, recovers in leap years and includes its end date');
select public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001132', 'Weekly', 100,
  '00000000-0000-0000-0000-000000001111', '2025-01-01', p_interval_unit => 'week', p_interval_count => 2, p_installment_count => 3);
select is((select array_agg(due_date order by sequence_no) from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001132'),
  array['2025-01-01','2025-01-15','2025-01-29']::date[], 'Every two weeks stops at the installment count');
select public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001133', 'Quarterly', 100,
  '00000000-0000-0000-0000-000000001111', '2024-11-30', p_interval_count => 3, p_installment_count => 4);
select is((select array_agg(due_date order by sequence_no) from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001133'),
  array['2024-11-30','2025-02-28','2025-05-30','2025-08-30']::date[], 'Quarterly dates recover the original day');
select public.sync_recurring_occurrences_checked();
select is((select count(*) from public.recurring_occurrences), 13::bigint, 'Repeated catch-up adds nothing past the limits');
select throws_ok($$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Both', 1,
  '00000000-0000-0000-0000-000000001111', current_date, p_end_date => current_date + 90, p_installment_count => 2)$$,
  '23514', null, 'Reject contradictory limits');
select throws_ok($$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Zero', 1,
  '00000000-0000-0000-0000-000000001111', current_date, p_interval_count => 0)$$, '23514', null, 'Reject a zero interval');
select throws_ok($$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Early end', 1,
  '00000000-0000-0000-0000-000000001111', current_date, p_end_date => current_date - 1)$$, '23514', null, 'Reject an end before the start');
select public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001134', 'Domain', 100,
  '00000000-0000-0000-0000-000000001111', :'today', p_interval_unit => 'year');
select is((select count(*) from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001134'),
  1::bigint, 'A yearly plan starts with only the current obligation');
select pg_temp.pay('00000000-0000-0000-0000-000000001191', (pg_temp.item('00000000-0000-0000-0000-000000001134', 1)).id, 100);
select is((pg_temp.item('00000000-0000-0000-0000-000000001134', 2)).due_date, (:'today'::date + interval '1 year')::date,
  'Paying a yearly bill reveals its next due date');
select public.delete_transaction((select transaction_id from public.recurring_payments where id = '00000000-0000-0000-0000-000000001191'));

select public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', 'Netflix', 549,
  '00000000-0000-0000-0000-000000001111', (date_trunc('month', :'today'::date) - interval '3 months' + interval '30 days')::date);
select public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001142', 'Music', 549,
  '00000000-0000-0000-0000-000000001111', '2026-01-31', p_installment_count => 6);
select pg_temp.pay('00000000-0000-0000-0000-000000001192', (pg_temp.item('00000000-0000-0000-0000-000000001142', 1)).id);
select pg_temp.pay('00000000-0000-0000-0000-000000001193', (pg_temp.item('00000000-0000-0000-0000-000000001142', 2)).id);
select public.update_recurring_occurrence_checked((pg_temp.item('00000000-0000-0000-0000-000000001142', 5)).id,
  (pg_temp.plan('00000000-0000-0000-0000-000000001142')).version, '2026-06-03', 700, 'Promo ended');
select ok((pg_temp.item('00000000-0000-0000-0000-000000001142', 5)).scheduled_date = '2026-05-31'
  and (pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).due_date = '2026-06-30',
  'Moving one bill leaves later anchored dates intact');
select array_agg(id order by sequence_no) as music_ids from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001142' \gset
select (pg_temp.plan('00000000-0000-0000-0000-000000001142')).version as music_version \gset
select public.update_recurring_schedule_checked('00000000-0000-0000-0000-000000001142', :music_version, 3, '2026-03-31',
  'Music', 599, '00000000-0000-0000-0000-000000001111', null, null, null, 3, 'month', 1, null, 6);
select is((select array_agg(amount order by sequence_no) from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001142'), array[549,549,599,599,700,599]::numeric[],
  'A March price change keeps paid months and the one-off amount');
select is((select array_agg(due_date order by sequence_no) from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001142'),
  array['2026-01-31','2026-02-28','2026-03-31','2026-04-30','2026-06-03','2026-06-30']::date[],
  'A price change preserves the original month-end day');
select is((select array_agg(id order by sequence_no) from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001142'), :'music_ids'::uuid[], 'Editing keeps every occurrence identity');
select is((select array_agg(amount) from public.transactions where description = 'Music'), array[549,549]::numeric[],
  'Recorded January and February transactions are unchanged');
select is((select array_agg(amount order by created_at) from public.recurring_schedule_terms
  where schedule_id = '00000000-0000-0000-0000-000000001142'), array[549,599]::numeric[], 'Both sets of terms are retained');
select lives_ok(format($$select public.update_recurring_schedule_checked('00000000-0000-0000-0000-000000001142', %s, 3, '2026-03-31',
  'Music', 599, '00000000-0000-0000-0000-000000001111', null, null, null, 3, 'month', 1, null, 6)$$, :music_version),
  'Retrying the applied edit succeeds');
select is((select count(*) from public.recurring_schedule_terms where schedule_id = '00000000-0000-0000-0000-000000001142'),
  2::bigint, 'A retried edit is applied once');
select throws_ok(format($$select public.update_recurring_schedule_checked('00000000-0000-0000-0000-000000001142', %s, 3, '2026-03-31',
  'Music', 649, '00000000-0000-0000-0000-000000001111', null, null, null, 3, 'month', 1, null, 6)$$, :music_version),
  '23505', null, 'A stale edit from another device is rejected');
select throws_ok(format($$select public.update_recurring_occurrence_checked(%L, %s, '2026-02-01', 1)$$,
  (pg_temp.item('00000000-0000-0000-0000-000000001142', 1)).id, (pg_temp.plan('00000000-0000-0000-0000-000000001142')).version),
  '22023', null, 'A paid occurrence cannot be rewritten');
select throws_ok(format($$select public.update_recurring_schedule_checked('00000000-0000-0000-0000-000000001142', %s, 3, '2026-03-31',
  'Music', 599, '00000000-0000-0000-0000-000000001111', null, null, null, 3, 'month', 1, null, 4)$$,
  (pg_temp.plan('00000000-0000-0000-0000-000000001142')).version), '22023', null, 'A new limit cannot cut off a changed payment');

select (pg_temp.item('00000000-0000-0000-0000-000000001142', 3)).id as skipped \gset
select (pg_temp.plan('00000000-0000-0000-0000-000000001142')).version as before_skip \gset
select public.skip_recurring_occurrence_checked(:'skipped', :before_skip);
select public.skip_recurring_occurrence_checked(:'skipped', :before_skip);
select ok((pg_temp.item('00000000-0000-0000-0000-000000001142', 3)).status = 'skipped'
  and (pg_temp.item('00000000-0000-0000-0000-000000001142', 4)).due_date = '2026-04-30',
  'Skipping is repeatable and preserves later dates');
select throws_ok(format($$select pg_temp.pay(gen_random_uuid(), %L)$$, :'skipped'), '22023', null, 'A skipped payment cannot be recorded');

select is(pg_temp.card(), 8902::numeric, 'Only confirmed payments changed the card');
select (pg_temp.item('00000000-0000-0000-0000-000000001142', 4)).id as target \gset
select is(pg_temp.pay('00000000-0000-0000-0000-000000001194', :'target') ->> 'ledger_id',
  pg_temp.pay('00000000-0000-0000-0000-000000001194', :'target') ->> 'ledger_id', 'A repeated request returns the original expense');
select is(pg_temp.card(), 8353::numeric, 'A repeated request deducts once');
select throws_ok(format($$select pg_temp.pay('00000000-0000-0000-0000-000000001194', %L, 1)$$, :'target'),
  '23505', null, 'A request identity cannot be reused for another amount');
select throws_ok(format($$select pg_temp.pay(gen_random_uuid(), %L)$$, :'target'), '23505', null,
  'A different request cannot fulfill a paid occurrence');
select (pg_temp.item('00000000-0000-0000-0000-000000001142', 5)).id as fifth \gset
select throws_ok(format($$select pg_temp.pay(gen_random_uuid(), %L, 9000)$$, :'fifth'), 'P0001', null, 'Reject an insufficient balance');
select throws_ok(format($$select public.record_recurring_expense_checked(gen_random_uuid(), %L, 1, current_date + 5,
  '00000000-0000-0000-0000-000000001111', '00000000-0000-0000-0000-000000001121')$$, :'fifth'), '22023', null, 'Reject a future payment date');
select throws_ok(format($$select public.record_recurring_expense_checked(gen_random_uuid(), %L, 1, current_date - 5,
  '00000000-0000-0000-0000-000000001111', '00000000-0000-0000-0000-000000001122')$$, :'fifth'), 'P0002', null, 'Reject another owner''s card');
select throws_ok(format($$select public.record_recurring_repayment_checked(gen_random_uuid(), %L, 1, current_date - 5,
  '00000000-0000-0000-0000-000000001121')$$, :'fifth'), '22023', null, 'A subscription is not a debt repayment');
reset role;
create function pg_temp.fail_association() returns trigger language plpgsql as $$begin raise exception 'association failed'; end$$;
create trigger fail_association before insert on public.recurring_payments for each row execute function pg_temp.fail_association();
set local role authenticated;
select throws_ok(format($$select pg_temp.pay(gen_random_uuid(), %L)$$, :'fifth'), 'P0001', 'association failed', 'A failed association aborts');
select ok(pg_temp.card() = 8353 and (select count(*) from public.transactions) = 3, 'A failed association leaves no expense or deduction');
reset role;
drop trigger fail_association on public.recurring_payments;
set local role authenticated;

select pg_temp.pay('00000000-0000-0000-0000-000000001195', :'fifth', 700);
select pg_temp.pay('00000000-0000-0000-0000-000000001196', (pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).id, 650);
select is((pg_temp.plan('00000000-0000-0000-0000-000000001142')).status, 'completed', 'A finite plan completes once every item is resolved');
select public.delete_transaction((select transaction_id from public.recurring_payments where id = '00000000-0000-0000-0000-000000001196'));
select ok((select status = 'reversed' and original_amount = 650 and reversed_at is not null and transaction_id is null
    and ledger_id is not null and source_name = 'Daily' from public.recurring_payments where id = '00000000-0000-0000-0000-000000001196'),
  'Deleting from Activity preserves the payment evidence');
select ok((pg_temp.plan('00000000-0000-0000-0000-000000001142')).status = 'active'
  and (pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).status = 'open'
  and (pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).reopened_count = 1,
  'A reversal reopens the obligation and its plan');
select is(pg_temp.card(), 7653::numeric, 'A deleted expense is refunded once');
select public.update_transaction_checked(600, '00000000-0000-0000-0000-000000001121', '00000000-0000-0000-0000-000000001111', 'Music',
  (select transaction_id from public.recurring_payments where id = '00000000-0000-0000-0000-000000001195'), 'card', null, null,
  '2026-06-01', 'expense', null, 0);
select ok((select amount = 600 and original_amount = 700 and payment_date = '2026-06-01' and status = 'completed'
  from public.recurring_payments where id = '00000000-0000-0000-0000-000000001195'), 'A corrected amount follows Activity and keeps the original');
select public.update_transaction_checked(600, '00000000-0000-0000-0000-000000001121',
  (select id from public.categories where type = 'income' and user_id is null limit 1), 'Refund',
  (select transaction_id from public.recurring_payments where id = '00000000-0000-0000-0000-000000001195'), 'card', null, null,
  '2026-06-01', 'income', null, 0);
select is((pg_temp.item('00000000-0000-0000-0000-000000001142', 5)).status, 'open', 'Changing the expense into income reopens the bill');

select public.record_transaction_checked(549, '00000000-0000-0000-0000-000000001121', '00000000-0000-0000-0000-000000001111',
  'Music June', 'card', null, null, '2026-06-30', 'expense', null) as manual \gset
select public.record_transaction_checked(549, '00000000-0000-0000-0000-000000001121', '00000000-0000-0000-0000-000000001111',
  'Music June', 'card', null, null, '2026-06-30', 'expense', null) as twin \gset
select pg_temp.card() as before_link \gset
select count(*) as ledger_count from public.transactions \gset
select is((select count(*) from public.list_recurring_candidates_checked((pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).id)
  where description = 'Music June' and matches_name and matches_category), 2::bigint, 'Identical expenses are both offered');
select public.link_recurring_payment_checked('00000000-0000-0000-0000-000000001197',
  (pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).id, :'manual');
select public.link_recurring_payment_checked('00000000-0000-0000-0000-000000001197',
  (pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).id, :'manual');
select ok((pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).status = 'paid' and pg_temp.card() = :before_link
  and (select count(*) from public.transactions) = :ledger_count, 'Linking changes progress without touching money');
select throws_ok(format($$select public.link_recurring_payment_checked(gen_random_uuid(), %L, %L)$$, :'fifth', :'manual'),
  '23505', null, 'An expense cannot cover two bills');
select is((select count(*) from public.list_recurring_candidates_checked(:'fifth') where ledger_id = :'manual'), 0::bigint,
  'A linked expense is no longer offered');
select throws_ok($$select public.unlink_recurring_payment_checked('00000000-0000-0000-0000-000000001194')$$, '22023', null,
  'A recorded payment must be reversed, not unlinked');
select public.unlink_recurring_payment_checked('00000000-0000-0000-0000-000000001197');
select ok((pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).status = 'open' and pg_temp.card() = :before_link,
  'Unlinking reopens the bill without a refund');
select public.link_recurring_payment_checked('00000000-0000-0000-0000-000000001198',
  (pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).id, :'twin');
select public.delete_transaction(:'twin');
select is((pg_temp.item('00000000-0000-0000-0000-000000001142', 6)).status, 'open', 'Deleting a linked expense reopens the bill');

select count(*) as due_before from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001141' and due_date <= :'today' \gset
select (pg_temp.plan('00000000-0000-0000-0000-000000001141')).version as pause_version \gset
select public.pause_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', :pause_version);
select public.pause_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', :pause_version);
select public.sync_recurring_occurrences_checked();
select ok((select count(*) = :due_before and bool_and(due_date <= :'today') from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001141'), 'Pausing keeps due items and suppresses future ones');
reset role;
update public.recurring_schedules set paused_on = :'today'::date - 100 where id = '00000000-0000-0000-0000-000000001141';
delete from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001141' and due_date > :'today'::date - 100;
set local role authenticated;
select throws_ok($$select public.resume_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', 1)$$, '23505', null, 'Reject a stale resume');
select coalesce(max(sequence_no), 0) as last_sequence from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001141' \gset
select (pg_temp.plan('00000000-0000-0000-0000-000000001141')).version as resume_version \gset
select public.resume_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', :resume_version);
select public.resume_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', :resume_version);
select ok((select min(due_date) >= :'today'::date and min(due_date) <= :'today'::date + 31 and count(*) between 1 and 2
  from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001141' and sequence_no > :last_sequence),
  'Resuming after months starts at the next anchored date without arrears');
select public.pause_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', (pg_temp.plan('00000000-0000-0000-0000-000000001141')).version);
select public.resume_recurring_schedule_checked('00000000-0000-0000-0000-000000001141',
  (pg_temp.plan('00000000-0000-0000-0000-000000001141')).version, :'today'::date + 10);
select ok(exists(select 1 from public.recurring_occurrences where schedule_id = '00000000-0000-0000-0000-000000001141'
  and due_date = :'today'::date + 10), 'An explicit restart date is honored');
select public.cancel_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', (pg_temp.plan('00000000-0000-0000-0000-000000001141')).version);
select lives_ok($$select public.cancel_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', 1)$$, 'Cancelling twice is safe');
select throws_ok($$select pg_temp.pay(gen_random_uuid(), (select id from public.recurring_occurrences
  where schedule_id = '00000000-0000-0000-0000-000000001141' and status = 'open' limit 1))$$, '22023', null, 'A cancelled plan accepts no payments');
select throws_ok(format($$select public.resume_recurring_schedule_checked('00000000-0000-0000-0000-000000001141', %s)$$,
  (pg_temp.plan('00000000-0000-0000-0000-000000001141')).version), '22023', null, 'A cancelled plan stays cancelled');

select (public.create_debt_checked('Phone BNPL', 'bnpl', 6000) ->> 'id') as debt \gset
reset role;
update public.bank_cards set balance = 20000 where id = '00000000-0000-0000-0000-000000001121';
set local role authenticated;
select public.create_recurring_schedule_checked('00000000-0000-0000-0000-000000001151', 'Phone BNPL', 2500, null,
  :'today'::date - 40, p_installment_count => 3, p_debt_id => :'debt');
select ok((select original_amount = 6000 and outstanding_amount = 6000 from public.debts where id = :'debt')
  and (select count(*) from public.debt_charges where debt_id = :'debt') = 1, 'Scheduling installments adds no principal');
select throws_ok(format($$select public.create_recurring_schedule_checked(gen_random_uuid(), 'Again', 1, null, current_date, p_debt_id => %L)$$, :'debt'),
  '23505', null, 'One live plan per debt');
select throws_ok($$select public.create_recurring_schedule_checked(gen_random_uuid(), 'None', 1, null, current_date, p_debt_id => gen_random_uuid())$$,
  'P0002', null, 'An unknown debt is rejected');
select (pg_temp.item('00000000-0000-0000-0000-000000001151', 1)).id as first_part \gset
select pg_temp.repay('00000000-0000-0000-0000-0000000011a1', :'first_part', 1000);
select pg_temp.repay('00000000-0000-0000-0000-0000000011a1', :'first_part', 1000);
select ok((select status = 'open' and paid_amount = 1000 from public.recurring_occurrences where id = :'first_part')
  and (select outstanding_amount from public.debts where id = :'debt') = 5000, 'A partial payment leaves the installment open');
select throws_ok(format($$select pg_temp.repay(gen_random_uuid(), %L, 1500.01)$$, :'first_part'), '22023', null, 'Reject paying more than the installment');
select pg_temp.repay('00000000-0000-0000-0000-0000000011a2', :'first_part', 1500);
select ok((select status = 'paid' and paid_amount = 2500 from public.recurring_occurrences where id = :'first_part')
  and pg_temp.card() = 17500 and (select count(*) from public.transactions where debt_payment_id is not null) = 2,
  '₱1,000 plus ₱1,500 fulfills ₱2,500 with exactly two expenses');
select throws_ok(format($$select pg_temp.repay(gen_random_uuid(), %L, 1)$$, :'first_part'), '23505', null, 'A paid installment is closed');
select debt_payment_id as partial from public.recurring_payments where id = '00000000-0000-0000-0000-0000000011a1' \gset
select public.reverse_debt_payment_checked(:'partial');
select ok((select status = 'open' and paid_amount = 1500 and reopened_count = 1 from public.recurring_occurrences where id = :'first_part')
  and (select outstanding_amount = 4500 and reopened_count = 1 from public.debts where id = :'debt') and pg_temp.card() = 18500,
  'Reversing one part from Debts reopens only that part');
select throws_ok(format($$select public.reverse_debt_payment_checked(%L)$$, :'partial'), '22023', null, 'A second reversal is refused');
select is((select status from public.recurring_payments where id = '00000000-0000-0000-0000-0000000011a1'), 'reversed', 'Reversal evidence is retained');
select (public.pay_debt_checked(:'debt', 3000, 'card', '00000000-0000-0000-0000-000000001121', null, :'today') ->> 'id') as direct \gset
select (pg_temp.item('00000000-0000-0000-0000-000000001151', 2)).id as second_part \gset
select is((select available_amount from public.list_recurring_candidates_checked(:'first_part') where ledger_id = :'direct'), 3000::numeric,
  'A direct repayment is offered for reconciliation');
select public.link_recurring_payment_checked(gen_random_uuid(), :'first_part', :'direct');
select public.link_recurring_payment_checked(gen_random_uuid(), :'second_part', :'direct');
select ok((select status = 'paid' from public.recurring_occurrences where id = :'first_part')
  and (select status = 'open' and paid_amount = 2000 from public.recurring_occurrences where id = :'second_part')
  and (select sum(applied_amount) from public.recurring_payments where debt_payment_id = :'direct') = 3000,
  'One repayment is split across installments without exceeding its amount');
select throws_ok(format($$select public.link_recurring_payment_checked(gen_random_uuid(), %L, %L)$$,
  (pg_temp.item('00000000-0000-0000-0000-000000001151', 3)).id, :'direct'), '23505', null, 'A fully used repayment cannot be reused');
select pg_temp.repay(gen_random_uuid(), :'second_part', 500);
select pg_temp.repay(gen_random_uuid(), (pg_temp.item('00000000-0000-0000-0000-000000001151', 3)).id, 1000);
select ok((select status = 'paid' from public.debts where id = :'debt')
  and (select sum(amount) from public.debt_payments where debt_id = :'debt' and status = 'completed') = 6000, 'The ₱6,000 BNPL settles exactly');
select throws_ok(format($$select pg_temp.repay(gen_random_uuid(), %L, 1)$$, (pg_temp.item('00000000-0000-0000-0000-000000001151', 3)).id),
  '22023', null, 'A settled debt accepts no installment payment');
select (public.create_debt_checked('Other', 'other', 100) ->> 'id') as other_debt \gset
select (public.pay_debt_checked(:'other_debt', 50, 'card', '00000000-0000-0000-0000-000000001121', null, :'today') ->> 'id') as other_payment \gset
select throws_ok(format($$select public.link_recurring_payment_checked(gen_random_uuid(), %L, %L)$$,
  (pg_temp.item('00000000-0000-0000-0000-000000001151', 3)).id, :'other_payment'), 'P0002', null, 'A repayment for another debt is rejected');

select jsonb_build_array(jsonb_build_object('kind', 'occurrence', 'id', :'second_part', 'revision', 'overdue'),
  jsonb_build_object('kind', 'debt', 'id', :'other_debt', 'revision', 'today')) as reminders \gset
select public.set_reminder_states_checked(:'reminders', 'read');
select public.set_reminder_states_checked(:'reminders', 'dismiss');
select is((select count(*) from public.reminder_states where read_at is not null and dismissed_at is not null), 2::bigint, 'Read and dismiss persist once per revision');
select public.set_reminder_states_checked(:'reminders', 'snooze', :'today'::date + 1);
select ok((select bool_and(read_at is null and dismissed_at is null and snoozed_until = :'today'::date + 1) from public.reminder_states), 'Snoozing resurfaces unread later');
select throws_ok(format($$select public.set_reminder_states_checked(%L, 'snooze', current_date + 30)$$, :'reminders'), '22023', null, 'Reject a long snooze');
select throws_ok($$select public.set_reminder_states_checked('[]', 'read')$$, '22023', null, 'Reject an empty snapshot');
select throws_ok($$delete from public.reminder_states$$, '42501', null, 'Reminder state has no direct writes');
select throws_ok($$update public.recurring_payments set amount = 1$$, '42501', null, 'Payment links have no direct writes');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000001102';
select public.set_reminder_states_checked(:'reminders', 'read');
select is((select count(*) from public.reminder_states) + (select count(*) from public.recurring_payments)
  + (select count(*) from public.recurring_schedule_terms), 0::bigint, 'Another user sees and writes nothing');
select throws_ok(format($$select public.skip_recurring_occurrence_checked(%L, 1)$$, :'second_part'), 'P0002', null, 'Another user cannot skip');
select throws_ok(format($$select public.cancel_recurring_schedule_checked(%L, 1)$$, '00000000-0000-0000-0000-000000001151'), 'P0002', null, 'Another user cannot cancel');
select throws_ok(format($$select public.record_recurring_expense_checked(gen_random_uuid(), %L, 1, current_date - 1,
  '00000000-0000-0000-0000-000000001111', '00000000-0000-0000-0000-000000001122')$$, :'fifth'), 'P0002', null, 'Another user cannot pay');
select throws_ok(format($$select public.link_recurring_payment_checked(gen_random_uuid(), %L, %L)$$, :'fifth', :'manual'), 'P0002', null, 'Another user cannot link');
select throws_ok(format($$select * from public.list_recurring_candidates_checked(%L)$$, :'fifth'), 'P0002', null, 'Another user cannot list candidates');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000001101';
select lives_ok($$select public.delete_user_data_checked()$$, 'User data deletion succeeds with linked history');
reset role;
select is((select count(*) from public.recurring_payments) + (select count(*) from public.reminder_states)
  + (select count(*) from public.recurring_schedules where user_id = '00000000-0000-0000-0000-000000001101'), 0::bigint, 'Deletion removes links and reminder state');
select is((select count(*) from pg_proc p where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
  and (p.proname like '%recurring%' or p.proname like '%reminder%') and has_function_privilege('anon', p.oid, 'execute')), 0::bigint, 'Visitors have no access');
select * from finish();
rollback;
