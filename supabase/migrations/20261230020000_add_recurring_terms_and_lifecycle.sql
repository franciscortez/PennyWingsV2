set lock_timeout = '5s';

alter table public.recurring_schedules
  alter column category_id drop not null,
  add column debt_id uuid references public.debts(id) on delete cascade,
  add column interval_unit text not null default 'month' check (interval_unit in ('week', 'month', 'year')),
  add column interval_count integer not null default 1 check (interval_count between 1 and 99),
  add column end_date date,
  add column installment_count integer check (installment_count between 1 and 1200),
  add column anchor_date date,
  add column anchor_sequence integer not null default 1,
  add column status text not null default 'active' check (status in ('active', 'paused', 'completed', 'cancelled')),
  add column paused_on date,
  add column cancelled_at timestamptz,
  add column version integer not null default 1,
  add column updated_at timestamptz not null default now();

update public.recurring_schedules set anchor_date = start_date;

alter table public.recurring_schedules
  alter column anchor_date set not null,
  add constraint recurring_schedules_kind check ((debt_id is null) = (category_id is not null)),
  add constraint recurring_schedules_one_limit check (num_nonnulls(end_date, installment_count) <= 1),
  add constraint recurring_schedules_end_date check (end_date between start_date and date '9999-12-31'),
  add constraint recurring_schedules_paused check ((status = 'paused') = (paused_on is not null)),
  add constraint recurring_schedules_cancelled check ((status = 'cancelled') = (cancelled_at is not null));

create unique index recurring_schedules_one_live_debt_plan on public.recurring_schedules(debt_id)
  where status in ('active', 'paused');

alter table public.recurring_occurrences
  add column status text not null default 'open' check (status in ('open', 'paid', 'skipped')),
  add column paid_amount numeric not null default 0 check (paid_amount >= 0),
  add column scheduled_date date,
  add column is_overridden boolean not null default false,
  add column skipped_at timestamptz,
  add column skip_reason text check (skip_reason in ('requested', 'paused')),
  add column reopened_count integer not null default 0,
  add constraint recurring_occurrences_owner_key unique (user_id, id),
  add constraint recurring_occurrences_skipped check ((status = 'skipped') = (skipped_at is not null and skip_reason is not null));

update public.recurring_occurrences set scheduled_date = due_date;

alter table public.recurring_occurrences alter column scheduled_date set not null;

create table public.recurring_schedule_terms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  schedule_id uuid not null,
  from_sequence integer not null check (from_sequence > 0),
  anchor_date date not null,
  anchor_sequence integer not null,
  interval_unit text not null,
  interval_count integer not null,
  amount numeric not null,
  end_date date,
  installment_count integer,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (user_id, schedule_id) references public.recurring_schedules(user_id, id) on delete cascade
);

create index recurring_schedule_terms_schedule on public.recurring_schedule_terms(user_id, schedule_id, created_at);

insert into public.recurring_schedule_terms (
  user_id, schedule_id, from_sequence, anchor_date, anchor_sequence, interval_unit, interval_count, amount, created_at
)
select user_id, id, 1, anchor_date, anchor_sequence, interval_unit, interval_count, amount, created_at
from public.recurring_schedules;

alter table public.recurring_schedule_terms enable row level security;
revoke all on public.recurring_schedule_terms from public, anon, authenticated;
grant select on public.recurring_schedule_terms to authenticated;
create policy recurring_schedule_terms_read_own on public.recurring_schedule_terms
  for select to authenticated using (user_id = (select auth.uid()));

create function private.financial_today()
returns date
language sql stable set search_path = ''
as $$
  select (statement_timestamp() at time zone 'Asia/Manila')::date;
$$;

create function private.recurring_date(plan public.recurring_schedules, sequence integer)
returns date
language sql immutable set search_path = ''
as $$
  select case plan.interval_unit
    when 'week' then plan.anchor_date + (sequence - plan.anchor_sequence) * plan.interval_count * 7
    when 'month' then (plan.anchor_date + make_interval(months => (sequence - plan.anchor_sequence) * plan.interval_count))::date
    else (plan.anchor_date + make_interval(years => (sequence - plan.anchor_sequence) * plan.interval_count))::date
  end;
$$;

create function private.recurring_within_limits(plan public.recurring_schedules, sequence integer)
returns boolean
language sql immutable set search_path = ''
as $$
  select sequence <= coalesce(plan.installment_count, sequence)
    and private.recurring_date(plan, sequence) <= coalesce(plan.end_date, date '9999-12-31');
$$;

create function private.recurring_periods_until(plan public.recurring_schedules, target date)
returns integer
language sql immutable set search_path = ''
as $$
  select case plan.interval_unit
    when 'week' then floor((target - plan.anchor_date)::numeric / (7 * plan.interval_count))::integer
    when 'month' then floor((
      (extract(year from target)::integer - extract(year from plan.anchor_date)::integer) * 12
      + extract(month from target)::integer - extract(month from plan.anchor_date)::integer
    )::numeric / plan.interval_count)::integer
    else floor((extract(year from target)::integer - extract(year from plan.anchor_date)::integer)::numeric
      / plan.interval_count)::integer
  end;
$$;

create or replace function private.fill_recurring_schedule(plan public.recurring_schedules)
returns void
language plpgsql set search_path = ''
as $$
declare
  today date := private.financial_today();
  horizon date := private.financial_today() + 45;
  next_sequence integer;
begin
  if plan.status <> 'active' then
    return;
  end if;

  select coalesce(max(sequence_no), 0) + 1 into next_sequence
  from public.recurring_occurrences where schedule_id = plan.id;

  insert into public.recurring_occurrences (user_id, schedule_id, sequence_no, due_date, scheduled_date, amount, note)
  select plan.user_id, plan.id, seq, due.on_date, due.on_date, plan.amount, plan.note
  from generate_series(
    next_sequence,
    least(
      plan.anchor_sequence + private.recurring_periods_until(plan, horizon),
      coalesce(plan.installment_count, 2147483647)
    )
  ) as seq
  cross join lateral (select private.recurring_date(plan, seq) as on_date) as due
  where due.on_date <= horizon and private.recurring_within_limits(plan, seq)
  on conflict (schedule_id, sequence_no) do nothing;

  if not exists (
    select 1 from public.recurring_occurrences
    where schedule_id = plan.id and status = 'open' and due_date >= today
  ) then
    select coalesce(max(sequence_no), 0) + 1 into next_sequence
    from public.recurring_occurrences where schedule_id = plan.id;
    if private.recurring_within_limits(plan, next_sequence) then
      insert into public.recurring_occurrences (user_id, schedule_id, sequence_no, due_date, scheduled_date, amount, note)
      values (
        plan.user_id, plan.id, next_sequence,
        private.recurring_date(plan, next_sequence), private.recurring_date(plan, next_sequence),
        plan.amount, plan.note
      )
      on conflict (schedule_id, sequence_no) do nothing;
    end if;
  end if;
end;
$$;

create function private.settle_recurring_schedule(p_schedule_id uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  plan public.recurring_schedules;
  has_open boolean;
  next_sequence integer;
begin
  select * into plan from public.recurring_schedules where id = p_schedule_id for update;
  if not found or plan.status not in ('active', 'completed') then
    return;
  end if;

  select coalesce(bool_or(status = 'open'), false), coalesce(max(sequence_no), 0) + 1
  into has_open, next_sequence
  from public.recurring_occurrences where schedule_id = plan.id;

  if plan.status = 'active' and not has_open and not private.recurring_within_limits(plan, next_sequence) then
    update public.recurring_schedules
    set status = 'completed', version = version + 1, updated_at = statement_timestamp()
    where id = plan.id;
  elsif plan.status = 'completed' and has_open and not exists (
    select 1 from public.recurring_schedules
    where debt_id = plan.debt_id and id <> plan.id and status in ('active', 'paused')
  ) then
    update public.recurring_schedules
    set status = 'active', version = version + 1, updated_at = statement_timestamp()
    where id = plan.id;
  end if;
end;
$$;

create function private.refresh_recurring_schedule(p_schedule_id uuid)
returns void
language plpgsql set search_path = ''
as $$
declare
  plan public.recurring_schedules;
begin
  select * into plan from public.recurring_schedules where id = p_schedule_id for update;
  perform private.fill_recurring_schedule(plan);
  perform private.settle_recurring_schedule(p_schedule_id);
end;
$$;

create function private.lock_recurring_schedule(p_id uuid)
returns public.recurring_schedules
language plpgsql set search_path = ''
as $$
declare
  plan public.recurring_schedules;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  select * into plan from public.recurring_schedules
  where id = p_id and user_id = auth.uid() for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'This schedule is unavailable.';
  end if;
  return plan;
end;
$$;

create function private.reject_stale_recurring(plan public.recurring_schedules, p_version integer)
returns void
language plpgsql set search_path = ''
as $$
begin
  if plan.version is distinct from p_version then
    raise exception using errcode = '23505',
      message = 'This schedule has changed. Refresh and review it before saving again.';
  end if;
end;
$$;

create function private.recurring_is_actionable(plan public.recurring_schedules, item public.recurring_occurrences)
returns boolean
language sql immutable set search_path = ''
as $$
  select item.status = 'open'
    and (plan.status = 'active' or (plan.status = 'paused' and item.due_date <= plan.paused_on));
$$;

create function private.check_recurring_source(p_actor uuid, p_card_id uuid, p_wallet_id uuid)
returns void
language plpgsql set search_path = ''
as $$
begin
  if p_card_id is not null then
    perform 1 from public.bank_cards
    where id = p_card_id and user_id = p_actor and is_active and status = 'active' and not is_hidden
    for share;
    if not found then
      raise exception using errcode = 'P0002', message = 'Choose an available personal card.';
    end if;
  end if;
  if p_wallet_id is not null then
    perform 1 from public.e_wallets
    where id = p_wallet_id and user_id = p_actor and is_active and status = 'active'
      and not is_hidden and wallet_type <> 'lent'
    for share;
    if not found then
      raise exception using errcode = 'P0002', message = 'Choose an available personal wallet.';
    end if;
  end if;
end;
$$;

create function private.check_recurring_category(p_actor uuid, p_category_id uuid)
returns void
language plpgsql set search_path = ''
as $$
begin
  perform 1 from public.categories
  where id = p_category_id and type = 'expense' and (user_id is null or user_id = p_actor)
  for share;
  if not found then
    raise exception using errcode = 'P0002', message = 'Choose an available expense category.';
  end if;
end;
$$;

create or replace function public.sync_recurring_occurrences_checked()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  plan_id uuid;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  for plan_id in
    select id from public.recurring_schedules where user_id = actor and status = 'active' order by id for update
  loop
    perform private.refresh_recurring_schedule(plan_id);
  end loop;
end;
$$;

drop function public.create_recurring_schedule_checked(uuid,text,numeric,uuid,date,uuid,uuid,text,integer);

create function public.create_recurring_schedule_checked(
  p_id uuid, p_name text, p_amount numeric, p_category_id uuid, p_start_date date,
  p_card_id uuid default null, p_wallet_id uuid default null, p_note text default null,
  p_reminder_days integer default 3, p_interval_unit text default 'month', p_interval_count integer default 1,
  p_end_date date default null, p_installment_count integer default null, p_debt_id uuid default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  saved public.recurring_schedules;
  clean_name text := regexp_replace(p_name, '^\s+|\s+$', '', 'g');
  clean_note text := nullif(btrim(p_note), '');
  target_debt public.debts;
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  if p_debt_id is not null then
    select * into target_debt from public.debts where id = p_debt_id and user_id = actor for update;
  end if;

  select * into saved from public.recurring_schedules where id = p_id for update;
  if not found then
    if p_debt_id is null then
      perform private.check_recurring_category(actor, p_category_id);
    else
      if target_debt.id is null or target_debt.status <> 'outstanding' or target_debt.outstanding_amount <= 0 then
        raise exception using errcode = 'P0002', message = 'Choose one of your debts with a remaining balance.';
      end if;
      if exists (
        select 1 from public.recurring_schedules where debt_id = p_debt_id and status in ('active', 'paused')
      ) then
        raise exception using errcode = '23505', message = 'This debt already has an active or paused payment plan.';
      end if;
    end if;
    perform private.check_recurring_source(actor, p_card_id, p_wallet_id);

    insert into public.recurring_schedules (
      id, user_id, name, amount, category_id, debt_id, start_date, anchor_date, card_id, wallet_id, note, reminder_days,
      interval_unit, interval_count, end_date, installment_count
    ) values (
      p_id, actor, clean_name, p_amount, p_category_id, p_debt_id, p_start_date, p_start_date, p_card_id, p_wallet_id,
      clean_note, p_reminder_days, p_interval_unit, p_interval_count, p_end_date, p_installment_count
    )
    on conflict (id) do nothing returning * into saved;
    if found then
      insert into public.recurring_schedule_terms (
        user_id, schedule_id, from_sequence, anchor_date, anchor_sequence, interval_unit, interval_count, amount,
        end_date, installment_count
      ) values (
        actor, p_id, 1, saved.anchor_date, 1, saved.interval_unit, saved.interval_count, saved.amount,
        saved.end_date, saved.installment_count
      );
    else
      select * into saved from public.recurring_schedules where id = p_id for update;
    end if;
  end if;

  if saved.user_id is distinct from actor or
    (saved.name, saved.amount, saved.category_id, saved.debt_id, saved.start_date, saved.card_id, saved.wallet_id,
      saved.note, saved.reminder_days, saved.interval_unit, saved.interval_count, saved.end_date, saved.installment_count)
    is distinct from (clean_name, p_amount, p_category_id, p_debt_id, p_start_date, p_card_id, p_wallet_id,
      clean_note, p_reminder_days, p_interval_unit, p_interval_count, p_end_date, p_installment_count)
  then
    raise exception using errcode = '23505', message = 'This schedule has changed. Refresh and check it before saving again.';
  end if;
  perform private.refresh_recurring_schedule(p_id);
  return p_id;
end;
$$;

create function public.update_recurring_occurrence_checked(
  p_id uuid, p_version integer, p_due_date date, p_amount numeric, p_note text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  plan public.recurring_schedules;
  item public.recurring_occurrences;
  clean_note text := nullif(btrim(p_note), '');
begin
  plan := private.lock_recurring_schedule(
    (select schedule_id from public.recurring_occurrences where id = p_id and user_id = auth.uid())
  );
  select * into item from public.recurring_occurrences where id = p_id for update;
  if (item.due_date, item.amount, item.note) is not distinct from (p_due_date, p_amount, clean_note) then
    return;
  end if;
  perform private.reject_stale_recurring(plan, p_version);
  if not private.recurring_is_actionable(plan, item) then
    raise exception using errcode = '22023', message = 'Only an open payment can be changed.';
  end if;
  if p_due_date is null or p_due_date not between date '1900-01-01' and date '9999-12-31' then
    raise exception using errcode = '22023', message = 'Enter a valid due date.';
  end if;
  if p_amount <= item.paid_amount then
    raise exception using errcode = '22023', message = 'The new amount must be more than what is already paid.';
  end if;

  update public.recurring_occurrences
  set due_date = p_due_date, amount = p_amount, note = clean_note, is_overridden = true
  where id = p_id;
  update public.recurring_schedules
  set version = version + 1, updated_at = statement_timestamp()
  where id = plan.id;
  perform private.refresh_recurring_schedule(plan.id);
end;
$$;

create function public.update_recurring_schedule_checked(
  p_id uuid, p_version integer, p_from_sequence integer, p_due_date date, p_name text, p_amount numeric,
  p_category_id uuid, p_card_id uuid, p_wallet_id uuid, p_note text, p_reminder_days integer,
  p_interval_unit text, p_interval_count integer, p_end_date date, p_installment_count integer
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  plan public.recurring_schedules;
  item public.recurring_occurrences;
  clean_name text := regexp_replace(p_name, '^\s+|\s+$', '', 'g');
  clean_note text := nullif(btrim(p_note), '');
  previous_due date;
  last_protected integer;
begin
  perform private.check_recurring_source(actor, p_card_id, p_wallet_id);
  plan := private.lock_recurring_schedule(p_id);
  select * into item from public.recurring_occurrences
  where schedule_id = p_id and sequence_no = p_from_sequence for update;

  if item.id is not null and plan.version = p_version + 1
    and (plan.name, plan.amount, plan.category_id, plan.card_id, plan.wallet_id, plan.note, plan.reminder_days,
      plan.interval_unit, plan.interval_count, plan.end_date, plan.installment_count, item.due_date, item.amount)
    is not distinct from (clean_name, p_amount, p_category_id, p_card_id, p_wallet_id, clean_note, p_reminder_days,
      p_interval_unit, p_interval_count, p_end_date, p_installment_count, p_due_date, p_amount)
  then
    return;
  end if;
  perform private.reject_stale_recurring(plan, p_version);
  if plan.status <> 'active' or item.id is null or item.status <> 'open' or item.paid_amount > 0 then
    raise exception using errcode = '22023', message = 'Choose an open payment that has no payments recorded.';
  end if;
  if plan.debt_id is null then
    perform private.check_recurring_category(actor, p_category_id);
  end if;
  if p_due_date is null or p_due_date not between date '1900-01-01' and date '9999-10-31' then
    raise exception using errcode = '22023', message = 'Enter a valid due date.';
  end if;
  select max(due_date) into previous_due from public.recurring_occurrences
  where schedule_id = p_id and sequence_no < p_from_sequence and not is_overridden;
  if p_due_date <= previous_due then
    raise exception using errcode = '22023', message = 'Choose a due date after the previous payment.';
  end if;
  select max(sequence_no) into last_protected from public.recurring_occurrences
  where schedule_id = p_id and sequence_no > p_from_sequence and (status <> 'open' or is_overridden or paid_amount > 0);
  if p_installment_count < greatest(p_from_sequence, last_protected) or p_end_date < p_due_date then
    raise exception using errcode = '22023', message = 'The schedule must end after its paid, skipped and changed payments.';
  end if;

  if (p_due_date, p_interval_unit, p_interval_count)
    is distinct from (private.recurring_date(plan, p_from_sequence), plan.interval_unit, plan.interval_count)
  then
    plan.anchor_date := p_due_date;
    plan.anchor_sequence := p_from_sequence;
  end if;

  update public.recurring_schedules
  set name = clean_name, amount = p_amount, category_id = p_category_id, card_id = p_card_id, wallet_id = p_wallet_id,
      note = clean_note, reminder_days = p_reminder_days, interval_unit = p_interval_unit,
      interval_count = p_interval_count, end_date = p_end_date, installment_count = p_installment_count,
      anchor_date = plan.anchor_date, anchor_sequence = plan.anchor_sequence,
      version = version + 1, updated_at = statement_timestamp()
  where id = p_id returning * into plan;

  insert into public.recurring_schedule_terms (
    user_id, schedule_id, from_sequence, anchor_date, anchor_sequence, interval_unit, interval_count, amount,
    end_date, installment_count
  ) values (
    actor, p_id, p_from_sequence, plan.anchor_date, plan.anchor_sequence, plan.interval_unit, plan.interval_count,
    plan.amount, plan.end_date, plan.installment_count
  );

  delete from public.recurring_occurrences
  where schedule_id = p_id and sequence_no > greatest(p_from_sequence, last_protected)
    and (private.recurring_date(plan, sequence_no) > private.financial_today() + 45
      or not private.recurring_within_limits(plan, sequence_no));
  update public.recurring_occurrences
  set due_date = private.recurring_date(plan, sequence_no), scheduled_date = private.recurring_date(plan, sequence_no),
      amount = plan.amount, note = plan.note, is_overridden = false
  where schedule_id = p_id and sequence_no >= p_from_sequence and status = 'open' and paid_amount = 0
    and (not is_overridden or sequence_no = p_from_sequence);
  perform private.refresh_recurring_schedule(p_id);
end;
$$;

create function public.skip_recurring_occurrence_checked(p_id uuid, p_version integer)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  plan public.recurring_schedules;
  item public.recurring_occurrences;
begin
  plan := private.lock_recurring_schedule(
    (select schedule_id from public.recurring_occurrences where id = p_id and user_id = auth.uid())
  );
  select * into item from public.recurring_occurrences where id = p_id for update;
  if item.status = 'skipped' then
    return;
  end if;
  perform private.reject_stale_recurring(plan, p_version);
  if not private.recurring_is_actionable(plan, item) then
    raise exception using errcode = '22023', message = 'Only an open payment can be skipped.';
  end if;
  update public.recurring_occurrences
  set status = 'skipped', skipped_at = statement_timestamp(), skip_reason = 'requested'
  where id = p_id;
  update public.recurring_schedules
  set version = version + 1, updated_at = statement_timestamp()
  where id = plan.id;
  perform private.refresh_recurring_schedule(plan.id);
end;
$$;

create function public.pause_recurring_schedule_checked(p_id uuid, p_version integer)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  plan public.recurring_schedules := private.lock_recurring_schedule(p_id);
  today date := private.financial_today();
begin
  if plan.status = 'paused' then
    return;
  end if;
  perform private.reject_stale_recurring(plan, p_version);
  if plan.status <> 'active' then
    raise exception using errcode = '22023', message = 'Only an active schedule can be paused.';
  end if;
  delete from public.recurring_occurrences
  where schedule_id = p_id and due_date > today and status = 'open' and not is_overridden and paid_amount = 0
    and reopened_count = 0 and sequence_no > coalesce((
      select max(sequence_no) from public.recurring_occurrences
      where schedule_id = p_id
        and (due_date <= today or status <> 'open' or is_overridden or paid_amount > 0 or reopened_count > 0)
    ), 0);
  update public.recurring_schedules
  set status = 'paused', paused_on = today, version = version + 1, updated_at = statement_timestamp()
  where id = p_id;
end;
$$;

create function public.resume_recurring_schedule_checked(p_id uuid, p_version integer, p_restart_date date default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  plan public.recurring_schedules := private.lock_recurring_schedule(p_id);
  today date := private.financial_today();
  next_sequence integer;
  periods integer;
begin
  if plan.status = 'active' and plan.version = p_version + 1 then
    return;
  end if;
  perform private.reject_stale_recurring(plan, p_version);
  if plan.status <> 'paused' then
    raise exception using errcode = '22023', message = 'Only a paused schedule can be resumed.';
  end if;
  if p_restart_date < today or p_restart_date > date '9999-10-31' then
    raise exception using errcode = '22023', message = 'Choose today or a later restart date.';
  end if;

  update public.recurring_occurrences
  set status = 'skipped', skipped_at = statement_timestamp(), skip_reason = 'paused'
  where schedule_id = p_id and status = 'open' and due_date > plan.paused_on
    and due_date < coalesce(p_restart_date, today);

  select coalesce(max(sequence_no), 0) + 1 into next_sequence
  from public.recurring_occurrences where schedule_id = p_id;
  if p_restart_date is not null then
    plan.anchor_date := p_restart_date;
    plan.anchor_sequence := next_sequence;
  else
    periods := greatest(next_sequence - plan.anchor_sequence, private.recurring_periods_until(plan, today));
    plan.anchor_sequence := next_sequence - periods;
    if private.recurring_date(plan, next_sequence) < today then
      plan.anchor_sequence := plan.anchor_sequence - 1;
    end if;
  end if;

  update public.recurring_schedules
  set status = 'active', paused_on = null, anchor_date = plan.anchor_date, anchor_sequence = plan.anchor_sequence,
      version = version + 1, updated_at = statement_timestamp()
  where id = p_id returning * into plan;
  insert into public.recurring_schedule_terms (
    user_id, schedule_id, from_sequence, anchor_date, anchor_sequence, interval_unit, interval_count, amount,
    end_date, installment_count
  ) values (
    plan.user_id, p_id, next_sequence, plan.anchor_date, plan.anchor_sequence, plan.interval_unit, plan.interval_count,
    plan.amount, plan.end_date, plan.installment_count
  );
  perform private.refresh_recurring_schedule(p_id);
end;
$$;

create function public.cancel_recurring_schedule_checked(p_id uuid, p_version integer)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  plan public.recurring_schedules := private.lock_recurring_schedule(p_id);
begin
  if plan.status = 'cancelled' then
    return;
  end if;
  perform private.reject_stale_recurring(plan, p_version);
  if plan.status not in ('active', 'paused') then
    raise exception using errcode = '22023', message = 'This schedule is already complete.';
  end if;
  update public.recurring_schedules
  set status = 'cancelled', paused_on = null, cancelled_at = statement_timestamp(),
      version = version + 1, updated_at = statement_timestamp()
  where id = p_id;
end;
$$;

revoke all on function
  private.financial_today(),
  private.recurring_date(public.recurring_schedules, integer),
  private.recurring_within_limits(public.recurring_schedules, integer),
  private.recurring_periods_until(public.recurring_schedules, date),
  private.settle_recurring_schedule(uuid),
  private.refresh_recurring_schedule(uuid),
  private.lock_recurring_schedule(uuid),
  private.reject_stale_recurring(public.recurring_schedules, integer),
  private.recurring_is_actionable(public.recurring_schedules, public.recurring_occurrences),
  private.check_recurring_source(uuid, uuid, uuid),
  private.check_recurring_category(uuid, uuid),
  public.create_recurring_schedule_checked(uuid,text,numeric,uuid,date,uuid,uuid,text,integer,text,integer,date,integer,uuid),
  public.update_recurring_occurrence_checked(uuid,integer,date,numeric,text),
  public.update_recurring_schedule_checked(uuid,integer,integer,date,text,numeric,uuid,uuid,uuid,text,integer,text,integer,date,integer),
  public.skip_recurring_occurrence_checked(uuid,integer),
  public.pause_recurring_schedule_checked(uuid,integer),
  public.resume_recurring_schedule_checked(uuid,integer,date),
  public.cancel_recurring_schedule_checked(uuid,integer)
  from public, anon, authenticated;

grant execute on function
  public.create_recurring_schedule_checked(uuid,text,numeric,uuid,date,uuid,uuid,text,integer,text,integer,date,integer,uuid),
  public.update_recurring_occurrence_checked(uuid,integer,date,numeric,text),
  public.update_recurring_schedule_checked(uuid,integer,integer,date,text,numeric,uuid,uuid,uuid,text,integer,text,integer,date,integer),
  public.skip_recurring_occurrence_checked(uuid,integer),
  public.pause_recurring_schedule_checked(uuid,integer),
  public.resume_recurring_schedule_checked(uuid,integer,date),
  public.cancel_recurring_schedule_checked(uuid,integer)
  to authenticated;

reset lock_timeout;
