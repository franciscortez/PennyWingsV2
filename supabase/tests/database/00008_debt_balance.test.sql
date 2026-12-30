begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-000000000801', 'debt-balance@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000802', 'debt-stranger@example.test', 'authenticated', 'authenticated');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000801';
set local role authenticated;
select public.create_debt_checked('Installments', 'bnpl', 1000);
reset role;

select throws_ok(
  $$update public.debts set outstanding_amount = -0.01 where user_id = auth.uid()$$,
  '23514', null, 'A negative outstanding balance is rejected even by a privileged write'
);

select throws_ok(
  $$update public.debts set outstanding_amount = 1000.01 where user_id = auth.uid()$$,
  '23514', null, 'Outstanding cannot exceed the total active charges'
);
select throws_ok(
  $$update public.debts set outstanding_amount = 'NaN', original_amount = 'NaN' where user_id = auth.uid()$$,
  '23514', null, 'Non-finite balances cannot enter the ledger'
);

insert into public.bank_cards (id, user_id, card_name, card_type, balance)
values
  ('00000000-0000-0000-0000-000000000811', auth.uid(), 'Payroll', 'debit', 5000),
  ('00000000-0000-0000-0000-000000000812', '00000000-0000-0000-0000-000000000802', 'Personal', 'debit', 700);

select id as debt from public.debts where user_id = auth.uid() \gset
set local role authenticated;
select public.add_debt_charge_checked(:'debt', 200);
select public.pay_debt_checked(:'debt', 1100, 'card', '00000000-0000-0000-0000-000000000811');
select id as repayment from public.debt_payments where debt_id = :'debt' \gset
select id as charge from public.debt_charges where debt_id = :'debt' and amount = 200 \gset

select throws_ok(
  format('select public.void_debt_charge_checked(%L)', :'charge'),
  '22023', null, 'Voiding a repaid purchase is rejected'
);
select throws_ok(
  format('select public.pay_debt_checked(%L, 101, ''card'', %L)', :'debt', '00000000-0000-0000-0000-000000000811'),
  '22023', null, 'Overpayment cannot consume another peso'
);
select is((select outstanding_amount from public.debts where id = :'debt'), 100::numeric, 'Failed operations preserve the partial balance');
select is(
  (select outstanding_amount from public.debts where id = :'debt'),
  (select sum(amount) from public.debt_charges where debt_id = :'debt' and status = 'active')
    - (select sum(amount) from public.debt_payments where debt_id = :'debt' and status = 'completed'),
  'Active charges minus the completed partial payment reconcile'
);
select is((select sum(amount) from public.transactions where debt_payment_id = :'repayment'), 1100::numeric, 'Only one repayment expense was recorded');

select public.reverse_debt_payment_checked(:'repayment');
select public.void_debt_charge_checked(:'charge');
select is((select balance from public.bank_cards where user_id = auth.uid()), 5000::numeric, 'The source receives one refund');
select is((select count(*) from public.transactions where debt_payment_id = :'repayment'), 0::bigint, 'Reversal removes the expense');
select is(
  (select outstanding_amount from public.debts where id = :'debt'),
  (select sum(amount) from public.debt_charges where debt_id = :'debt' and status = 'active')
    - (select coalesce(sum(amount), 0) from public.debt_payments where debt_id = :'debt' and status = 'completed'),
  'Active purchases minus unreversed payments reconcile after void and reversal'
);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000802';
select throws_ok(
  format('select public.pay_debt_checked(%L, 100, ''card'', %L)', :'debt', '00000000-0000-0000-0000-000000000812'),
  'P0002', 'Debt not found or unauthorized.', 'An unrelated user cannot pay this debt with their own card'
);
select is((select balance from public.bank_cards where user_id = auth.uid()), 700::numeric, 'The personal card is unchanged');
reset role;
select is((select outstanding_amount from public.debts where id = :'debt'), 1000::numeric, 'The other user’s debt is unchanged');
select * from finish();
rollback;
