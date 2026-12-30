set lock_timeout = '5s';

create table public.recurring_payments (
  id uuid primary key,
  user_id uuid not null,
  schedule_id uuid not null,
  occurrence_id uuid not null,
  transaction_id uuid references public.transactions(id) on delete set null,
  debt_payment_id uuid references public.debt_payments(id) on delete set null,
  ledger_id uuid not null,
  origin text not null check (origin in ('recorded', 'linked')),
  amount numeric not null check (amount > 0),
  applied_amount numeric not null check (applied_amount > 0),
  payment_date date not null,
  original_amount numeric not null,
  original_payment_date date not null,
  source_name text,
  card_id uuid,
  wallet_id uuid,
  category_id uuid,
  note text check (length(note) <= 1000),
  status text not null default 'completed' check (status in ('completed', 'reversed', 'unlinked')),
  reversed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (user_id, schedule_id) references public.recurring_schedules(user_id, id) on delete cascade,
  foreign key (user_id, occurrence_id) references public.recurring_occurrences(user_id, id) on delete cascade,
  check (num_nonnulls(transaction_id, debt_payment_id) <= 1),
  check ((status = 'completed') = (reversed_at is null))
);

create unique index recurring_payments_one_active_expense on public.recurring_payments(transaction_id)
  where status = 'completed' and transaction_id is not null;
create unique index recurring_payments_one_active_repayment on public.recurring_payments(debt_payment_id, occurrence_id)
  where status = 'completed' and debt_payment_id is not null;
create index recurring_payments_occurrence on public.recurring_payments(occurrence_id);
create index recurring_payments_owner on public.recurring_payments(user_id, id);
create index recurring_payments_schedule on public.recurring_payments(schedule_id);

alter table public.recurring_payments enable row level security;
revoke all on public.recurring_payments from public, anon, authenticated;
grant select on public.recurring_payments to authenticated;
create policy recurring_payments_read_own on public.recurring_payments
  for select to authenticated using (user_id = (select auth.uid()));

alter table public.debts add column reopened_count integer not null default 0;

create function private.reconcile_recurring_occurrence()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  plan public.recurring_schedules;
  paid numeric;
begin
  select * into plan from public.recurring_schedules where id = new.schedule_id for update;
  perform 1 from public.recurring_occurrences where id = new.occurrence_id for update;
  select coalesce(sum(applied_amount), 0) into paid
  from public.recurring_payments where occurrence_id = new.occurrence_id and status = 'completed';

  update public.recurring_occurrences
  set paid_amount = paid,
      status = case
        when status = 'skipped' then 'skipped'
        when paid > 0 and (plan.debt_id is null or paid >= amount) then 'paid'
        else 'open' end,
      reopened_count = reopened_count
        + case when tg_op = 'UPDATE' and old.status = 'completed' and new.status <> 'completed' then 1 else 0 end
  where id = new.occurrence_id;
  perform private.refresh_recurring_schedule(new.schedule_id);
  return new;
end;
$$;

create trigger reconcile_recurring_occurrence
after insert or update of status, applied_amount on public.recurring_payments
for each row execute function private.reconcile_recurring_occurrence();

create function private.sync_recurring_expense()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    update public.recurring_payments
    set status = 'reversed', reversed_at = statement_timestamp()
    where transaction_id = old.id and status = 'completed';
    return old;
  end if;
  if new.type <> 'expense' then
    update public.recurring_payments
    set status = 'reversed', reversed_at = statement_timestamp()
    where transaction_id = new.id and status = 'completed';
  else
    update public.recurring_payments
    set amount = new.amount, applied_amount = new.amount, payment_date = new.transaction_date,
        card_id = new.card_id, wallet_id = new.wallet_id, category_id = new.category_id,
        source_name = private.recurring_source_name(new.card_id, new.wallet_id)
    where transaction_id = new.id and status = 'completed';
  end if;
  return new;
end;
$$;

create function private.recurring_source_name(p_card_id uuid, p_wallet_id uuid)
returns text
language sql stable set search_path = ''
as $$
  select coalesce(
    (select card_name from public.bank_cards where id = p_card_id),
    (select wallet_name from public.e_wallets where id = p_wallet_id)
  );
$$;

create trigger sync_recurring_expense_delete
before delete on public.transactions
for each row execute function private.sync_recurring_expense();

create trigger sync_recurring_expense_update
after update on public.transactions
for each row
when ((old.amount, old.transaction_date, old.type, old.category_id)
  is distinct from (new.amount, new.transaction_date, new.type, new.category_id)
  or (new.card_id is distinct from old.card_id and new.card_id is not null)
  or (new.wallet_id is distinct from old.wallet_id and new.wallet_id is not null))
execute function private.sync_recurring_expense();

create function private.sync_recurring_repayment()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.debts set reopened_count = reopened_count + 1 where id = new.debt_id;
  update public.recurring_payments
  set status = 'reversed', reversed_at = statement_timestamp()
  where debt_payment_id = new.id and status = 'completed';
  return new;
end;
$$;

create trigger sync_recurring_repayment
after update of status on public.debt_payments
for each row when (old.status = 'completed' and new.status = 'reversed')
execute function private.sync_recurring_repayment();

create function private.recurring_payment_result(payment public.recurring_payments)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', payment.id, 'ledger_id', payment.ledger_id, 'amount', payment.amount, 'status', payment.status
  );
$$;

create function private.check_recurring_payment(p_amount numeric, p_payment_date date, p_card_id uuid, p_wallet_id uuid)
returns void
language plpgsql set search_path = ''
as $$
begin
  if p_amount is null or p_amount <= 0 or p_amount >= 1000000000000 or p_amount <> round(p_amount, 2) then
    raise exception using errcode = '22023', message = 'Enter a positive amount with at most two decimal places.';
  end if;
  if p_payment_date is null or p_payment_date not between date '1900-01-01' and private.financial_today() then
    raise exception using errcode = '22023', message = 'Choose today or an earlier payment date.';
  end if;
  if num_nonnulls(p_card_id, p_wallet_id) <> 1 then
    raise exception using errcode = '22023', message = 'Choose exactly one source account.';
  end if;
end;
$$;

create function private.lock_recurring_source(p_card_id uuid, p_wallet_id uuid)
returns void
language plpgsql set search_path = ''
as $$
begin
  perform 1 from public.bank_cards where id = p_card_id and user_id = auth.uid() for no key update;
  perform 1 from public.e_wallets where id = p_wallet_id and user_id = auth.uid() for no key update;
end;
$$;

create function public.record_recurring_expense_checked(
  p_request_id uuid, p_occurrence_id uuid, p_amount numeric, p_payment_date date, p_category_id uuid,
  p_card_id uuid default null, p_wallet_id uuid default null, p_note text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  plan public.recurring_schedules;
  item public.recurring_occurrences;
  saved public.recurring_payments;
  clean_note text := nullif(btrim(p_note), '');
  method text := 'card';
  recorded uuid;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  perform private.lock_recurring_source(p_card_id, p_wallet_id);
  plan := private.lock_recurring_schedule(
    (select schedule_id from public.recurring_occurrences where id = p_occurrence_id and user_id = actor)
  );

  select * into saved from public.recurring_payments where id = p_request_id;
  if found then
    if saved.user_id = actor and saved.origin = 'recorded' and saved.debt_payment_id is null
      and (saved.occurrence_id, saved.original_amount, saved.original_payment_date, saved.note)
        is not distinct from (p_occurrence_id, p_amount, p_payment_date, clean_note)
    then
      return private.recurring_payment_result(saved);
    end if;
    raise exception using errcode = '23505', message = 'This request was already used. Refresh and check the payment.';
  end if;

  perform private.check_recurring_payment(p_amount, p_payment_date, p_card_id, p_wallet_id);
  select * into item from public.recurring_occurrences where id = p_occurrence_id for update;
  if item.status = 'paid' then
    raise exception using errcode = '23505', message = 'This payment is already recorded.';
  end if;
  if plan.debt_id is not null or not private.recurring_is_actionable(plan, item) then
    raise exception using errcode = '22023', message = 'This payment is no longer available.';
  end if;
  perform private.check_recurring_source(actor, p_card_id, p_wallet_id);
  perform private.check_recurring_category(actor, p_category_id);
  if p_wallet_id is not null then
    select case when wallet_type = 'cash' then 'cash' else 'ewallet' end into method
    from public.e_wallets where id = p_wallet_id;
  end if;

  recorded := public.record_transaction_checked(
    p_amount, p_card_id, p_category_id,
    plan.name || case when clean_note is null then '' else ' — ' || clean_note end,
    method, null, null, p_payment_date, 'expense', p_wallet_id, 0
  );
  insert into public.recurring_payments (
    id, user_id, schedule_id, occurrence_id, transaction_id, ledger_id, origin, amount, applied_amount, payment_date,
    original_amount, original_payment_date, source_name, card_id, wallet_id, category_id, note
  ) values (
    p_request_id, actor, plan.id, item.id, recorded, recorded, 'recorded', p_amount, p_amount, p_payment_date,
    p_amount, p_payment_date, private.recurring_source_name(p_card_id, p_wallet_id), p_card_id, p_wallet_id,
    p_category_id, clean_note
  ) returning * into saved;
  return private.recurring_payment_result(saved);
end;
$$;

create function public.record_recurring_repayment_checked(
  p_request_id uuid, p_occurrence_id uuid, p_amount numeric, p_payment_date date,
  p_card_id uuid default null, p_wallet_id uuid default null, p_note text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  plan public.recurring_schedules;
  item public.recurring_occurrences;
  saved public.recurring_payments;
  clean_note text := nullif(btrim(p_note), '');
  method text := 'card';
  recorded uuid;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  perform 1 from public.debts
  where user_id = actor and id = (
    select schedule.debt_id from public.recurring_occurrences occurrence
    join public.recurring_schedules schedule on schedule.id = occurrence.schedule_id
    where occurrence.id = p_occurrence_id and occurrence.user_id = actor
  ) for update;
  perform private.lock_recurring_source(p_card_id, p_wallet_id);
  plan := private.lock_recurring_schedule(
    (select schedule_id from public.recurring_occurrences where id = p_occurrence_id and user_id = actor)
  );

  select * into saved from public.recurring_payments where id = p_request_id;
  if found then
    if saved.user_id = actor and saved.origin = 'recorded' and saved.debt_payment_id is not null
      and (saved.occurrence_id, saved.original_amount, saved.original_payment_date, saved.card_id, saved.wallet_id, saved.note)
        is not distinct from (p_occurrence_id, p_amount, p_payment_date, p_card_id, p_wallet_id, clean_note)
    then
      return private.recurring_payment_result(saved);
    end if;
    raise exception using errcode = '23505', message = 'This request was already used. Refresh and check the payment.';
  end if;

  perform private.check_recurring_payment(p_amount, p_payment_date, p_card_id, p_wallet_id);
  select * into item from public.recurring_occurrences where id = p_occurrence_id for update;
  if item.status = 'paid' then
    raise exception using errcode = '23505', message = 'This installment is already paid.';
  end if;
  if plan.debt_id is null or not private.recurring_is_actionable(plan, item) then
    raise exception using errcode = '22023', message = 'This installment is no longer available.';
  end if;
  if p_amount > item.amount - item.paid_amount then
    raise exception using errcode = '22023',
      message = 'Payment amount exceeds what is left on this installment. Pay extra from Debts.';
  end if;
  perform private.check_recurring_source(actor, p_card_id, p_wallet_id);
  if p_wallet_id is not null then
    select case when wallet_type = 'cash' then 'cash' else 'ewallet' end into method
    from public.e_wallets where id = p_wallet_id;
  end if;

  recorded := (public.pay_debt_checked(
    plan.debt_id, p_amount, method, p_card_id, p_wallet_id, p_payment_date, clean_note
  ) ->> 'id')::uuid;
  insert into public.recurring_payments (
    id, user_id, schedule_id, occurrence_id, debt_payment_id, ledger_id, origin, amount, applied_amount, payment_date,
    original_amount, original_payment_date, source_name, card_id, wallet_id, note
  ) values (
    p_request_id, actor, plan.id, item.id, recorded, recorded, 'recorded', p_amount, p_amount, p_payment_date,
    p_amount, p_payment_date, private.recurring_source_name(p_card_id, p_wallet_id), p_card_id, p_wallet_id, clean_note
  ) returning * into saved;
  return private.recurring_payment_result(saved);
end;
$$;

create function public.list_recurring_candidates_checked(p_occurrence_id uuid)
returns table (
  ledger_id uuid, description text, payment_date date, amount numeric, available_amount numeric,
  source_name text, category_name text, matches_source boolean, matches_category boolean, matches_name boolean
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  actor uuid := auth.uid();
  plan public.recurring_schedules;
  item public.recurring_occurrences;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  select * into item from public.recurring_occurrences where id = p_occurrence_id and user_id = actor;
  if not found then
    raise exception using errcode = 'P0002', message = 'This payment is unavailable.';
  end if;
  select * into plan from public.recurring_schedules where id = item.schedule_id;
  if not private.recurring_is_actionable(plan, item) then
    return;
  end if;

  if plan.debt_id is not null then
    return query
    select p.id, coalesce(p.note, plan.name), p.payment_date, p.amount, p.amount - used.total,
      private.recurring_source_name(p.card_id, p.wallet_id), null::text,
      coalesce(p.card_id = plan.card_id or p.wallet_id = plan.wallet_id, false), false, false
    from public.debt_payments p
    cross join lateral (
      select coalesce(sum(r.applied_amount), 0) as total from public.recurring_payments r
      where r.debt_payment_id = p.id and r.status = 'completed'
    ) used
    where p.debt_id = plan.debt_id and p.user_id = actor and p.status = 'completed' and p.amount > used.total
      and not exists (
        select 1 from public.recurring_payments r
        where r.debt_payment_id = p.id and r.occurrence_id = item.id and r.status = 'completed'
      )
    order by abs(p.payment_date - item.due_date), p.id
    limit 50;
  else
    return query
    select t.id, t.description, t.transaction_date, t.amount, t.amount,
      private.recurring_source_name(t.card_id, t.wallet_id), c.name,
      coalesce(t.card_id = plan.card_id or t.wallet_id = plan.wallet_id, false),
      coalesce(t.category_id = plan.category_id, false),
      coalesce(strpos(lower(t.description), lower(plan.name)) > 0, false)
    from public.transactions t
    left join public.categories c on c.id = t.category_id
    where t.user_id = actor and t.type = 'expense' and t.debt_payment_id is null
      and t.transaction_date between item.due_date - 62 and item.due_date + 366
      and not exists (
        select 1 from public.recurring_payments r where r.transaction_id = t.id and r.status = 'completed'
      )
    order by
      coalesce((strpos(lower(t.description), lower(plan.name)) > 0)::integer * 3, 0)
        + (t.amount = item.amount)::integer * 2
        + coalesce((t.category_id = plan.category_id)::integer, 0)
        + coalesce((t.card_id = plan.card_id or t.wallet_id = plan.wallet_id)::integer, 0) desc,
      abs(t.transaction_date - item.due_date), t.id
    limit 50;
  end if;
end;
$$;

create function public.link_recurring_payment_checked(p_request_id uuid, p_occurrence_id uuid, p_ledger_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  plan public.recurring_schedules;
  item public.recurring_occurrences;
  saved public.recurring_payments;
  expense public.transactions;
  repayment public.debt_payments;
  available numeric;
  applied numeric;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  select * into expense from public.transactions where id = p_ledger_id and user_id = actor for update;
  select * into repayment from public.debt_payments where id = p_ledger_id and user_id = actor for update;
  plan := private.lock_recurring_schedule(
    (select schedule_id from public.recurring_occurrences where id = p_occurrence_id and user_id = actor)
  );

  select * into saved from public.recurring_payments where id = p_request_id;
  if found then
    if saved.user_id = actor and saved.origin = 'linked'
      and (saved.occurrence_id, saved.ledger_id) = (p_occurrence_id, p_ledger_id)
    then
      return private.recurring_payment_result(saved);
    end if;
    raise exception using errcode = '23505', message = 'This request was already used. Refresh and check the payment.';
  end if;

  select * into item from public.recurring_occurrences where id = p_occurrence_id for update;
  if item.status = 'paid' then
    raise exception using errcode = '23505', message = 'This payment is already recorded.';
  end if;
  if not private.recurring_is_actionable(plan, item) then
    raise exception using errcode = '22023', message = 'This payment is no longer available.';
  end if;

  if plan.debt_id is null then
    if expense.id is null or expense.type <> 'expense' or expense.debt_payment_id is not null then
      raise exception using errcode = 'P0002', message = 'Choose one of your recorded expenses.';
    end if;
    if exists (select 1 from public.recurring_payments where transaction_id = expense.id and status = 'completed') then
      raise exception using errcode = '23505', message = 'This expense is already linked to a scheduled payment.';
    end if;
    insert into public.recurring_payments (
      id, user_id, schedule_id, occurrence_id, transaction_id, ledger_id, origin, amount, applied_amount, payment_date,
      original_amount, original_payment_date, source_name, card_id, wallet_id, category_id
    ) values (
      p_request_id, actor, plan.id, item.id, expense.id, expense.id, 'linked', expense.amount, expense.amount,
      expense.transaction_date, expense.amount, expense.transaction_date,
      private.recurring_source_name(expense.card_id, expense.wallet_id), expense.card_id, expense.wallet_id, expense.category_id
    ) returning * into saved;
  else
    if repayment.id is null or repayment.debt_id <> plan.debt_id or repayment.status <> 'completed' then
      raise exception using errcode = 'P0002', message = 'Choose a completed repayment for this debt.';
    end if;
    select repayment.amount - coalesce(sum(applied_amount), 0) into available
    from public.recurring_payments where debt_payment_id = repayment.id and status = 'completed';
    if available <= 0 or exists (
      select 1 from public.recurring_payments
      where debt_payment_id = repayment.id and occurrence_id = item.id and status = 'completed'
    ) then
      raise exception using errcode = '23505', message = 'This repayment is already linked to scheduled installments.';
    end if;
    applied := least(available, item.amount - item.paid_amount);
    insert into public.recurring_payments (
      id, user_id, schedule_id, occurrence_id, debt_payment_id, ledger_id, origin, amount, applied_amount, payment_date,
      original_amount, original_payment_date, source_name, card_id, wallet_id
    ) values (
      p_request_id, actor, plan.id, item.id, repayment.id, repayment.id, 'linked', repayment.amount, applied,
      repayment.payment_date, repayment.amount, repayment.payment_date,
      private.recurring_source_name(repayment.card_id, repayment.wallet_id), repayment.card_id, repayment.wallet_id
    ) returning * into saved;
  end if;
  return private.recurring_payment_result(saved);
end;
$$;

create function public.unlink_recurring_payment_checked(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  saved public.recurring_payments;
begin
  perform private.lock_recurring_schedule(
    (select schedule_id from public.recurring_payments where id = p_id and user_id = auth.uid())
  );
  select * into saved from public.recurring_payments where id = p_id for update;
  if saved.origin <> 'linked' then
    raise exception using errcode = '22023', message = 'Reverse a recorded payment instead of unlinking it.';
  end if;
  update public.recurring_payments
  set status = 'unlinked', reversed_at = statement_timestamp()
  where id = p_id and status = 'completed';
end;
$$;

revoke all on function
  private.reconcile_recurring_occurrence(),
  private.sync_recurring_expense(),
  private.sync_recurring_repayment(),
  private.recurring_source_name(uuid, uuid),
  private.recurring_payment_result(public.recurring_payments),
  private.check_recurring_payment(numeric, date, uuid, uuid),
  private.lock_recurring_source(uuid, uuid),
  public.record_recurring_expense_checked(uuid,uuid,numeric,date,uuid,uuid,uuid,text),
  public.record_recurring_repayment_checked(uuid,uuid,numeric,date,uuid,uuid,text),
  public.list_recurring_candidates_checked(uuid),
  public.link_recurring_payment_checked(uuid,uuid,uuid),
  public.unlink_recurring_payment_checked(uuid)
  from public, anon, authenticated;

grant execute on function
  public.record_recurring_expense_checked(uuid,uuid,numeric,date,uuid,uuid,uuid,text),
  public.record_recurring_repayment_checked(uuid,uuid,numeric,date,uuid,uuid,text),
  public.list_recurring_candidates_checked(uuid),
  public.link_recurring_payment_checked(uuid,uuid,uuid),
  public.unlink_recurring_payment_checked(uuid)
  to authenticated;

reset lock_timeout;
