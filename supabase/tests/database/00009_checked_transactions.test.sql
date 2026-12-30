begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(190);

\set owner '00000000-0000-0000-0000-000000000901'
\set member '00000000-0000-0000-0000-000000000902'
\set viewer '00000000-0000-0000-0000-000000000903'
\set stranger '00000000-0000-0000-0000-000000000904'
\set card '00000000-0000-0000-0000-000000000911'
\set expense '00000000-0000-0000-0000-000000000931'
\set wallet '00000000-0000-0000-0000-000000000921'
\set other_wallet '00000000-0000-0000-0000-000000000922'
\set readonly_wallet '00000000-0000-0000-0000-000000000923'
\set archived '00000000-0000-0000-0000-000000000924'
\set income '00000000-0000-0000-0000-000000000932'
\set owner_category '00000000-0000-0000-0000-000000000933'
\set member_category '00000000-0000-0000-0000-000000000934'
\set other_category '00000000-0000-0000-0000-000000000935'

insert into auth.users (id, email, aud, role) values
  (:'owner', 'ledger-owner@example.test', 'authenticated', 'authenticated'),
  (:'member', 'ledger-member@example.test', 'authenticated', 'authenticated'),
  (:'viewer', 'ledger-viewer@example.test', 'authenticated', 'authenticated'),
  (:'stranger', 'ledger-stranger@example.test', 'authenticated', 'authenticated');

insert into public.bank_cards (id, user_id, card_name, card_type, balance)
values (:'card', :'owner', 'Joint', 'debit', 100);

insert into public.e_wallets (id, user_id, wallet_name, wallet_type, balance, status) values
  (:'wallet', :'owner', 'Joint wallet', 'gcash', 20, 'active'),
  (:'other_wallet', :'member', 'Personal wallet', 'gcash', 50, 'active'),
  (:'readonly_wallet', :'owner', 'Read only', 'gcash', 50, 'active'),
  (:'archived', :'owner', 'Archived', 'gcash', 50, 'archived');

insert into public.account_memberships (resource_type, resource_id, user_id, role, invited_by)
values
  ('bank_card', :'card', :'member', 'transactor', :'owner'),
  ('bank_card', :'card', :'viewer', 'viewer', :'owner'),
  ('e_wallet', :'wallet', :'member', 'transactor', :'owner'),
  ('e_wallet', :'readonly_wallet', :'member', 'viewer', :'owner');

insert into public.categories (id, user_id, name, type)
values
  (:'expense', null, 'Shared expense', 'expense'),
  (:'income', null, 'Shared income', 'income'),
  (:'owner_category', :'owner', 'Owner category', 'expense'),
  (:'member_category', :'member', 'Member category', 'expense'),
  (:'other_category', :'stranger', 'Private', 'expense');

set local request.jwt.claim.sub = :'member';
set local role authenticated;
select lives_ok(format($$
  select public.process_transaction_checked(
    p_amount => 12.50, p_card_id => %L,
    p_category_id => %L, p_description => 'Lunch',
    p_payment_method => 'card', p_to_card_id => null, p_to_wallet_id => null,
    p_transaction_date => '2026-12-30', p_type => 'expense', p_wallet_id => null, p_fee_amount => 0
  )
$$, :'card', :'expense'), 'Quick Add accepts a shared card expense from a transactor');

select is((select user_id from public.transactions where card_id = :'card'), :'owner'::uuid, 'The owner keeps the ledger entry');
select is((select created_by from public.transactions where card_id = :'card'), :'member'::uuid, 'The transactor is the actor');
select is((select balance from public.bank_cards where id = :'card'), 87.50::numeric, 'One member expense debits the card once');

set local request.jwt.claim.sub = :'owner';
select public.record_transaction_checked(
  8.25, :'card', :'expense', 'Coffee', 'card', null, null, '2026-12-30', 'expense', null, 0
) as first_id \gset
select is(
  (select id from public.transactions where card_id = :'card' and description = 'Coffee'),
  :'first_id'::uuid, 'The first call returns its own inserted row'
);
select public.record_transaction_checked(
  8.25, :'card', :'expense', 'Coffee', 'card', null, null, '2026-12-30', 'expense', null, 0
) as second_id \gset
select isnt(:'second_id'::uuid, :'first_id'::uuid, 'Identical expenses return distinct IDs');
select is(
  (select id from public.transactions where card_id = :'card' and description = 'Coffee' and id <> :'first_id'),
  :'second_id'::uuid, 'The second call returns the other identical expense'
);
select is((select balance from public.bank_cards where id = :'card'), 71::numeric, 'Both identical expenses are posted');

set local request.jwt.claim.sub = :'member';
select lives_ok(format($$
  select public.process_transaction_checked(1, %L, %L, 'Legacy', 'card', null, null, '2026-12-30', 'expense', null)
$$, :'card', :'expense'), 'The ten-argument member call resolves without ambiguity');

select throws_ok(format($$
  select public.record_transaction_checked(69, %L, %L, null, 'card', null, %L, current_date, 'transfer', null, 1.01)
$$, :'card', :'expense', :'wallet'), 'P0001', 'Insufficient balance.', 'One cent of excess fee blocks a transfer');
select throws_ok(format($$
  select public.record_transaction_checked(10, %L, %L, null, 'card', null, %L, current_date, 'transfer', null, 1)
$$, :'card', :'expense', :'other_wallet'), 'P0002', null, 'A member cannot transfer to a different owner');
select throws_ok(format($$
  select public.record_transaction_checked(10, %L, %L, null, 'card', null, %L, current_date, 'transfer', null, 1)
$$, :'card', :'expense', :'readonly_wallet'), 'P0002', null, 'A viewer destination blocks a transfer');
select is((select balance from public.bank_cards where id = :'card'), 70::numeric, 'Failed transfers retain source funds');
select is((select balance from public.e_wallets where id = :'wallet'), 20::numeric, 'Failed transfers retain destination funds');
select is((select count(*) from public.transactions where card_id = :'card'), 4::bigint, 'Failed transfers leave no ledger rows');

select public.record_transaction_checked(
  40, :'card', :'owner_category', 'Transfer', 'card', null, :'wallet', current_date, 'transfer', null, 2.50
) as transfer_id \gset
select is((select fee_amount from public.transactions where id = :'transfer_id'), 2.50::numeric, 'The exact transfer row carries its fee');
select is((select balance from public.bank_cards where id = :'card'), 27.50::numeric, 'The source pays amount and fee once');
select is((select balance from public.e_wallets where id = :'wallet'), 60::numeric, 'The destination receives the principal only');
select lives_ok(format($$
  select public.process_transaction_checked(5, null, %L, 'Income', 'ewallet', null, null, current_date, 'income', %L, 0)
$$, :'income', :'wallet'), 'A transactor can record income from a shared e-wallet');
select is((select balance from public.e_wallets where id = :'wallet'), 65::numeric, 'Income credits the shared wallet');

select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', null, null, current_date, 'expense', null, 0)
$$, :'card', :'other_category'), 'P0002', 'Choose a valid category for this transaction.', 'A third party category is private');
select throws_ok(format($$
  select public.process_transaction_checked(1, %L, %L, null, 'card', null, null, current_date, 'expense', null)
$$, :'card', :'income'), 'P0002', null, 'A legacy call cannot use an income category for spending');
select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', %L, null, current_date, 'transfer', null, 1)
$$, :'card', :'expense', :'card'), '22023', null, 'Transfers require distinct accounts');
select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', null, %L, current_date, 'expense', null, 0)
$$, :'card', :'expense', :'wallet'), '22023', null, 'An expense cannot credit a second account');
select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', null, null, current_date, 'expense', %L, 0)
$$, :'card', :'expense', :'wallet'), '22023', null, 'Exactly one source is required');
select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', null, %L, current_date, 'transfer', null, -1)
$$, :'card', :'expense', :'wallet'), '22023', null, 'A negative fee cannot fund the transfer');
select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', null, %L, current_date, 'transfer', null, 'NaN')
$$, :'card', :'expense', :'wallet'), '22023', null, 'A non-finite fee cannot poison the balance');
select throws_ok(format($$
  select public.record_transaction_checked('Infinity', %L, %L, null, 'card', null, null, current_date, 'income', null, 0)
$$, :'card', :'income'), '22023', null, 'Infinite income cannot fund the ledger');
select throws_ok(format($$
  select public.record_transaction_checked(0.001, %L, %L, null, 'card', null, null, current_date, 'expense', null, 0)
$$, :'card', :'expense'), '22023', null, 'Sub-cent expenses are rejected');
select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', null, null, current_date, 'income', null, 1)
$$, :'card', :'income'), '22023', null, 'Income cannot carry an unapplied fee');
select public.record_transaction_checked(
  1, :'card', :'member_category', null, 'card', null, null, current_date, 'expense', null, 0
) as member_entry_id \gset
select ok(:'member_entry_id'::uuid is not null, 'A member can use their own expense category on the owner ledger');

set local request.jwt.claim.sub = :'viewer';
select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', null, null, current_date, 'expense', null, 0)
$$, :'card', :'expense'), 'P0002', null, 'Viewing an account does not authorize spending');
select throws_ok(format($$
  select public.update_transaction_checked(30, %L, %L, 'Viewer edit', %L, 'card', null, %L, current_date, 'transfer', null, 0)
$$, :'card', :'expense', :'transfer_id', :'wallet'), 'P0002', 'Transaction was not found.', 'A viewer cannot edit an owner entry');
select throws_ok(format($$
  select public.delete_transaction(%L)
$$, :'transfer_id'), 'P0002', null, 'A viewer cannot delete an owner entry');
set local request.jwt.claim.sub = :'stranger';
select throws_ok(format($$
  select public.process_transaction_checked(1, %L, %L, null, 'card', null, null, current_date, 'expense', null, 0)
$$, :'card', :'expense'), 'P0002', null, 'An unrelated caller cannot spend from the card');
set local request.jwt.claim.sub = '';
select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', null, null, current_date, 'expense', null, 0)
$$, :'card', :'expense'), '42501', 'Authentication is required.', 'An authenticated role still needs a user ID');
select throws_ok(format('select public.delete_transaction(%L)', :'transfer_id'), '42501', 'Authentication is required.', 'Deleting a transaction requires an authenticated user ID');
set local request.jwt.claim.sub = :'owner';
select throws_ok(format($$
  select public.process_transaction_checked(1, null, %L, null, 'ewallet', null, null, current_date, 'expense', %L, 0)
$$, :'expense', :'archived'), 'P0002', null, 'Archived status overrides a stale active flag');

set local request.jwt.claim.sub = :'member';
select throws_ok(format($$
  select public.update_transaction_checked(30, %L, %L, 'Member edit', %L, 'card', null, %L, current_date, 'transfer', null, 0)
$$, :'card', :'expense', :'transfer_id', :'wallet'), 'P0002', 'Transaction was not found.', 'A transactor cannot edit an owner entry');
select throws_ok(format($$
  select public.delete_transaction(%L)
$$, :'transfer_id'), 'P0002', null, 'A transactor cannot delete an owner entry');

set local request.jwt.claim.sub = :'owner';
select lives_ok(format($$
  select public.update_transaction_checked(40, %L, %L, 'Legacy note', %L, 'card', null, %L, current_date, 'transfer', null)
$$, :'card', :'expense', :'transfer_id', :'wallet'), 'The eleven-argument checked edit resolves without ambiguity');
select lives_ok(format($$
  select public.update_transaction(%L, 'transfer', 40, 'Older note', current_date, %L, 'card', %L, null, null, %L)
$$, :'transfer_id', :'expense', :'card', :'wallet'), 'The older edit entry point still routes to a checked edit');
select is((select fee_amount from public.transactions where id = :'transfer_id'), 2.50::numeric, 'Omitting a fee on edit keeps it');
select is((select balance from public.bank_cards where id = :'card'), 26.50::numeric, 'Editing notes never reapplies a fee');
select is((select balance from public.e_wallets where id = :'wallet'), 65::numeric, 'Editing notes never reapplies the transfer');

select lives_ok(format($$
  select public.update_transaction_checked(1, %L, %L, 'Owner kept member category', %L, 'card', null, null, current_date, 'expense', null, 0)
$$, :'card', :'member_category', :'member_entry_id'), 'An owner can edit a member entry while retaining the member category');
select is((select category_id from public.transactions where id = :'member_entry_id'), :'member_category'::uuid, 'The member category survives an owner edit');

select lives_ok(format($$
  select public.update_transaction_checked(40, %L, %L, 'Null fee clears fee', %L, 'card', null, %L, current_date, 'transfer', null, null)
$$, :'card', :'expense', :'transfer_id', :'wallet'), 'The twelve-argument edit accepts a null fee as zero');
select is((select fee_amount from public.transactions where id = :'transfer_id'), 0::numeric, 'Passing null fee to the twelve-argument edit clears the fee to zero');
select is((select balance from public.bank_cards where id = :'card'), 29::numeric, 'Clearing the fee via null refunds the previous fee');

select public.update_transaction_checked(
  35, :'card', :'expense', 'Changed', :'transfer_id', 'card', null, :'wallet', current_date, 'transfer', null, 1
);
select is((select balance from public.bank_cards where id = :'card'), 33::numeric, 'An Activity edit replaces the original principal and fee');
select is((select balance from public.e_wallets where id = :'wallet'), 60::numeric, 'The destination reflects only the revised principal');
select is((select created_by from public.transactions where id = :'transfer_id'), :'member'::uuid, 'The original actor survives an owner edit');
select throws_ok(format($$
  select public.update_transaction_checked(69, %L, %L, 'Overdraw', %L, 'card', null, %L, current_date, 'transfer', null, 1)
$$, :'card', :'expense', :'transfer_id', :'wallet'), 'P0001', 'Insufficient balance.', 'An edit cannot overdraw after refunding the original debit');
select throws_ok(format($$
  select public.update_transaction_checked(10, %L, %L, 'Wrong destination', %L, 'card', null, %L, current_date, 'transfer', null, 1)
$$, :'card', :'expense', :'transfer_id', :'archived'), 'P0002', null, 'An edit cannot target an archived wallet');
select is((select amount from public.transactions where id = :'transfer_id'), 35::numeric, 'Failed edits preserve the posted amount');
select is((select balance from public.bank_cards where id = :'card'), 33::numeric, 'The failed edit rolls back the source change');
select is((select balance from public.e_wallets where id = :'wallet'), 60::numeric, 'The failed edit rolls back the destination change');
select throws_ok(format($$
  select public.update_transaction_checked(1, %L, %L, 'No target', null, 'card', null, null, current_date, 'expense', null, 0)
$$, :'card', :'expense'), 'P0002', null, 'A missing edit ID cannot create an entry');

select ok(not exists (
  select 1 from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('record_transaction_checked', 'process_transaction_checked', 'update_transaction_checked', 'update_transaction', 'delete_transaction')
    and (has_function_privilege('anon', p.oid, 'EXECUTE') or not has_function_privilege('authenticated', p.oid, 'EXECUTE'))
), 'Only authenticated clients can call every supported transaction RPC');
select ok(not exists (
  select 1 from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('process_transaction', 'update_card_balance', 'update_wallet_balance', 'update_transaction_legacy')
    and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))
), 'Neither browser role can call raw transaction or balance functions');
select ok(not exists (
  select 1 from pg_proc p
  where p.pronamespace = 'private'::regnamespace
    and p.proname in ('save_transaction_checked', 'apply_transaction_balances')
    and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))
), 'Private posting helpers cannot be invoked by clients');
select ok(has_table_privilege('authenticated', 'public.transactions', 'SELECT'), 'Activity retains ledger reads');
select ok(not exists (
  select 1 from (values ('authenticated'), ('anon')) roles(name)
  where has_any_column_privilege(name, 'public.transactions', 'INSERT, UPDATE')
    or has_table_privilege(name, 'public.transactions', 'DELETE, TRUNCATE, TRIGGER')
), 'Direct browser writes cannot bypass balance accounting');
select throws_ok(format($$
  select public.process_transaction('expense', 5, null, current_date, %L, 'card', %L, null, null, null, %L, 0)
$$, :'expense', :'card', :'owner'), '42501', null, 'A direct fee-aware process call is denied');
select throws_ok(format($$
  select public.process_transaction('expense', 5, null, current_date, %L, 'card', %L, null, null, null, %L)
$$, :'expense', :'card', :'owner'), '42501', null, 'A direct legacy process call is denied');
select throws_ok(format('select public.update_card_balance(%L, 500)', :'card'), '42501', null, 'A client cannot invent card funds');
select throws_ok(format('select public.update_wallet_balance(%L, 500)', :'wallet'), '42501', null, 'A client cannot invent wallet funds');
select throws_ok(format($$
  update public.transactions set amount = 1000 where id = %L
$$, :'transfer_id'), '42501', null, 'An owner cannot edit a posted principal without the RPC');
select throws_ok(format($$
  delete from public.transactions where id = %L
$$, :'transfer_id'), '42501', null, 'An owner cannot drop a ledger entry without reversing it');
select throws_ok(format($$
  insert into public.transactions(user_id, card_id, amount, type, payment_method) values (%L, %L, 1000, 'income', 'card')
$$, :'owner', :'card'), '42501', null, 'An owner cannot forge ledger entries');
select is((select balance from public.bank_cards where id = :'card'), 33::numeric, 'Denied calls leave the card untouched');
select is((select balance from public.e_wallets where id = :'wallet'), 60::numeric, 'Denied calls leave the wallet untouched');

select throws_ok(format($$
  do $block$
  begin
    perform public.record_transaction_checked(
      1, %L, %L, 'Aborted spend', 'card', null, null, current_date, 'expense', null, 0
    );
    raise exception 'Downstream write failed';
  end;
  $block$
$$, :'card', :'expense'), 'P0001', 'Downstream write failed', 'The returned ID participates in the surrounding SQL transaction');
select is((select count(*) from public.transactions where description = 'Aborted spend' and card_id = :'card'), 0::bigint, 'An outer rollback removes the expense');
select is((select balance from public.bank_cards where id = :'card'), 33::numeric, 'An outer rollback restores the source');

update public.e_wallets set status = 'archived', is_active = false where id = :'wallet';
select public.delete_transaction(:'transfer_id');
select is((select balance from public.bank_cards where id = :'card'), 69::numeric, 'Deleting the transfer refunds the revised amount and fee once');
select is((select balance from public.e_wallets where id = :'wallet'), 25::numeric, 'Deletion also reverses the original credit on an archived destination');
select throws_ok(format('select public.delete_transaction(%L)', :'transfer_id'), 'P0002', null, 'Deleting a second time cannot refund twice');
select is((select balance from public.bank_cards where id = :'card'), 69::numeric, 'A replay leaves the source unchanged');

select public.update_account_member_role(
  (select id from public.account_memberships where user_id = :'member' and resource_id = :'card'),
  'viewer'
);
set local request.jwt.claim.sub = :'member';
select throws_ok(format($$
  select public.process_transaction_checked(1, %L, %L, null, 'card', null, null, current_date, 'expense', null)
$$, :'card', :'expense'), 'P0002', null, 'Downgrading a transactor also blocks legacy calls immediately');
select is((select balance from public.bank_cards where id = :'card'), 69::numeric, 'A downgraded member retains only read access');
set local request.jwt.claim.sub = :'stranger';
select is((select count(*) from public.transactions where card_id = :'card'), 0::bigint, 'A stranger cannot read shared ledger entries');
set local request.jwt.claim.sub = :'owner';
select is((select count(*) from public.transactions where card_id = :'card'), 5::bigint, 'Only the five successful expenses remain');

select throws_ok(format($$
  select public.record_transaction_checked(69, %L, %L, null, 'card', null, null, current_date, 'expense', null, 0.01)
$$, :'card', :'expense'), 'P0001', 'Insufficient balance.', 'The ID-returning expense checks principal plus fee');
select public.record_transaction_checked(
  1.25, :'card', :'expense', 'Adjustment', 'card', null, null, current_date, 'expense', null, 0.25
) as fee_expense_id \gset
select is((select balance from public.bank_cards where id = :'card'), 67.50::numeric, 'An explicit expense fee is deducted once');
select public.delete_transaction(:'fee_expense_id');
select is((select balance from public.bank_cards where id = :'card'), 69::numeric, 'Expense deletion reverses exactly the posted debit');

select public.record_transaction_checked(
  2, :'card', :'expense', 'Default fee', 'card', null, null, current_date, 'expense', null
) as default_fee_id \gset
select is((select fee_amount from public.transactions where id = :'default_fee_id'), 0::numeric, 'The ten-argument ID-returning call defaults the fee to zero');
select is((select balance from public.bank_cards where id = :'card'), 67::numeric, 'The ten-argument ID-returning call debits principal only');
select public.delete_transaction(:'default_fee_id');
select is((select balance from public.bank_cards where id = :'card'), 69::numeric, 'Deleting the default-fee expense restores the card');

update public.e_wallets set status = 'active', is_active = true where id = :'wallet';
select public.record_transaction_checked(
  10, :'card', :'expense', 'Type switch', 'card', null, :'wallet', current_date, 'transfer', null, 2
) as switch_id \gset
select public.update_transaction_checked(
  10, :'card', :'expense', 'Switched to expense', :'switch_id', 'card', null, null, current_date, 'expense', null
);
select is((select fee_amount from public.transactions where id = :'switch_id'), 0::numeric, 'Omitting a fee when changing type resets the fee to zero');
select is((select balance from public.bank_cards where id = :'card'), 59::numeric, 'Changing a transfer to an expense refunds the old fee');
select is((select balance from public.e_wallets where id = :'wallet'), 25::numeric, 'Changing a transfer to an expense reverses the destination credit');
select public.delete_transaction(:'switch_id');

select public.record_transaction_checked(
  10, :'card', :'expense', 'Swap transfer', 'card', null, :'wallet', current_date, 'transfer', null, 1
) as swap_id \gset
select is((select balance from public.bank_cards where id = :'card'), 58::numeric, 'Swap setup debits card principal and fee');
select is((select balance from public.e_wallets where id = :'wallet'), 35::numeric, 'Swap setup credits wallet principal');
select public.update_transaction_checked(
  10, null, :'expense', 'Swapped direction', :'swap_id', 'ewallet', :'card', null, current_date, 'transfer', :'wallet', 2
);
select is((select balance from public.bank_cards where id = :'card'), 79::numeric, 'Swapping transfer direction refunds old debit and credits new principal');
select is((select balance from public.e_wallets where id = :'wallet'), 13::numeric, 'Swapping transfer direction reverses old credit and debits new principal and fee');
select public.delete_transaction(:'swap_id');

update public.e_wallets set status = 'archived', is_active = false where id = :'wallet';

select public.record_transaction_checked(
  30, null, :'income', 'Bonus', 'ewallet', null, null, current_date, 'income', :'readonly_wallet', 0
) as bonus_id \gset
select public.record_transaction_checked(
  70, null, :'expense', 'Spend bonus', 'ewallet', null, null, current_date, 'expense', :'readonly_wallet', 0
) as spend_bonus_id \gset
select throws_ok(
  format('select public.delete_transaction(%L)', :'bonus_id'),
  'P0001', 'Insufficient balance.', 'Deleting income cannot drive the source account negative'
);
select public.delete_transaction(:'spend_bonus_id');
select public.delete_transaction(:'bonus_id');
select is((select balance from public.e_wallets where id = :'readonly_wallet'), 50::numeric, 'Reversing spend then income restores the wallet');

reset role;
select throws_ok(format($$
  select public.process_transaction('expense', 1, null, current_date, %L, 'card', %L, null, null, null, %L)
$$, :'expense', :'card', :'stranger'), '42501', 'Unauthorized.', 'Even a trusted legacy call cannot forge the ledger owner');
select throws_ok(format($$
  select public.process_transaction('expense', 70, null, current_date, %L, 'card', %L, null, null, null, %L, 0)
$$, :'expense', :'card', :'owner'), 'P0001', 'Insufficient balance.', 'Trusted compatibility calls use checked funds validation');
select is((select balance from public.bank_cards where id = :'card'), 69::numeric, 'Legacy validation rolls back the debit');
select is((select count(*) from public.transactions where card_id = :'card'), 5::bigint, 'Legacy validation rolls back the insert');

update public.bank_cards set balance = 'NaN' where id = :'card';
set local role authenticated;
select throws_ok(format($$
  select public.record_transaction_checked(1, %L, %L, null, 'card', null, null, current_date, 'expense', null, 0)
$$, :'card', :'expense'), '22023', null, 'A non-finite source is not spendable');
select is((select count(*) from public.transactions where card_id = :'card'), 5::bigint, 'Invalid source data creates no expense');

insert into public.bank_cards (user_id, card_name, card_type, balance)
values (auth.uid(), 'New card', 'debit', 123.45) returning id as new_card \gset
insert into public.e_wallets (user_id, wallet_name, wallet_type, balance)
values (auth.uid(), 'New wallet', 'maya', 80.50) returning id as new_wallet \gset
select is((select balance from public.bank_cards where id = :'new_card'), 123.45::numeric, 'An owner can set an opening card balance');
select is((select balance from public.e_wallets where id = :'new_wallet'), 80.50::numeric, 'An owner can set an opening wallet balance');
select throws_ok(format('update public.bank_cards set balance = 1 where id = %L', :'new_card'), '42501', null, 'An owner cannot replace a posted card balance');
select throws_ok(format('update public.e_wallets set balance = 1 where id = %L', :'new_wallet'), '42501', null, 'An owner cannot replace a posted wallet balance');
select ok(not exists (
  select 1
  from (values ('public.bank_cards'), ('public.e_wallets')) accounts(name)
  cross join (values ('anon'), ('authenticated')) roles(name)
  cross join (values ('id'), ('user_id'), ('created_at'), ('balance')) columns(name)
  where has_column_privilege(roles.name, accounts.name, columns.name, 'UPDATE')
), 'Account identity, creation time and balance cannot be updated by browser roles');

update public.bank_cards
set card_name = 'Renamed card', card_type = 'savings', color = 'blue', last_four = '0123',
    text_color = 'white', updated_at = now(), is_hidden = true, is_active = false, status = 'archived'
where id = :'new_card' and user_id = auth.uid();
update public.e_wallets
set wallet_name = 'Renamed wallet', wallet_type = 'gcash', color = 'green', account_identifier = 'fixture',
    text_color = 'white', updated_at = now(), is_hidden = true, is_active = false, status = 'archived'
where id = :'new_wallet' and user_id = auth.uid();
select ok((select is_hidden and not is_active and status = 'archived' and card_name = 'Renamed card' and balance = 123.45
  from public.bank_cards where id = :'new_card'), 'An owner can edit, hide and archive a card');
select ok((select is_hidden and not is_active and status = 'archived' and wallet_name = 'Renamed wallet' and balance = 80.50
  from public.e_wallets where id = :'new_wallet'), 'An owner can edit, hide and archive a wallet');
update public.bank_cards set is_active = true, status = 'active', updated_at = now() where id = :'new_card';
update public.e_wallets set is_active = true, status = 'active', updated_at = now() where id = :'new_wallet';
select ok((select is_active and status = 'active' from public.bank_cards where id = :'new_card'), 'A card can be restored');
select ok((select is_active and status = 'active' from public.e_wallets where id = :'new_wallet'), 'A wallet can be restored');
update public.bank_cards set is_active = false, status = 'deleted', updated_at = now() where id = :'new_card';
update public.e_wallets set is_active = false, status = 'deleted', updated_at = now() where id = :'new_wallet';
select is((select status from public.bank_cards where id = :'new_card'), 'deleted', 'The owner retains card removal');
select is((select status from public.e_wallets where id = :'new_wallet'), 'deleted', 'The owner retains wallet removal');

set local request.jwt.claim.sub = :'member';
update public.bank_cards set card_name = 'Unauthorized' where id = :'card';
select is((select card_name from public.bank_cards where id = :'card'), 'Joint', 'Metadata edits are still owner-only');

select throws_ok(format($$
  select public.record_transaction_checked(1, null, %L, null, 'cash', null, null, current_date, 'expense', %L, 0)
$$, :'expense', :'other_wallet'), '22023', null, 'Cash payment requires a cash wallet');
select throws_ok(format($$
  select public.record_transaction_checked(1, null, %L, null, 'ewallet', null, null, current_date, 'transfer', %L, 0)
$$, :'expense', :'other_wallet'), '22023', null, 'Transfer destination is required');
select throws_ok(format($$
  select public.record_transaction_checked(1, null, %L, null, 'ewallet', null, null, current_date, 'expense', %L, 0.001)
$$, :'expense', :'other_wallet'), '22023', null, 'Sub-cent fees are rejected');

reset role;
update public.e_wallets set status = 'active', is_active = true where id = :'wallet';
insert into public.e_wallets (user_id, wallet_name, wallet_type, balance)
values (:'owner', 'Pocket cash', 'cash', 5) returning id as cash \gset
insert into public.e_wallets (user_id, wallet_name, wallet_type, balance)
values (:'owner', 'Loan', 'lent', 5) returning id as lent \gset
insert into public.account_memberships (resource_type, resource_id, user_id, role, invited_by) values
  ('e_wallet', :'cash', :'member', 'transactor', :'owner'),
  ('e_wallet', :'lent', :'member', 'transactor', :'owner');
set local role authenticated;
select throws_ok(format($$
  select public.record_transaction_checked(1, null, %L, null, 'cash', null, null, current_date, 'expense', %L, 0)
$$, :'expense', :'cash'), 'P0002', null, 'A stale share cannot grant spending from private cash');
select throws_ok(format($$
  select public.record_transaction_checked(1, null, %L, null, 'ewallet', null, null, current_date, 'expense', %L, 0)
$$, :'expense', :'lent'), 'P0002', null, 'A stale share cannot grant spending from a lent wallet');
select throws_ok(format($$
  select public.record_transaction_checked(1, null, %L, null, 'ewallet', null, %L, current_date, 'transfer', %L, 0)
$$, :'expense', :'cash', :'wallet'), 'P0002', null, 'A stale share cannot authorize transferring to private cash');
select throws_ok(format($$
  select public.record_transaction_checked(1, null, %L, null, 'ewallet', null, %L, current_date, 'transfer', %L, 0)
$$, :'expense', :'lent', :'wallet'), 'P0002', null, 'A stale share cannot authorize transferring to a lent wallet');

select public.record_transaction_checked(
  5, null, :'expense', 'Member cash out', 'ewallet', null, null, current_date, 'withdrawal', :'wallet', 1
) as member_withdrawal_id \gset
select is((select user_id from public.transactions where id = :'member_withdrawal_id'), :'owner'::uuid, 'A member withdrawal posts to the owner ledger');
select is((select created_by from public.transactions where id = :'member_withdrawal_id'), :'member'::uuid, 'A member withdrawal records the transactor as actor');
select is((select balance from public.e_wallets where id = :'wallet'), 19::numeric, 'A member withdrawal debits the shared source with fee');
select is((select balance from public.e_wallets where id = :'cash'), 10::numeric, 'A member withdrawal credits the owner active cash wallet');

set local request.jwt.claim.sub = :'owner';
select public.delete_transaction(:'member_withdrawal_id');
select is((select balance from public.e_wallets where id = :'wallet'), 25::numeric, 'Deleting a member withdrawal restores the shared source');
select is((select balance from public.e_wallets where id = :'cash'), 5::numeric, 'Deleting a member withdrawal reverses the owner cash credit');

reset role;
insert into public.bank_cards (user_id, card_name, card_type, balance)
values (:'owner', 'Private', 'debit', 50) returning id as private_card \gset
set local role authenticated;
select public.record_transaction_checked(
  4, :'private_card', :'expense', 'Private withdrawal', 'card', null, null, current_date, 'withdrawal', null, 0
) as private_id \gset
select is((select to_wallet_id from public.transactions where id = :'private_id'), null::uuid, 'Cash links stay outside shared transfer destinations');
set local request.jwt.claim.sub = :'member';
select is((select count(*) from public.transactions where id = :'private_id'), 0::bigint, 'A stale cash share cannot reveal a private card withdrawal');
set local request.jwt.claim.sub = :'owner';
reset role;
select is((select wallet_id from private.withdrawal_cash_links where transaction_id = :'private_id'), :'cash'::uuid, 'The private link records the credited wallet');
set local role authenticated;
select public.delete_transaction(:'private_id');
reset role;
select is((select count(*) from private.withdrawal_cash_links where transaction_id = :'private_id'), 0::bigint, 'Deletion cascades to the private link');
set local role authenticated;

select public.record_transaction_checked(
  10, null, :'expense', 'Cash out', 'ewallet', null, null, current_date, 'withdrawal', :'readonly_wallet', 1
) as withdrawal_id \gset
select is((select balance from public.e_wallets where id = :'cash'), 15::numeric, 'The cash wallet receives only the withdrawn principal');
update public.e_wallets set is_active = false, status = 'archived' where id = :'cash';
select public.delete_transaction(:'withdrawal_id');
select is((select balance from public.e_wallets where id = :'readonly_wallet'), 50::numeric, 'A withdrawal reversal restores the source including fees');
select is((select balance from public.e_wallets where id = :'cash'), 5::numeric, 'A withdrawal reversal restores the original archived cash wallet');

update public.e_wallets set is_active = true, status = 'active' where id = :'cash';
select public.record_transaction_checked(
  10, null, :'expense', 'Active then archived', 'ewallet', null, null, current_date, 'withdrawal', :'readonly_wallet', 1
) as archived_edit_withdrawal_id \gset
update public.e_wallets set is_active = false, status = 'archived' where id = :'cash';
reset role;
update public.e_wallets set balance = 0 where id = :'cash';
set local role authenticated;
select lives_ok(format($$
  select public.update_transaction_checked(10, null, %L, 'Edited', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 1)
$$, :'expense', :'archived_edit_withdrawal_id', :'readonly_wallet'), 'Description edits succeed with empty archived cash');
select is((select balance from public.e_wallets where id = :'cash'), 0::numeric, 'Description edits preserve spent cash');
select lives_ok(format($$
  select public.update_transaction_checked(10, null, %L, 'Edited', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 2)
$$, :'expense', :'archived_edit_withdrawal_id', :'readonly_wallet'), 'Fee edits succeed with empty archived cash');
select is((select balance from public.e_wallets where id = :'cash'), 0::numeric, 'Fee edits leave archived cash unchanged');
select is((select to_wallet_id from public.transactions where id = :'archived_edit_withdrawal_id'), null::uuid, 'Edits keep the cash destination private');
select is((select balance from public.e_wallets where id = :'readonly_wallet'), 38::numeric, 'Editing after archive applies the updated source fee');
select throws_ok(format($$
  select public.update_transaction_checked(11, null, %L, 'Edited', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 2)
$$, :'expense', :'archived_edit_withdrawal_id', :'readonly_wallet'), 'P0002', null, 'Archived cash cannot receive more principal');
select throws_ok(format('select public.delete_transaction(%L)', :'archived_edit_withdrawal_id'), 'P0001', 'Insufficient balance.', 'Spent cash blocks withdrawal deletion');
select is((select balance from public.e_wallets where id = :'readonly_wallet'), 38::numeric, 'Failed deletion leaves the source unchanged');
reset role;
update public.e_wallets set balance = 15 where id = :'cash';
set local role authenticated;
select lives_ok(format($$
  select public.update_transaction_checked(7, null, %L, 'Edited', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 2)
$$, :'expense', :'archived_edit_withdrawal_id', :'readonly_wallet'), 'Archived cash can return principal');
select is((select balance from public.e_wallets where id = :'cash'), 12::numeric, 'Only the principal decrease is reversed');
select public.delete_transaction(:'archived_edit_withdrawal_id');
select is((select balance from public.e_wallets where id = :'cash'), 5::numeric, 'Deletion reverses the remaining principal exactly once');

select public.record_transaction_checked(
  10, null, :'expense', 'No active cash', 'ewallet', null, null, current_date, 'withdrawal', :'readonly_wallet', 1
) as archived_only_withdrawal_id \gset
select is((select balance from public.e_wallets where id = :'cash'), 5::numeric, 'Withdrawing with only archived cash leaves archived cash untouched');
select is((select to_wallet_id from public.transactions where id = :'archived_only_withdrawal_id'), null::uuid, 'Withdrawing with only archived cash records no cash destination');
select lives_ok(format($$
  select public.update_transaction_checked(10, null, %L, 'Updated note', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 1)
$$, :'expense', :'archived_only_withdrawal_id', :'readonly_wallet'), 'Editing description on a withdrawal with only archived cash succeeds');
select lives_ok(format($$
  select public.update_transaction_checked(10, null, %L, 'Updated fee', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 2)
$$, :'expense', :'archived_only_withdrawal_id', :'readonly_wallet'), 'Editing fee on a withdrawal with only archived cash succeeds');
select lives_ok(format($$
  select public.update_transaction_checked(10, null, %L, 'Changed to expense', %L, 'ewallet', null, null, current_date, 'expense', %L, 0)
$$, :'expense', :'archived_only_withdrawal_id', :'readonly_wallet'), 'Changing a withdrawal with only archived cash to an expense succeeds');
select public.delete_transaction(:'archived_only_withdrawal_id');
select is((select balance from public.e_wallets where id = :'readonly_wallet'), 50::numeric, 'Deleting the converted withdrawal restores the source');
select is((select balance from public.e_wallets where id = :'cash'), 5::numeric, 'Archived cash remains untouched across create, edit and delete');

update public.e_wallets set is_active = false, status = 'deleted' where id = :'cash';
select public.record_transaction_checked(
  10, null, :'expense', 'Deleted cash only', 'ewallet', null, null, current_date, 'withdrawal', :'readonly_wallet', 1
) as deleted_only_withdrawal_id \gset
select is((select balance from public.e_wallets where id = :'cash'), 5::numeric, 'Withdrawing with only soft-deleted cash leaves it untouched');
reset role;
select is((select count(*) from private.withdrawal_cash_links where transaction_id = :'deleted_only_withdrawal_id' and wallet_id is null), 1::bigint, 'Missing cash is recorded explicitly');
insert into public.e_wallets (user_id, wallet_name, wallet_type, balance)
values (:'owner', 'New cash', 'cash', 20) returning id as later_cash \gset
set local role authenticated;
select lives_ok(format($$
  select public.update_transaction_checked(10, null, %L, 'Edited', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 1)
$$, :'expense', :'deleted_only_withdrawal_id', :'readonly_wallet'), 'Description edits preserve a null cash link');
select is((select balance from public.e_wallets where id = :'later_cash'), 20::numeric, 'A later cash wallet receives no historical credit');
select lives_ok(format($$
  select public.update_transaction_checked(12, null, %L, 'Edited', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 1)
$$, :'expense', :'deleted_only_withdrawal_id', :'readonly_wallet'), 'Principal edits preserve a null link');
select is((select balance from public.e_wallets where id = :'later_cash'), 20::numeric, 'Increasing principal cannot fabricate a cash credit');
select public.delete_transaction(:'deleted_only_withdrawal_id');
select is((select balance from public.e_wallets where id = :'readonly_wallet'), 50::numeric, 'Deleting a withdrawal with only soft-deleted cash restores the source');
select is((select balance from public.e_wallets where id = :'cash'), 5::numeric, 'Deleting a withdrawal with only soft-deleted cash never debits it');

select is((select balance from public.e_wallets where id = :'later_cash'), 20::numeric, 'Deleting a null-linked withdrawal leaves later cash untouched');

reset role;
insert into public.transactions (user_id, created_by, type, amount, transaction_date, category_id, payment_method, wallet_id)
values (:'owner', :'owner', 'withdrawal', 6, current_date, :'expense', 'ewallet', :'readonly_wallet')
returning id as legacy_id \gset
update public.e_wallets set balance = balance - 6 where id = :'readonly_wallet';
set local role authenticated;
select lives_ok(format($$
  select public.update_transaction_checked(6, null, %L, 'Edited', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 0)
$$, :'expense', :'legacy_id', :'readonly_wallet'), 'Legacy notes can change without replaying cash');
select is((select balance from public.e_wallets where id = :'later_cash'), 20::numeric, 'Legacy note changes preserve active cash');
select lives_ok(format($$
  select public.update_transaction_checked(8, null, %L, 'Edited', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 0)
$$, :'expense', :'legacy_id', :'readonly_wallet'), 'Legacy principal edits use active cash');
select is((select balance from public.e_wallets where id = :'later_cash'), 22::numeric, 'Legacy edits credit only the difference');
select public.delete_transaction(:'legacy_id');
select is((select balance from public.e_wallets where id = :'later_cash'), 14::numeric, 'Legacy deletion reverses principal from active cash');
update public.e_wallets set status = 'archived', is_active = false where id = :'later_cash';
reset role;
insert into public.transactions (user_id, created_by, type, amount, transaction_date, category_id, payment_method, wallet_id)
values (:'owner', :'owner', 'withdrawal', 6, current_date, :'expense', 'ewallet', :'readonly_wallet')
returning id as legacy_id \gset
update public.e_wallets set balance = balance - 6 where id = :'readonly_wallet';
set local role authenticated;
select public.delete_transaction(:'legacy_id');
select is((select balance from public.e_wallets where id = :'later_cash'), 14::numeric, 'Legacy deletion skips archived cash');
select is((select balance from public.e_wallets where id = :'cash'), 5::numeric, 'Legacy deletion skips deleted cash');

reset role;
insert into public.account_memberships (resource_type, resource_id, user_id, role, invited_by)
values ('e_wallet', :'other_wallet', :'viewer', 'transactor', :'owner'),
       ('e_wallet', :'other_wallet', :'owner', 'transactor', :'member');
set local role authenticated;
set local request.jwt.claim.sub = :'viewer';
select throws_ok(format($$
  select public.record_transaction_checked(1, null, %L, null, 'ewallet', null, null, current_date, 'expense', %L, 0)
$$, :'expense', :'other_wallet'), 'P0002', null, 'A share from a different owner cannot authorize a reused account ID');
set local request.jwt.claim.sub = :'owner';
select throws_ok(format($$
  select public.update_transaction_checked(8.25, null, %L, 'Repoint owner', %L, 'ewallet', null, null, current_date, 'expense', %L, 0)
$$, :'expense', :'first_id', :'other_wallet'), 'P0002', 'Source account was not found, inactive, or read-only.', 'An owner cannot repoint their own entry onto another owner shared account');
reset role;
select is((select balance from public.e_wallets where id = :'other_wallet'), 50::numeric, 'A mismatched share cannot debit the new owner');

select ok(not exists (
  select 1 from pg_catalog.aclexplode((select relacl from pg_catalog.pg_class where oid = 'private.withdrawal_cash_links'::regclass))
  where grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)
), 'Private cash links grant no privileges to public or browser roles');

set local role authenticated;
update public.e_wallets set status = 'active', is_active = true where id = :'later_cash';
select public.record_transaction_checked(
  3, null, :'expense', 'Conversion', 'ewallet', null, null, current_date, 'expense', :'readonly_wallet', 0
) as conversion_id \gset
select lives_ok(format($$
  select public.update_transaction_checked(3, null, %L, 'Conversion', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 0)
$$, :'expense', :'conversion_id', :'readonly_wallet'), 'Converting an expense creates a withdrawal');
select is((select balance from public.e_wallets where id = :'later_cash'), 17::numeric, 'Conversion credits the active wallet');
select lives_ok(format($$
  select public.update_transaction_checked(5, null, %L, 'Conversion', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 0)
$$, :'expense', :'conversion_id', :'readonly_wallet'), 'Active cash accepts principal increases');
select is((select balance from public.e_wallets where id = :'later_cash'), 19::numeric, 'An increase credits only the difference');
select lives_ok(format($$
  select public.update_transaction_checked(5, null, %L, 'Conversion', %L, 'ewallet', null, null, current_date, 'expense', %L, 0)
$$, :'expense', :'conversion_id', :'readonly_wallet'), 'Converting a withdrawal reverses its credit');
select is((select balance from public.e_wallets where id = :'later_cash'), 14::numeric, 'Conversion removes the full cash credit');
reset role;
select is((select count(*) from private.withdrawal_cash_links where transaction_id = :'conversion_id'), 0::bigint, 'Conversion removes the link');
set local role authenticated;
select lives_ok(format($$
  select public.update_transaction_checked(5, null, %L, 'Conversion', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 0)
$$, :'expense', :'conversion_id', :'readonly_wallet'), 'A second conversion recreates the link');
reset role;
select is(
  (select wallet_id from private.withdrawal_cash_links where transaction_id = :'conversion_id'),
  :'later_cash'::uuid,
  'Reconversion records the active cash wallet before cleanup'
);
set local role authenticated;
update public.e_wallets set wallet_type = 'gcash' where id = :'later_cash';
select throws_ok(format($$
  select public.update_transaction_checked(7, null, %L, 'Increase reclassified', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 0)
$$, :'expense', :'conversion_id', :'readonly_wallet'), 'P0002', 'Account was not found, inactive, or read-only.', 'Reclassified wallet rejects principal increase');
select lives_ok(format($$
  select public.update_transaction_checked(5, null, %L, 'Describe reclassified', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 0)
$$, :'expense', :'conversion_id', :'readonly_wallet'), 'Reclassified linked wallet still allows metadata edit');
select lives_ok(format($$
  select public.update_transaction_checked(3, null, %L, 'Decrease reclassified', %L, 'ewallet', null, null, current_date, 'withdrawal', %L, 0)
$$, :'expense', :'conversion_id', :'readonly_wallet'), 'Reclassified linked wallet still allows principal decrease');
select is((select balance from public.e_wallets where id = :'later_cash'), 17::numeric, 'Reclassified linked wallet reverses exact difference');
select public.delete_user_data_checked();
reset role;
select is((select count(*) from private.withdrawal_cash_links where transaction_id = :'conversion_id'), 0::bigint, 'Account data removal clears withdrawal links');

select * from finish();
rollback;
