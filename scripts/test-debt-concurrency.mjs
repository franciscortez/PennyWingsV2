import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const project = process.argv[2] ?? 'PennyWingsV2'
assert.match(project, /^[a-zA-Z0-9_-]+$/)
const user = randomUUID()
const card = randomUUID()
const session = () => {
  const child = spawn('docker', ['exec', '-i', `supabase_db_${project}`, 'psql', '-XqAt', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'])
  let output = ''
  let error = ''
  child.stdout.on('data', chunk => { output += chunk })
  child.stderr.on('data', chunk => { error += chunk })
  const result = once(child, 'close').then(([code]) => ({ code, output: output.trim(), error }))
  return { input: child.stdin, result }
}

const query = async sql => {
  const connection = session()
  connection.input.end(sql)
  const { code, output, error } = await connection.result
  assert.equal(code, 0, error)
  return output
}

const acting = `set role authenticated; set request.jwt.claim.sub = '${user}';`
const debt = await query(`
  begin;
  insert into auth.users (id, email, role, aud) values ('${user}', '${user}@example.test', 'authenticated', 'authenticated');
  insert into public.bank_cards (id, user_id, card_name, card_type, balance)
    values ('${card}', '${user}', 'Payroll', 'debit', 5000);
  ${acting}
  select public.create_debt_checked('Concurrency', 'bnpl', 2000) ->> 'id';
  commit;
`)

try {
  const pay = `select public.pay_debt_checked('${debt}', 1500, 'card', '${card}');`
  const holder = session()
  holder.input.write(`begin; set local idle_in_transaction_session_timeout = '15s'; ${acting} ${pay}\n`)
  const challenger = session()
  const tag = `debt-race-${user}`
  try {
    await query(`
      do $$
      begin
        for i in 1..100 loop
          perform pg_stat_clear_snapshot();
          if exists (select 1 from pg_stat_activity where state = 'idle in transaction' and query like '%${debt}%' and pid <> pg_backend_pid()) then return; end if;
          perform pg_sleep(0.05);
        end loop;
        raise exception 'First payment did not acquire its locks';
      end $$;
    `)
    challenger.input.end(`set application_name = '${tag}'; set statement_timeout = '12s'; ${acting} ${pay}`)
    await query(`
      do $$
      begin
        for i in 1..100 loop
          perform pg_stat_clear_snapshot();
          if exists (select 1 from pg_stat_activity where application_name = '${tag}' and cardinality(pg_blocking_pids(pid)) > 0) then return; end if;
          perform pg_sleep(0.05);
        end loop;
        raise exception 'The two payments did not contend for a lock';
      end $$;
    `)
    holder.input.end('commit;')
    const [first, second] = await Promise.all([holder.result, challenger.result])
    assert.equal(first.code, 0, first.error)
    assert.notEqual(second.code, 0)
    assert.match(second.error, /Payment amount exceeds remaining debt balance/)
  } finally {
    if (!holder.input.writableEnded) holder.input.end('rollback;')
    if (!challenger.input.writableEnded) challenger.input.end()
    await Promise.all([holder.result, challenger.result])
  }
  assert.equal(await query(`
    select balance, outstanding_amount,
      (select count(*) from public.debt_payments where debt_id = '${debt}'),
      (select amount from public.transactions where user_id = '${user}' and type = 'expense')
    from public.bank_cards, public.debts where bank_cards.id = '${card}' and debts.id = '${debt}';
  `), '3500|500|1|1500')
  console.log('Concurrent debt payments serialized. One debit, one expense and 500 outstanding.')
} finally {
  await query(`${acting} select public.delete_user_data_checked(); reset role; delete from auth.users where id = '${user}';`)
}
