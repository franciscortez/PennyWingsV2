alter table public.transactions
  drop constraint if exists transactions_to_card_id_fkey,
  add constraint transactions_to_card_id_fkey
    foreign key (to_card_id) references public.bank_cards(id) on delete set null;

alter table public.transactions
  drop constraint if exists transactions_to_wallet_id_fkey,
  add constraint transactions_to_wallet_id_fkey
    foreign key (to_wallet_id) references public.e_wallets(id) on delete set null;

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

revoke all on function public.delete_user_data_checked() from public, anon, authenticated;
grant execute on function public.delete_user_data_checked() to authenticated;
