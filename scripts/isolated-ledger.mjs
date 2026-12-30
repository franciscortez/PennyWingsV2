import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const project = process.argv[2] ?? 'PennyWingsV2-debt-check'
assert.match(project, /^(?:PennyWingsV2-debt-check|pw154qa)$/, 'Use a disposable validation stack')
const database = process.argv[3] ?? 'postgres'
assert.match(database, /^(?:postgres|pw[0-9]{3}|pw154baseline)$/)
export const user = randomUUID()
export const acting = `set role authenticated; set request.jwt.claim.sub = '${user}';`

const session = () => {
  const child = spawn('docker', ['exec', '-i', `supabase_db_${project}`, 'psql', '-d', database, '-XqAt', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'])
  let output = ''
  let error = ''
  child.stdout.on('data', chunk => { output += chunk })
  child.stderr.on('data', chunk => { error += chunk })
  const result = once(child, 'close').then(([code]) => ({ code, output: output.trim(), error }))
  return { input: child.stdin, result }
}

export const query = async sql => {
  const connection = session()
  connection.input.end(sql)
  const { code, output, error } = await connection.result
  assert.equal(code, 0, error)
  return output
}

const waitForSession = (condition, failure) => query(`
  do $$
  begin
    for i in 1..100 loop
      perform pg_stat_clear_snapshot();
      if exists (select 1 from pg_stat_activity where pid <> pg_backend_pid() and ${condition}) then return; end if;
      perform pg_sleep(0.05);
    end loop;
    raise exception '${failure}';
  end $$;
`)

export async function compete(firstStatement, secondStatement = firstStatement) {
  const holder = session()
  const challenger = session()
  const tag = randomUUID()
  try {
    holder.input.write(`begin; set local application_name = 'holder-${tag}';
      set local idle_in_transaction_session_timeout = '30s'; ${acting} ${firstStatement}\n`)
    await waitForSession(`state = 'idle in transaction' and application_name = 'holder-${tag}'`, 'First action did not acquire its locks')
    challenger.input.end(`set application_name = 'challenger-${tag}'; set statement_timeout = '20s'; ${acting} ${secondStatement}`)
    await waitForSession(`application_name = 'challenger-${tag}' and cardinality(pg_blocking_pids(pid)) > 0`, 'The actions did not contend for a lock')
    holder.input.end('commit;')
    const [first, second] = await Promise.all([holder.result, challenger.result])
    assert.equal(first.code, 0, first.error)
    return { first, second }
  } finally {
    if (!holder.input.writableEnded) holder.input.end('rollback;')
    if (!challenger.input.writableEnded) challenger.input.end()
    await Promise.all([holder.result, challenger.result])
  }
}

export const removeFixture = () => query(`${acting} select public.delete_user_data_checked(); reset role; delete from auth.users where id = '${user}';`)
