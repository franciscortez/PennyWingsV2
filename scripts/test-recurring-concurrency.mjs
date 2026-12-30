import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { compete, query, removeFixture, user } from './isolated-ledger.mjs'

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
} finally {
  await removeFixture()
}
