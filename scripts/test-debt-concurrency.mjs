import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { acting, compete, query, removeFixture, user } from './isolated-ledger.mjs'

const card = randomUUID()
try {
  const debt = await query(`
    begin;
    insert into auth.users (id, email, role, aud) values ('${user}', '${user}@example.test', 'authenticated', 'authenticated');
    insert into public.bank_cards (id, user_id, card_name, card_type, balance)
      values ('${card}', '${user}', 'Payroll', 'debit', 5000);
    ${acting}
    select public.create_debt_checked('Concurrency', 'bnpl', 2000) ->> 'id';
    commit;
  `)
  const pay = `select public.pay_debt_checked('${debt}', 1500, 'card', '${card}');`
  const { second } = await compete(pay)
  assert.notEqual(second.code, 0)
  assert.match(second.error, /Payment amount exceeds remaining debt balance/)
  assert.equal(await query(`
    select trim_scale(balance), trim_scale(outstanding_amount),
      (select count(*) from public.debt_payments where debt_id = '${debt}'),
      (select trim_scale(amount) from public.transactions where user_id = '${user}' and type = 'expense')
    from public.bank_cards, public.debts where bank_cards.id = '${card}' and debts.id = '${debt}';
  `), '3500|500|1|1500')
  console.log('Concurrent debt payments serialized. One debit, one expense and 500 outstanding.')
} finally {
  await removeFixture()
}
