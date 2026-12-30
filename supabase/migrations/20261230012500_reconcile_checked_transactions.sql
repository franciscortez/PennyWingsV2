set lock_timeout = '5s';

drop function if exists public.process_transaction_checked(numeric, uuid, uuid, text, text, uuid, uuid, date, text, uuid, numeric);
drop function if exists public.update_transaction_checked(numeric, uuid, uuid, text, uuid, text, uuid, uuid, date, text, uuid, numeric);
drop function if exists public.process_transaction(text, numeric, text, date, uuid, text, uuid, uuid, uuid, uuid, uuid, numeric);

create table if not exists private.withdrawal_cash_links (
  transaction_id uuid primary key references public.transactions(id) on delete cascade,
  wallet_id uuid references public.e_wallets(id) on delete set null
);

revoke all on private.withdrawal_cash_links from public, anon, authenticated;

create function private.apply_transaction_balances(
  previous_tx public.transactions,
  next_tx public.transactions
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  owner_id uuid := coalesce(next_tx.user_id, previous_tx.user_id);
  old_debit numeric := case when previous_tx.type = 'income'
    then -previous_tx.amount else previous_tx.amount + previous_tx.fee_amount end;
  new_debit numeric := case when next_tx.type = 'income'
    then -next_tx.amount else next_tx.amount + next_tx.fee_amount end;
  account record;
  available numeric;
  method text;
  active boolean;
  cash_id uuid;
  cash_delta numeric := 0;
  tracked boolean := false;
begin
  if previous_tx.type = 'withdrawal' then
    select wallet_id into cash_id from private.withdrawal_cash_links
    where transaction_id = previous_tx.id;
    tracked := found;
    cash_delta := -previous_tx.amount;
  end if;
  if next_tx.type = 'withdrawal' then
    cash_delta := cash_delta + next_tx.amount;
  end if;
  if not tracked and cash_delta <> 0 then
    select id into cash_id from public.e_wallets
    where user_id = owner_id and wallet_type = 'cash' and is_active and status = 'active'
    order by created_at, id
    limit 1;
  end if;
  for account in
    with changes(kind, id, delta, leg) as (
      values
        ('bank_card', previous_tx.card_id, old_debit, 'reverse'),
        ('e_wallet', previous_tx.wallet_id, old_debit, 'reverse'),
        ('bank_card', case when previous_tx.type = 'transfer' then previous_tx.to_card_id end, -previous_tx.amount, 'reverse'),
        ('e_wallet', case when previous_tx.type = 'transfer' then previous_tx.to_wallet_id end, -previous_tx.amount, 'reverse'),
        ('bank_card', next_tx.card_id, -new_debit, 'source'),
        ('e_wallet', next_tx.wallet_id, -new_debit, 'source'),
        ('bank_card', case when next_tx.type = 'transfer' then next_tx.to_card_id end, next_tx.amount, 'destination'),
        ('e_wallet', case when next_tx.type = 'transfer' then next_tx.to_wallet_id end, next_tx.amount, 'destination'),
        ('e_wallet', cash_id, cash_delta, 'cash')
    )
    select kind, id, sum(delta) as delta,
      bool_or(leg = 'source') as is_source,
      bool_or(leg = 'destination') as is_destination,
      bool_or(leg = 'cash') as is_cash
    from changes
    where id is not null
    group by kind, id
    order by kind, id
  loop
    if actor_id <> owner_id and (account.is_source or account.is_destination) then
      perform 1 from public.account_memberships
      where user_id = actor_id and resource_type = account.kind
        and resource_id = account.id and role = 'transactor' and invited_by = owner_id
      for share;
      if not found then
        raise exception using errcode = 'P0002', message = 'Account was not found, inactive, or read-only.';
      end if;
    end if;

    if account.kind = 'bank_card' then
      select balance, 'card', is_active and status = 'active' into available, method, active
      from public.bank_cards
      where id = account.id and user_id = owner_id
      for no key update;
    else
      select balance, case when wallet_type = 'cash' then 'cash' else 'ewallet' end,
        is_active and status = 'active' into available, method, active
      from public.e_wallets
      where id = account.id and user_id = owner_id
        and (actor_id = owner_id or wallet_type not in ('cash', 'lent') or account.is_cash)
        and (not account.is_cash or wallet_type = 'cash' or (tracked and cash_delta <= 0))
      for no key update;
    end if;

    if not found or (not active and (account.is_source or account.is_destination
      or (account.is_cash and (not tracked or cash_delta > 0)))) then
      raise exception using errcode = 'P0002', message = 'Account was not found, inactive, or read-only.';
    end if;
    if account.is_source and method <> next_tx.payment_method then
      raise exception using errcode = '22023', message = 'The payment method does not match the source account.';
    end if;
    if abs(available) >= 'Infinity'::numeric or abs(account.delta) >= 'Infinity'::numeric then
      raise exception using errcode = '22023', message = 'Account amounts must be finite.';
    end if;
    if account.delta < 0 and available < -account.delta then
      raise exception using errcode = 'P0001', message = 'Insufficient balance.';
    end if;

    if account.delta <> 0 then
      if account.kind = 'bank_card' then
        update public.bank_cards set balance = balance + account.delta where id = account.id;
      else
        update public.e_wallets set balance = balance + account.delta where id = account.id;
      end if;
    end if;
  end loop;
  return cash_id;
end;
$$;

revoke all on function private.apply_transaction_balances(public.transactions, public.transactions)
  from public, anon, authenticated;

create function private.save_transaction_checked(
  p_id uuid,
  p_amount numeric,
  p_card_id uuid,
  p_category_id uuid,
  p_description text,
  p_payment_method text,
  p_to_card_id uuid,
  p_to_wallet_id uuid,
  p_transaction_date date,
  p_type text,
  p_wallet_id uuid,
  p_fee_amount numeric
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  previous_tx public.transactions%rowtype;
  next_tx public.transactions%rowtype;
  saved_id uuid;
  cash_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  if p_type is null or p_type not in ('income', 'expense', 'withdrawal', 'transfer') then
    raise exception using errcode = '22023', message = 'Choose a valid transaction type.';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount >= 'Infinity'::numeric or p_amount <> round(p_amount, 2) then
    raise exception using errcode = '22023', message = 'Enter a positive amount with at most two decimal places.';
  end if;
  if p_fee_amount < 0 or p_fee_amount >= 'Infinity'::numeric or p_fee_amount <> round(p_fee_amount, 2)
    or (p_type = 'income' and p_fee_amount <> 0) then
    raise exception using errcode = '22023', message = 'Choose a valid fee for this transaction.';
  end if;
  if p_transaction_date is null or not isfinite(p_transaction_date) then
    raise exception using errcode = '22004', message = 'Transaction date is required.';
  end if;
  if p_payment_method is null or p_payment_method not in ('card', 'cash', 'ewallet') then
    raise exception using errcode = '22023', message = 'Choose a valid payment method.';
  end if;
  if num_nonnulls(p_card_id, p_wallet_id) <> 1 then
    raise exception using errcode = '22023', message = 'Choose exactly one source account.';
  end if;
  if p_type = 'withdrawal' and p_payment_method = 'cash' then
    raise exception using errcode = '22023', message = 'Withdrawals must come from a card or e-wallet.';
  end if;
  if p_type = 'transfer' then
    if num_nonnulls(p_to_card_id, p_to_wallet_id) <> 1 then
      raise exception using errcode = '22023', message = 'Choose exactly one destination account.';
    end if;
    if p_card_id = p_to_card_id or p_wallet_id = p_to_wallet_id then
      raise exception using errcode = '22023', message = 'Choose a different destination account.';
    end if;
  elsif p_to_card_id is not null or p_to_wallet_id is not null then
    raise exception using errcode = '22023', message = 'Only transfers can have a destination account.';
  end if;

  if p_id is not null then
    select * into previous_tx
    from public.transactions
    where id = p_id and user_id = actor_id
    for update;
    if not found then
      raise exception using errcode = 'P0002', message = 'Transaction was not found.';
    end if;
    if previous_tx.debt_payment_id is not null then
      raise exception using errcode = '42501', message = 'Debt repayments must be managed through Debts.';
    end if;
  end if;

  next_tx.user_id := case when p_card_id is not null
    then public.get_account_owner('bank_card', p_card_id)
    else public.get_account_owner('e_wallet', p_wallet_id) end;
  if next_tx.user_id is null or (p_id is not null and next_tx.user_id <> actor_id)
    or not public.can_transact_account(
      case when p_card_id is not null then 'bank_card' else 'e_wallet' end,
      coalesce(p_card_id, p_wallet_id)
    ) then
    raise exception using errcode = 'P0002', message = 'Source account was not found, inactive, or read-only.';
  end if;

  perform 1 from public.categories
  where id = p_category_id
    and type = case when p_type = 'income' then 'income' else 'expense' end
    and (user_id is null or user_id in (actor_id, next_tx.user_id) or id = previous_tx.category_id)
  for share;
  if not found then
    raise exception using errcode = 'P0002', message = 'Choose a valid category for this transaction.';
  end if;

  next_tx.card_id := p_card_id;
  next_tx.wallet_id := p_wallet_id;
  next_tx.to_card_id := p_to_card_id;
  next_tx.to_wallet_id := p_to_wallet_id;
  next_tx.amount := p_amount;
  next_tx.fee_amount := coalesce(
    p_fee_amount, case when p_type = previous_tx.type then previous_tx.fee_amount end, 0
  );
  next_tx.type := p_type;
  next_tx.payment_method := p_payment_method;

  cash_id := private.apply_transaction_balances(previous_tx, next_tx);

  if p_id is not null then
    update public.transactions
    set type = p_type, amount = p_amount, fee_amount = next_tx.fee_amount,
        description = p_description, transaction_date = p_transaction_date,
        category_id = p_category_id, payment_method = p_payment_method,
        card_id = p_card_id, wallet_id = p_wallet_id,
        to_card_id = p_to_card_id, to_wallet_id = next_tx.to_wallet_id,
        updated_at = statement_timestamp()
    where id = p_id and user_id = actor_id;
    saved_id := p_id;
  else
    insert into public.transactions (
      user_id, created_by, type, amount, fee_amount, description, transaction_date,
      category_id, payment_method, card_id, wallet_id, to_card_id, to_wallet_id
    ) values (
      next_tx.user_id, actor_id, p_type, p_amount, next_tx.fee_amount, p_description, p_transaction_date,
      p_category_id, p_payment_method, p_card_id, p_wallet_id, p_to_card_id, next_tx.to_wallet_id
    ) returning id into saved_id;
  end if;

  if p_type = 'withdrawal' and previous_tx.type is distinct from 'withdrawal' then
    insert into private.withdrawal_cash_links (transaction_id, wallet_id)
    values (saved_id, cash_id)
    on conflict (transaction_id) do update set wallet_id = excluded.wallet_id;
  elsif previous_tx.type = 'withdrawal' and p_type <> 'withdrawal' then
    delete from private.withdrawal_cash_links where transaction_id = saved_id;
  end if;

  return saved_id;
end;
$$;

revoke all on function private.save_transaction_checked(uuid, numeric, uuid, uuid, text, text, uuid, uuid, date, text, uuid, numeric)
  from public, anon, authenticated;

create function public.record_transaction_checked(
  p_amount numeric,
  p_card_id uuid,
  p_category_id uuid,
  p_description text,
  p_payment_method text,
  p_to_card_id uuid,
  p_to_wallet_id uuid,
  p_transaction_date date,
  p_type text,
  p_wallet_id uuid,
  p_fee_amount numeric default 0
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.save_transaction_checked(
    null, p_amount, p_card_id, p_category_id, p_description, p_payment_method,
    p_to_card_id, p_to_wallet_id, p_transaction_date, p_type, p_wallet_id, p_fee_amount
  );
$$;

create function public.process_transaction_checked(
  p_amount numeric,
  p_card_id uuid,
  p_category_id uuid,
  p_description text,
  p_payment_method text,
  p_to_card_id uuid,
  p_to_wallet_id uuid,
  p_transaction_date date,
  p_type text,
  p_wallet_id uuid,
  p_fee_amount numeric
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select public.record_transaction_checked(
    p_amount, p_card_id, p_category_id, p_description, p_payment_method,
    p_to_card_id, p_to_wallet_id, p_transaction_date, p_type, p_wallet_id, p_fee_amount
  );
$$;

create or replace function public.process_transaction_checked(
  p_amount numeric,
  p_card_id uuid,
  p_category_id uuid,
  p_description text,
  p_payment_method text,
  p_to_card_id uuid,
  p_to_wallet_id uuid,
  p_transaction_date date,
  p_type text,
  p_wallet_id uuid
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select public.record_transaction_checked(
    p_amount, p_card_id, p_category_id, p_description, p_payment_method,
    p_to_card_id, p_to_wallet_id, p_transaction_date, p_type, p_wallet_id, 0
  );
$$;

create function public.update_transaction_checked(
  p_amount numeric,
  p_card_id uuid,
  p_category_id uuid,
  p_description text,
  p_id uuid,
  p_payment_method text,
  p_to_card_id uuid,
  p_to_wallet_id uuid,
  p_transaction_date date,
  p_type text,
  p_wallet_id uuid,
  p_fee_amount numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_id is null then
    raise exception using errcode = 'P0002', message = 'Transaction was not found.';
  end if;
  perform private.save_transaction_checked(
    p_id, p_amount, p_card_id, p_category_id, p_description, p_payment_method,
    p_to_card_id, p_to_wallet_id, p_transaction_date, p_type, p_wallet_id, coalesce(p_fee_amount, 0)
  );
end;
$$;

create or replace function public.update_transaction_checked(
  p_amount numeric,
  p_card_id uuid,
  p_category_id uuid,
  p_description text,
  p_id uuid,
  p_payment_method text,
  p_to_card_id uuid,
  p_to_wallet_id uuid,
  p_transaction_date date,
  p_type text,
  p_wallet_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_id is null then
    raise exception using errcode = 'P0002', message = 'Transaction was not found.';
  end if;
  perform private.save_transaction_checked(
    p_id, p_amount, p_card_id, p_category_id, p_description, p_payment_method,
    p_to_card_id, p_to_wallet_id, p_transaction_date, p_type, p_wallet_id, null
  );
end;
$$;

create or replace function public.update_transaction(
  p_id uuid,
  p_type text,
  p_amount numeric,
  p_description text,
  p_transaction_date date,
  p_category_id uuid,
  p_payment_method text,
  p_card_id uuid default null,
  p_wallet_id uuid default null,
  p_to_card_id uuid default null,
  p_to_wallet_id uuid default null
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select public.update_transaction_checked(
    p_amount, p_card_id, p_category_id, p_description, p_id, p_payment_method,
    p_to_card_id, p_to_wallet_id, p_transaction_date, p_type, p_wallet_id
  );
$$;

create or replace function public.delete_transaction(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  previous_tx public.transactions%rowtype;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  select * into previous_tx from public.transactions
  where id = p_id and user_id = actor_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Transaction was not found or is unauthorized.';
  end if;

  if previous_tx.debt_payment_id is not null then
    raise exception using errcode = '42501', message = 'Debt repayments must be reversed through Debts.';
  end if;
  perform private.apply_transaction_balances(previous_tx, null);
  delete from public.transactions where id = p_id and user_id = actor_id;
end;
$$;

create function public.process_transaction(
  p_type text,
  p_amount numeric,
  p_description text,
  p_transaction_date date,
  p_category_id uuid,
  p_payment_method text,
  p_card_id uuid,
  p_wallet_id uuid,
  p_to_card_id uuid,
  p_to_wallet_id uuid,
  p_user_id uuid,
  p_fee_amount numeric
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  transaction_id uuid;
begin
  transaction_id := public.record_transaction_checked(
    p_amount, p_card_id, p_category_id, p_description, p_payment_method,
    p_to_card_id, p_to_wallet_id, p_transaction_date, p_type, p_wallet_id, p_fee_amount
  );
  if not exists (
    select 1 from public.transactions where id = transaction_id and user_id = p_user_id
  ) then
    raise exception using errcode = '42501', message = 'Unauthorized.';
  end if;
  return jsonb_build_object('id', transaction_id);
end;
$$;

create or replace function public.process_transaction(
  p_type text,
  p_amount numeric,
  p_description text,
  p_transaction_date date,
  p_category_id uuid,
  p_payment_method text,
  p_card_id uuid default null,
  p_wallet_id uuid default null,
  p_to_card_id uuid default null,
  p_to_wallet_id uuid default null,
  p_user_id uuid default auth.uid()
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select public.process_transaction(
    p_type, p_amount, p_description, p_transaction_date, p_category_id, p_payment_method,
    p_card_id, p_wallet_id, p_to_card_id, p_to_wallet_id, p_user_id, 0
  );
$$;

revoke all on table public.transactions from public, anon, authenticated;
grant select on table public.transactions to authenticated;

revoke update, truncate, trigger on table public.bank_cards, public.e_wallets
  from public, anon, authenticated;
grant update (card_name, card_type, color, text_color, last_four, updated_at, is_active, status, is_hidden)
  on public.bank_cards to authenticated;
grant update (wallet_name, wallet_type, color, text_color, account_identifier, updated_at, is_active, status, is_hidden)
  on public.e_wallets to authenticated;

revoke all on function
  public.update_card_balance(uuid, numeric),
  public.update_wallet_balance(uuid, numeric),
  public.process_transaction(text, numeric, text, date, uuid, text, uuid, uuid, uuid, uuid, uuid),
  public.process_transaction(text, numeric, text, date, uuid, text, uuid, uuid, uuid, uuid, uuid, numeric)
  from public, anon, authenticated;

do $$
declare
  fn record;
begin
  for fn in
    select p.oid
    from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = 'update_transaction_legacy'
  loop
    execute format(
      'revoke all on function %s from public, anon, authenticated',
      fn.oid::regprocedure
    );
  end loop;
end;
$$;

revoke all on function
  public.record_transaction_checked(numeric, uuid, uuid, text, text, uuid, uuid, date, text, uuid, numeric),
  public.process_transaction_checked(numeric, uuid, uuid, text, text, uuid, uuid, date, text, uuid),
  public.process_transaction_checked(numeric, uuid, uuid, text, text, uuid, uuid, date, text, uuid, numeric),
  public.update_transaction_checked(numeric, uuid, uuid, text, uuid, text, uuid, uuid, date, text, uuid),
  public.update_transaction_checked(numeric, uuid, uuid, text, uuid, text, uuid, uuid, date, text, uuid, numeric),
  public.update_transaction(uuid, text, numeric, text, date, uuid, text, uuid, uuid, uuid, uuid),
  public.delete_transaction(uuid)
  from public, anon;

grant execute on function
  public.record_transaction_checked(numeric, uuid, uuid, text, text, uuid, uuid, date, text, uuid, numeric),
  public.process_transaction_checked(numeric, uuid, uuid, text, text, uuid, uuid, date, text, uuid),
  public.process_transaction_checked(numeric, uuid, uuid, text, text, uuid, uuid, date, text, uuid, numeric),
  public.update_transaction_checked(numeric, uuid, uuid, text, uuid, text, uuid, uuid, date, text, uuid),
  public.update_transaction_checked(numeric, uuid, uuid, text, uuid, text, uuid, uuid, date, text, uuid, numeric),
  public.update_transaction(uuid, text, numeric, text, date, uuid, text, uuid, uuid, uuid, uuid),
  public.delete_transaction(uuid)
  to authenticated;

reset lock_timeout;
