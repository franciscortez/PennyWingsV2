set lock_timeout = '5s';

create table public.recurring_schedules (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 160),
  amount numeric not null check (amount > 0 and amount < 1000000000000 and amount = round(amount, 2)),
  category_id uuid not null references public.categories(id),
  start_date date not null check (start_date between date '1900-01-01' and date '9999-10-31'),
  card_id uuid references public.bank_cards(id) on delete set null,
  wallet_id uuid references public.e_wallets(id) on delete set null,
  note text check (length(note) <= 1000),
  reminder_days smallint default 3 check (reminder_days between 0 and 3),
  created_at timestamptz not null default now(),
  unique (user_id, id),
  check (num_nonnulls(card_id, wallet_id) <= 1)
);

create table public.recurring_occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  schedule_id uuid not null,
  sequence_no integer not null check (sequence_no > 0),
  due_date date not null,
  amount numeric not null check (amount > 0 and amount < 1000000000000 and amount = round(amount, 2)),
  note text check (length(note) <= 1000),
  foreign key (user_id, schedule_id) references public.recurring_schedules(user_id, id) on delete cascade,
  unique (schedule_id, sequence_no)
);

create index recurring_occurrences_owner_due on public.recurring_occurrences(user_id, due_date, id);

alter table public.recurring_schedules enable row level security;
alter table public.recurring_occurrences enable row level security;
revoke all on public.recurring_schedules, public.recurring_occurrences from public, anon, authenticated;
grant select on public.recurring_schedules, public.recurring_occurrences to authenticated;
create policy recurring_schedules_read_own on public.recurring_schedules
  for select to authenticated using (user_id = (select auth.uid()));
create policy recurring_occurrences_read_own on public.recurring_occurrences
  for select to authenticated using (user_id = (select auth.uid()));

create function private.fill_recurring_schedule(plan public.recurring_schedules)
returns void
language plpgsql set search_path = ''
as $$
declare
  horizon date := (statement_timestamp() at time zone 'Asia/Manila')::date + 45;
  next_sequence integer;
  end_sequence integer;
begin
  select coalesce(max(sequence_no), 0) + 1 into next_sequence
    from public.recurring_occurrences where schedule_id = plan.id;
  if next_sequence = 1 and plan.start_date > horizon then
    end_sequence := 1;
  else
    end_sequence := (
      (extract(year from horizon)::integer - extract(year from plan.start_date)::integer) * 12
      + (extract(month from horizon)::integer - extract(month from plan.start_date)::integer)
      + 1
    );
    if next_sequence = 1 and end_sequence < 1 then
      end_sequence := 1;
    end if;
  end if;
  if end_sequence < next_sequence then
    return;
  end if;
  insert into public.recurring_occurrences (user_id, schedule_id, sequence_no, due_date, amount, note)
  select
    plan.user_id,
    plan.id,
    seq,
    (plan.start_date + make_interval(months => seq - 1))::date,
    plan.amount,
    plan.note
  from generate_series(next_sequence, end_sequence) as seq
  where seq = 1 or (plan.start_date + make_interval(months => seq - 1))::date <= horizon
  on conflict (schedule_id, sequence_no) do nothing;
end;
$$;

revoke all on function private.fill_recurring_schedule(public.recurring_schedules) from public, anon, authenticated;

create function public.sync_recurring_occurrences_checked()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  plan public.recurring_schedules;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  for plan in
    select * from public.recurring_schedules where user_id = actor order by id for update
  loop
    perform private.fill_recurring_schedule(plan);
  end loop;
end;
$$;

revoke all on function public.sync_recurring_occurrences_checked() from public, anon, authenticated;
grant execute on function public.sync_recurring_occurrences_checked() to authenticated;

create function public.create_recurring_schedule_checked(
  p_id uuid, p_name text, p_amount numeric, p_category_id uuid, p_start_date date,
  p_card_id uuid default null, p_wallet_id uuid default null, p_note text default null,
  p_reminder_days integer default 3
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  saved public.recurring_schedules;
  clean_name text := regexp_replace(p_name, '^\s+|\s+$', '', 'g');
  clean_note text := nullif(btrim(p_note), '');
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  select * into saved from public.recurring_schedules where id = p_id for update;
  if found then
    if saved.user_id = actor and
      (saved.name, saved.amount, saved.category_id, saved.start_date, saved.card_id, saved.wallet_id, saved.note, saved.reminder_days)
      is not distinct from (clean_name, p_amount, p_category_id, p_start_date, p_card_id, p_wallet_id, clean_note, p_reminder_days)
    then
      perform private.fill_recurring_schedule(saved);
      return p_id;
    end if;
    raise exception using errcode = '23505', message = 'This schedule has changed. Refresh and check it before saving again.';
  end if;

  perform 1 from public.categories
    where id = p_category_id and type = 'expense' and (user_id is null or user_id = actor)
    for share;
  if not found then
    raise exception using errcode = 'P0002', message = 'Choose an available expense category.';
  end if;

  if p_card_id is not null then
    perform 1 from public.bank_cards
      where id = p_card_id and user_id = actor and is_active and status = 'active' and not is_hidden
      for share;
    if not found then
      raise exception using errcode = 'P0002', message = 'Choose an available personal card.';
    end if;
  end if;
  if p_wallet_id is not null then
    perform 1 from public.e_wallets
      where id = p_wallet_id and user_id = actor and is_active and status = 'active'
        and not is_hidden and wallet_type <> 'lent'
      for share;
    if not found then
      raise exception using errcode = 'P0002', message = 'Choose an available personal wallet.';
    end if;
  end if;

  insert into public.recurring_schedules (id, user_id, name, amount, category_id, start_date, card_id, wallet_id, note, reminder_days)
  values (p_id, actor, clean_name, p_amount, p_category_id, p_start_date, p_card_id, p_wallet_id, clean_note, p_reminder_days)
  on conflict (id) do nothing returning * into saved;

  if not found then
    select * into saved from public.recurring_schedules where id = p_id and user_id = actor for update;
    if not found or
      (saved.name, saved.amount, saved.category_id, saved.start_date, saved.card_id, saved.wallet_id, saved.note, saved.reminder_days)
      is distinct from (clean_name, p_amount, p_category_id, p_start_date, p_card_id, p_wallet_id, clean_note, p_reminder_days)
    then
      raise exception using errcode = '23505', message = 'This schedule has changed. Refresh and check it before saving again.';
    end if;
  end if;
  perform private.fill_recurring_schedule(saved);
  return p_id;
end;
$$;

revoke all on function public.create_recurring_schedule_checked(uuid,text,numeric,uuid,date,uuid,uuid,text,integer)
  from public, anon, authenticated;
grant execute on function public.create_recurring_schedule_checked(uuid,text,numeric,uuid,date,uuid,uuid,text,integer)
  to authenticated;

create or replace function public.delete_user_data_checked()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  delete from public.recurring_schedules
  where user_id = v_user_id;

  delete from public.debts
  where user_id = v_user_id;

  delete from public.transactions
  where user_id = v_user_id;

  delete from public.budgets
  where user_id = v_user_id;

  delete from public.goals
  where user_id = v_user_id;

  delete from public.monthly_reports
  where user_id = v_user_id;

  delete from public.account_memberships
  where user_id = v_user_id
    or invited_by = v_user_id
    or (
      resource_type = 'bank_card'
      and resource_id in (
        select id from public.bank_cards where user_id = v_user_id
      )
    )
    or (
      resource_type = 'e_wallet'
      and resource_id in (
        select id from public.e_wallets where user_id = v_user_id
      )
    );

  delete from public.joint_account_invites
  where owner_id = v_user_id;

  delete from public.bank_cards
  where user_id = v_user_id;

  delete from public.e_wallets
  where user_id = v_user_id;

  delete from public.categories
  where user_id = v_user_id
    and is_default = false;
end;
$$;

reset lock_timeout;
