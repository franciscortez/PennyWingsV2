alter table public.debts
  add column removed_at timestamptz,
  add constraint debts_removed_only_when_settled_and_archived
    check (removed_at is null or (status = 'archived' and outstanding_amount = 0));

revoke insert, update on public.debts from public, anon, authenticated;

create function public.remove_debt_checked(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  update public.debts
  set removed_at = coalesce(removed_at, statement_timestamp()),
      updated_at = case when removed_at is null then statement_timestamp() else updated_at end
  where id = p_id
    and user_id = current_user_id
    and status = 'archived'
    and outstanding_amount = 0;

  if not found then
    raise exception using errcode = '22023', message = 'Only your fully settled archived debts can be deleted.';
  end if;
end;
$$;

revoke all on function public.remove_debt_checked(uuid) from public, anon, authenticated;
grant execute on function public.remove_debt_checked(uuid) to authenticated;

create or replace function public.unarchive_debt_checked(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  update public.debts
  set status = case when outstanding_amount = 0 then 'paid' else 'outstanding' end,
      updated_at = statement_timestamp()
  where id = p_id and user_id = current_user_id and removed_at is null;

  if not found then
    raise exception using errcode = 'P0002', message = 'Debt is unavailable to restore.';
  end if;
end;
$$;

create or replace function public.reverse_debt_payment_checked(
  p_payment_id uuid,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  target_payment public.debt_payments%rowtype;
  target_debt public.debts%rowtype;
begin
  if current_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication is required.';
  end if;

  select * into target_payment
  from public.debt_payments
  where id = p_payment_id and user_id = current_user_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Payment not found or unauthorized.';
  end if;

  if target_payment.status = 'reversed' then
    raise exception using errcode = '22023', message = 'Payment has already been reversed.';
  end if;

  select * into target_debt
  from public.debts
  where id = target_payment.debt_id and user_id = current_user_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Associated debt not found.';
  end if;

  if target_payment.card_id is not null then
    update public.bank_cards
    set balance = balance + target_payment.amount
    where id = target_payment.card_id and user_id = current_user_id;
  elsif target_payment.wallet_id is not null then
    update public.e_wallets
    set balance = balance + target_payment.amount
    where id = target_payment.wallet_id and user_id = current_user_id;
  else
    raise exception using errcode = 'P0002', message = 'Repayment source account is unavailable.';
  end if;

  if not found then
    raise exception using errcode = 'P0002', message = 'Repayment source account is unavailable.';
  end if;

  update public.debts
  set outstanding_amount = outstanding_amount + target_payment.amount,
      status = case when status = 'archived' and removed_at is null then 'archived' else 'outstanding' end,
      removed_at = null,
      paid_at = null,
      updated_at = statement_timestamp()
  where id = target_debt.id;

  update public.debt_payments
  set status = 'reversed',
      reversed_at = statement_timestamp(),
      reversal_reason = nullif(trim(coalesce(p_reason, '')), '')
  where id = p_payment_id;
end;
$$;
