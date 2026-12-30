set local lock_timeout = '5s';

alter table public.debts
  add constraint debts_outstanding_nonnegative
  check (outstanding_amount >= 0) not valid,
  add constraint debts_outstanding_within_charges
  check (outstanding_amount <= original_amount and original_amount < 'Infinity'::numeric) not valid;

alter table public.debts
  validate constraint debts_outstanding_nonnegative,
  validate constraint debts_outstanding_within_charges;
