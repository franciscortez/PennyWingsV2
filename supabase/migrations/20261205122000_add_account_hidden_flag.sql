alter table public.bank_cards
  add column if not exists is_hidden boolean not null default false;

alter table public.e_wallets
  add column if not exists is_hidden boolean not null default false;
