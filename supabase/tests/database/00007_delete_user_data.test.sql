begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(17);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-000000000701', 'owner-701@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000702', 'other-702@example.test', 'authenticated', 'authenticated');

insert into public.profiles (id, full_name) values
  ('00000000-0000-0000-0000-000000000701', 'User One'),
  ('00000000-0000-0000-0000-000000000702', 'User Two');

insert into public.bank_cards (id, user_id, card_name, card_type, balance, is_active, status) values
  ('00000000-0000-0000-0000-000000000711', '00000000-0000-0000-0000-000000000701', 'Card A', 'debit', 2000, true, 'active'),
  ('00000000-0000-0000-0000-000000000712', '00000000-0000-0000-0000-000000000701', 'Card B', 'savings', 500, true, 'active'),
  ('00000000-0000-0000-0000-000000000713', '00000000-0000-0000-0000-000000000702', 'Other Card', 'debit', 3000, true, 'active');

insert into public.e_wallets (id, user_id, wallet_name, wallet_type, balance, is_active, status) values
  ('00000000-0000-0000-0000-000000000721', '00000000-0000-0000-0000-000000000701', 'Wallet A', 'gcash', 1000, true, 'active'),
  ('00000000-0000-0000-0000-000000000722', '00000000-0000-0000-0000-000000000702', 'Other Wallet', 'maya', 900, true, 'active');

insert into public.categories (id, user_id, name, type, is_default) values
  ('00000000-0000-0000-0000-000000000731', '00000000-0000-0000-0000-000000000701', 'Custom Cat', 'expense', false);

insert into public.budgets (user_id, category_id, limit_amount, period) values
  ('00000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000731', 500, 'monthly');

insert into public.goals (user_id, name, target_amount, current_amount, linked_card_id, linked_wallet_id) values
  ('00000000-0000-0000-0000-000000000701', 'Emergency Fund', 10000, 1000, '00000000-0000-0000-0000-000000000711', '00000000-0000-0000-0000-000000000721');

insert into public.monthly_reports (user_id, report_month, income_total, expense_total) values
  ('00000000-0000-0000-0000-000000000701', '2026-11-01', 1000, 200);

insert into public.account_memberships (resource_type, resource_id, user_id, invited_by, role) values
  ('bank_card', '00000000-0000-0000-0000-000000000711', '00000000-0000-0000-0000-000000000702', '00000000-0000-0000-0000-000000000701', 'viewer'),
  ('bank_card', '00000000-0000-0000-0000-000000000713', '00000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000702', 'transactor');

insert into public.joint_account_invites (resource_type, resource_id, owner_id, code_hash, expires_at, role) values
  ('bank_card', '00000000-0000-0000-0000-000000000711', '00000000-0000-0000-0000-000000000701', 'hash-701-test', timezone('utc', now()) + interval '1 day', 'viewer');

insert into public.transactions (id, user_id, created_by, type, payment_method, amount, card_id, to_card_id, description) values
  ('00000000-0000-0000-0000-000000000741', '00000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000701', 'transfer', 'card', 250, '00000000-0000-0000-0000-000000000711', '00000000-0000-0000-0000-000000000712', 'Own transfer'),
  ('00000000-0000-0000-0000-000000000742', '00000000-0000-0000-0000-000000000702', '00000000-0000-0000-0000-000000000701', 'expense', 'card', 100, '00000000-0000-0000-0000-000000000713', null, 'Shared expense on other ledger'),
  ('00000000-0000-0000-0000-000000000743', '00000000-0000-0000-0000-000000000702', '00000000-0000-0000-0000-000000000702', 'transfer', 'card', 50, '00000000-0000-0000-0000-000000000713', '00000000-0000-0000-0000-000000000711', 'Transfer to user one card');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000701';

select public.create_debt_checked('Test BNPL', 'bnpl', 400);
select public.pay_debt_checked(
  (select id from public.debts where provider_name = 'Test BNPL'),
  150, 'card', '00000000-0000-0000-0000-000000000711'
);

select ok(not has_function_privilege('anon', 'public.delete_user_data_checked()', 'EXECUTE'), 'anon cannot execute delete_user_data_checked');
select ok(has_function_privilege('authenticated', 'public.delete_user_data_checked()', 'EXECUTE'), 'authenticated can execute delete_user_data_checked');

select lives_ok($$select public.delete_user_data_checked()$$, 'delete_user_data_checked succeeds with transfers, debts, and shared accounts');

reset role;

select is((select count(*) from public.bank_cards where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user bank_cards deleted');
select is((select count(*) from public.e_wallets where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user e_wallets deleted');
select is((select count(*) from public.transactions where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user transactions deleted');
select is((select count(*) from public.debts where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user debts deleted');
select is((select count(*) from public.debt_payments where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user debt_payments deleted');
select is((select count(*) from public.debt_charges where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user debt_charges deleted');
select is((select count(*) from public.budgets where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user budgets deleted');
select is((select count(*) from public.goals where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user goals deleted');
select is((select count(*) from public.monthly_reports where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user monthly_reports deleted');
select is((select count(*) from public.categories where user_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user custom categories deleted');
select is((select count(*) from public.account_memberships where user_id = '00000000-0000-0000-0000-000000000701' or invited_by = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user memberships cleaned');
select is((select count(*) from public.joint_account_invites where owner_id = '00000000-0000-0000-0000-000000000701'), 0::bigint, 'user invites deleted');
select is((select count(*) from public.profiles where id = '00000000-0000-0000-0000-000000000701'), 1::bigint, 'user profile preserved');
select ok((select count(*) from public.categories where user_id is null and is_default = true) > 0, 'default categories preserved');
select is((select count(*) from public.transactions where user_id = '00000000-0000-0000-0000-000000000702'), 2::bigint, 'other user transactions preserved');

select * from finish();
rollback;
