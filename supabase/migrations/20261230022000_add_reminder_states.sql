set lock_timeout = '5s';

create table public.reminder_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  occurrence_id uuid references public.recurring_occurrences(id) on delete cascade,
  debt_id uuid references public.debts(id) on delete cascade,
  revision text not null check (length(revision) between 1 and 120),
  read_at timestamptz,
  dismissed_at timestamptz,
  snoozed_until date,
  updated_at timestamptz not null default now(),
  check (num_nonnulls(occurrence_id, debt_id) = 1),
  unique (occurrence_id, revision),
  unique (debt_id, revision)
);

create index reminder_states_owner on public.reminder_states(user_id, id);

alter table public.reminder_states enable row level security;
revoke all on public.reminder_states from public, anon, authenticated;
grant select on public.reminder_states to authenticated;
create policy reminder_states_read_own on public.reminder_states
  for select to authenticated using (user_id = (select auth.uid()));

create function public.set_reminder_states_checked(p_items jsonb, p_action text, p_until date default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  today date := private.financial_today();
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;
  if p_action is null or p_action not in ('read', 'unread', 'dismiss', 'restore', 'snooze') then
    raise exception using errcode = '22023', message = 'Choose a valid reminder action.';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 500 then
    raise exception using errcode = '22023', message = 'Choose between 1 and 500 reminders.';
  end if;
  if (p_action = 'snooze') is distinct from (p_until is not null)
    or p_until <= today or p_until > today + 3 then
    raise exception using errcode = '22023', message = 'Choose a snooze date within the next three days.';
  end if;

  insert into public.reminder_states as state (
    user_id, occurrence_id, debt_id, revision, read_at, dismissed_at, snoozed_until
  )
  select distinct actor, occurrence.id, debt.id, item.revision,
    case when p_action in ('read', 'dismiss') then statement_timestamp() end,
    case when p_action = 'dismiss' then statement_timestamp() end,
    p_until
  from jsonb_to_recordset(p_items) as item(kind text, id uuid, revision text)
  left join public.recurring_occurrences occurrence
    on item.kind = 'occurrence' and occurrence.id = item.id and occurrence.user_id = actor
  left join public.debts debt
    on item.kind = 'debt' and debt.id = item.id and debt.user_id = actor
  where num_nonnulls(occurrence.id, debt.id) = 1
  order by occurrence.id, debt.id, item.revision
  on conflict do nothing;

  update public.reminder_states as state
  set read_at = case p_action
        when 'unread' then null
        when 'snooze' then null
        when 'restore' then state.read_at
        else coalesce(state.read_at, statement_timestamp()) end,
      dismissed_at = case p_action
        when 'dismiss' then coalesce(state.dismissed_at, statement_timestamp())
        when 'restore' then null
        when 'snooze' then null
        else state.dismissed_at end,
      snoozed_until = case p_action
        when 'snooze' then p_until
        when 'restore' then null
        else state.snoozed_until end,
      updated_at = statement_timestamp()
  from (
    select locked.id from public.reminder_states locked
    join jsonb_to_recordset(p_items) as item(kind text, id uuid, revision text)
      on item.revision = locked.revision
      and item.id = case item.kind when 'occurrence' then locked.occurrence_id when 'debt' then locked.debt_id end
    where locked.user_id = actor
    order by locked.id
    for update of locked
  ) as target
  where state.id = target.id;
end;
$$;

revoke all on function public.set_reminder_states_checked(jsonb, text, date) from public, anon, authenticated;
grant execute on function public.set_reminder_states_checked(jsonb, text, date) to authenticated;

reset lock_timeout;
