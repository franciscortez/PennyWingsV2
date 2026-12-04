begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(18);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-000000000601', 'owner-601@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000602', 'other-602@example.test', 'authenticated', 'authenticated');

insert into public.bank_cards (id, user_id, card_name, card_type, balance, is_active, status)
values ('00000000-0000-0000-0000-000000000611', '00000000-0000-0000-0000-000000000601', 'Source Card', 'debit', 1500, true, 'active');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000601';
select public.create_debt_checked('Settled provider', 'bnpl', 300);
select public.create_debt_checked('Outstanding provider', 'bnpl', 200);

select public.pay_debt_checked(
  (select id from public.debts where provider_name = 'Settled provider'),
  300, 'card', '00000000-0000-0000-0000-000000000611'
);

select throws_ok(
  $$select public.remove_debt_checked((select id from public.debts where provider_name = 'Settled provider'))$$,
  '22023', 'Only your fully settled archived debts can be deleted.', 'settled debts must be archived first'
);

select public.archive_debt_checked((select id from public.debts where provider_name = 'Outstanding provider'));
select throws_ok(
  $$select public.remove_debt_checked((select id from public.debts where provider_name = 'Outstanding provider'))$$,
  '22023', 'Only your fully settled archived debts can be deleted.', 'an archived outstanding debt cannot be removed'
);

select public.archive_debt_checked((select id from public.debts where provider_name = 'Settled provider'));
select set_config('test.removal_debt_id', (select id::text from public.debts where provider_name = 'Settled provider'), true);
select set_config('test.removal_payment_id', (select id::text from public.debt_payments where debt_id = current_setting('test.removal_debt_id')::uuid), true);

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000602';
select throws_ok(
  $$select public.remove_debt_checked(current_setting('test.removal_debt_id')::uuid)$$,
  '22023', 'Only your fully settled archived debts can be deleted.', 'another user cannot remove the debt'
);

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000601';
select ok(not has_function_privilege('anon', 'public.remove_debt_checked(uuid)', 'EXECUTE'), 'anonymous callers cannot invoke removal');
select ok(not has_column_privilege('authenticated', 'public.debts', 'removed_at', 'UPDATE'), 'clients cannot bypass the checked removal');
select lives_ok($$select public.remove_debt_checked(current_setting('test.removal_debt_id')::uuid)$$, 'the owner can remove a fully settled archived debt');
select ok((select removed_at is not null from public.debts where id = current_setting('test.removal_debt_id')::uuid), 'removal is recorded on the retained debt');
select set_config('test.removal_timestamp', (select removed_at::text from public.debts where id = current_setting('test.removal_debt_id')::uuid), true);
select lives_ok($$select public.remove_debt_checked(current_setting('test.removal_debt_id')::uuid)$$, 'repeating removal succeeds');
select is((select removed_at::text from public.debts where id = current_setting('test.removal_debt_id')::uuid), current_setting('test.removal_timestamp'), 'repeated removal retains its first timestamp');
select is((select amount from public.debt_charges where debt_id = current_setting('test.removal_debt_id')::uuid), 300::numeric, 'purchase history is retained');
select is((select status from public.debt_payments where id = current_setting('test.removal_payment_id')::uuid), 'completed', 'repayment history is retained');
select is((select amount from public.transactions where debt_payment_id = current_setting('test.removal_payment_id')::uuid), 300::numeric, 'linked repayment expense is retained');
select is((select balance from public.bank_cards where id = '00000000-0000-0000-0000-000000000611'), 1200::numeric, 'removal neither refunds nor deducts the repayment');
select throws_ok(
  $$select public.unarchive_debt_checked(current_setting('test.removal_debt_id')::uuid)$$,
  'P0002', 'Debt is unavailable to restore.', 'a stale Restore action cannot bring back a deleted debt'
);

reset role;
update public.bank_cards set status = 'archived', is_active = false where id = '00000000-0000-0000-0000-000000000611';
set local role authenticated;
select public.reverse_debt_payment_checked(current_setting('test.removal_payment_id')::uuid, 'Corrected repayment');
select ok((select removed_at is null and status = 'outstanding' and outstanding_amount = 300 from public.debts where id = current_setting('test.removal_debt_id')::uuid), 'reversal makes the reopened debt visible in Active');
select is((select count(*) from public.transactions where debt_payment_id = current_setting('test.removal_payment_id')::uuid), 0::bigint, 'reversal removes the expense once');
select is((select balance from public.bank_cards where id = '00000000-0000-0000-0000-000000000611'), 1500::numeric, 'reversal refunds the original archived account');
select throws_ok(
  $$select public.remove_debt_checked(current_setting('test.removal_debt_id')::uuid)$$,
  '22023', 'Only your fully settled archived debts can be deleted.', 'a stale deletion cannot hide a reopened debt'
);

select * from finish();
rollback;
