import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { acting, compete, query, removeFixture, user } from './isolated-ledger.mjs'

const plan = randomUUID()
const category = randomUUID()
try {
  await query(`
    begin;
    insert into auth.users (id, email, role, aud) values ('${user}', '${user}@example.test', 'authenticated', 'authenticated');
    insert into public.categories (id, user_id, name, type) values ('${category}', '${user}', 'Household', 'expense');
    commit;
  `)
  const create = `select public.create_recurring_schedule_checked('${plan}', 'Netflix', 549, '${category}', '2024-01-31');`
  const created = await compete(create)
  assert.equal(created.second.code, 0, created.second.error)
  assert.equal(created.first.output, plan)
  assert.equal(created.second.output, plan)

  const count = await query(`select count(*) from public.recurring_occurrences where schedule_id = '${plan}';`)
  assert.ok(Number(count) > 12)
  await query(`delete from public.recurring_occurrences where schedule_id = '${plan}' and sequence_no > 1;`)
  const sync = await compete('select public.sync_recurring_occurrences_checked();')
  assert.equal(sync.second.code, 0, sync.second.error)
  assert.equal(await query(`
    select count(*), count(distinct sequence_no), max(sequence_no),
      (select count(*) from public.transactions where user_id = '${user}'),
      (select count(*) from public.debts where user_id = '${user}')
    from public.recurring_occurrences where schedule_id = '${plan}';
  `), `${count}|${count}|${count}|0|0`)
  console.log(`Concurrent creation and catch-up produced ${count} consecutive dates, one plan, no expenses and no debt.`)

  const card = randomUUID()
  const debt = randomUUID()
  const installments = randomUUID()
  await query(`
    insert into public.bank_cards (id, user_id, card_name, card_type, balance) values ('${card}', '${user}', 'Daily', 'debit', 10000);
    insert into public.debts (id, user_id, provider_name, debt_type, original_amount, outstanding_amount)
      values ('${debt}', '${user}', 'Loan', 'personal_loan', 5000, 5000);
    ${acting}
    select public.create_recurring_schedule_checked('${installments}', 'Loan', 2500, null, '2026-01-31', p_installment_count => 2, p_debt_id => '${debt}');
  `)
  const occurrence = (schedule, sequence) => query(`select id from public.recurring_occurrences where schedule_id = '${schedule}' and sequence_no = ${sequence};`)
  const totals = () => query(`select (select trim_scale(balance) from public.bank_cards where id = '${card}'),
    (select count(*) from public.transactions where user_id = '${user}'), (select trim_scale(outstanding_amount) from public.debts where id = '${debt}');`)
  const pay = (request, item) => `select public.record_recurring_expense_checked('${request}', '${item}', 549, '2026-01-31', '${category}', '${card}');`
  const repay = (request, item, amount) => `select public.record_recurring_repayment_checked('${request}', '${item}', ${amount}, '2026-01-31', '${card}');`

  const first = await occurrence(plan, 1)
  const request = randomUUID()
  const retried = await compete(pay(request, first))
  assert.equal(retried.second.code, 0, retried.second.error)
  assert.equal(retried.second.output, retried.first.output)
  assert.equal(await totals(), '9451|1|5000')

  const second = await occurrence(plan, 2)
  const twoDevices = await compete(pay(randomUUID(), second), pay(randomUUID(), second))
  assert.notEqual(twoDevices.second.code, 0)
  assert.match(twoDevices.second.error, /already recorded/)
  assert.equal(await totals(), '8902|2|5000')

  const installment = await occurrence(installments, 1)
  const parts = await compete(repay(randomUUID(), installment, 1000), repay(randomUUID(), installment, 1500))
  assert.equal(parts.second.code, 0, parts.second.error)
  assert.equal(await totals(), '6402|4|2500')
  const last = await occurrence(installments, 2)
  const excessive = await compete(repay(randomUUID(), last, 2500), repay(randomUUID(), last, 1))
  assert.notEqual(excessive.second.code, 0)
  assert.equal(await totals(), '3902|5|0')

  const repayment = await query(`select debt_payment_id from public.recurring_payments where occurrence_id = '${last}' and status = 'completed';`)
  const reversal = `select public.reverse_debt_payment_checked('${repayment}');`
  const reversed = await compete(reversal, reversal)
  assert.notEqual(reversed.second.code, 0)
  const repaidAfterReversal = await compete(repay(randomUUID(), last, 2500), 'select public.sync_recurring_occurrences_checked();')
  assert.equal(repaidAfterReversal.second.code, 0, repaidAfterReversal.second.error)
  assert.equal(await totals(), '3902|5|0')

  const third = await occurrence(plan, 3)
  const fourth = await occurrence(plan, 4)
  const manual = (await query(`${acting} select public.record_transaction_checked(549, '${card}', '${category}', 'Netflix', 'card', null, null, '2026-02-01', 'expense', null);`))
  const link = item => `select public.link_recurring_payment_checked('${randomUUID()}', '${item}', '${manual}');`
  const linked = await compete(link(third), link(fourth))
  assert.notEqual(linked.second.code, 0)
  assert.match(linked.second.error, /already linked/)
  assert.equal(await totals(), '3353|6|0')

  const expense = await query(`select transaction_id from public.recurring_payments where occurrence_id = '${first}' and status = 'completed';`)
  const removed = await compete(`select public.delete_transaction('${expense}');`, pay(randomUUID(), first))
  assert.equal(removed.second.code, 0, removed.second.error)
  assert.equal(await totals(), '3353|6|0')

  const version = await query(`select version from public.recurring_schedules where id = '${plan}';`)
  const edit = (item, amount) => `select public.update_recurring_occurrence_checked('${item}', ${version}, '2024-05-31', ${amount});`
  const fifth = await occurrence(plan, 5)
  const edits = await compete(edit(fifth, 599), edit(fifth, 649))
  assert.match(edits.second.error, /has changed/)
  console.log('Competing payments, repayments, reversals, links, deletions and edits each produced one financial effect.')
} finally {
  await removeFixture()
}
