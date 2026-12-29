import { createServer } from 'vite'

const port = Number(process.env.PENNYWINGS_LAB_PORT || 4812)
const origin = 'http://127.0.0.1:' + port
process.env.VITE_SUPABASE_URL = origin
process.env.VITE_SUPABASE_ANON_KEY = 'local-only'

const scenarios = ['Demo data', 'Worst case', 'Empty', 'One', 'Email', 'Dense', 'Loading', 'Failure', 'Offline', 'Entry options', 'No options']
const email = 'bartholomew.fitzgerald@northwind-industries-holdings.example.com'
const user = { id: 'demo', email, app_metadata: {}, user_metadata: {}, role: 'authenticated' }
const session = { user, access_token: 'demo', refresh_token: 'demo', token_type: 'bearer', expires_in: 3600 }

function fixtures(state) {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  const month = now.getFullYear() + '-' + pad(now.getMonth() + 1)
  const worst = state === 'Worst case'
  const empty = state === 'Empty'
  const one = state === 'One'
  const dense = state === 'Dense'
  const amounts = [1250, 0, 570, 0, 2050, 430, 100, 0, 0, 850, 1400, 0, 0, 275, 0, 425, 0, 1920, 0, 0, 740, 255, 0, 380, 0, 1200, 0, 580]
  const expenses = dense ? Array.from({ length: 1000 }, (_, i) => 10 + i % 97)
    : worst ? [999999999999.99, 430, 500] : empty ? [] : one ? [100] : amounts.slice(0, now.getDate())
  const transactions = expenses.map((amount, i) => ({
    user_id: user.id, payment_method: 'card', card_id: 'card',
    id: String(i), type: 'expense', amount, fee_amount: one ? 12.5 : 0, category_id: 'food',
    transaction_date: month + '-' + pad(1 + i % now.getDate()),
    description: one ? null : worst ? '送金 👩🏽‍💻 Đặng Thị Ngọc Hân' : 'Groceries',
    category: one ? null : { name: worst ? 'International family remittances and medical expenses' : 'Food' },
    card: { card_name: worst ? 'NorthwindIndustriesInternationalCorporatePayrollAccount' : 'BDO Debit' },
  })).filter(row => row.amount)
  if (!empty && !one && !dense) transactions.push({ ...transactions[0], id: 'pay', type: 'income', amount: worst ? 10 : 32500 })
  const created = now.toISOString()
  const category = {
    id: 'food', type: 'expense', icon: 'utensils', color: '#c94466',
    name: worst ? '家計費 👨‍👩‍👧 ' + 'HouseholdAndFamilyEssentials'.repeat(3) : 'Groceries',
  }
  const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 12)
  const dueDate = [due.getFullYear(), pad(due.getMonth() + 1), pad(due.getDate())].join('-')
  const debts = Array.from({ length: empty ? 0 : dense ? 30 : 1 }, (_, index) => ({
    id: 'debt-' + index, user_id: user.id, created_at: created, updated_at: created,
    provider_name: worst ? '聯合銀行💳' + 'x'.repeat(94) : dense ? 'Credit line ' + (index + 1) : 'Atome',
    debt_type: index % 2 ? 'credit_card' : 'bnpl',
    original_amount: worst ? 999999999999.99 : 5000,
    outstanding_amount: dense && index >= 20 ? 0 : worst ? 999999999999.98 : 2500,
    due_date: one ? null : dueDate, note: worst ? '借'.repeat(500) : one ? null : 'Phone installment',
    status: dense && index >= 25 ? 'archived' : dense && index >= 20 ? 'paid' : 'outstanding',
    paid_at: dense && index >= 20 ? created : null, removed_at: null,
  }))
  return {
    debts,
    categories: [category],
    profiles: { id: user.id, full_name: state === 'Email' ? null : worst ? '👩🏽‍💻 Aleksandra Wiśniewska-Kowalczyk 王秀英' : one ? 'J' : 'Isabel Reyes' },
    bank_cards: empty ? [] : [{ id: 'card', card_name: 'BDO Debit', balance: worst ? -999999999999.99 : one ? 0 : 25000 }],
    e_wallets: empty || one || worst ? [] : [{ id: 'wallet', wallet_name: 'GCash', balance: 3500 }],
    budgets: empty ? [] : [{
      id: 'budget', user_id: user.id, category_id: category.id, category, period: 'monthly',
      limit_amount: worst ? 1 : 20000, created_at: created,
    }],
    goals: empty ? [] : [{
      id: 'goal', user_id: user.id, created_at: created,
      name: worst ? '緊急資金 🌱 ' + 'EmergencyReserve'.repeat(9) : 'Emergency fund',
      current_amount: worst ? 25000 : 8250, target_amount: 25000, target_date: one ? null : dueDate,
      linked_card_id: null, linked_wallet_id: null, linked_card: null, linked_wallet: null,
    }],
    transactions, user, token: session,
  }
}

function controls(states, auth) {
  const params = new URLSearchParams(location.search)
  auth.expires_at = Math.floor(Date.now() / 1000) + 3600
  localStorage.setItem('sb-127-auth-token', JSON.stringify(auth))
  if (params.get('data') === 'Offline') Object.defineProperty(navigator, 'onLine', { value: false })
  if (!params.has('data')) return
  window.addEventListener('DOMContentLoaded', () => {
    const bar = document.createElement('div')
    bar.style.cssText = 'position:fixed;bottom:78px;left:8px;max-width:calc(100% - 100px);display:flex;overflow:auto;background:#ddd;padding:3px;z-index:99999'
    for (const state of states) {
      const link = document.createElement('a')
      link.textContent = state
      const query = new URLSearchParams(location.search)
      query.set('data', state)
      link.href = '?' + query
      link.style.cssText = 'white-space:nowrap;color:black;font:14px system-ui;padding:6px 10px;border-radius:20px'
      if (params.get('data') === state) link.style.background = 'white'
      bar.append(link)
    }
    const close = document.createElement('button')
    close.textContent = 'Hide'
    close.onclick = () => bar.remove()
    bar.prepend(close)
    document.body.append(bar)
  })
}

const server = await createServer({
  server: { host: '127.0.0.1', port, strictPort: true },
  plugins: [{
    name: 'dashboard-fixtures',
    transformIndexHtml() {
      return [{ tag: 'script', injectTo: 'head-prepend', children: `(${controls})(${JSON.stringify(scenarios)},${JSON.stringify(session)})` }]
    },
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        const url = new URL(req.url, origin)
        if (!/^\/(auth|rest)\/v1\//.test(url.pathname)) return next()
        const source = new URL(req.headers.referer || origin)
        const state = source.searchParams.get('data')
        const table = url.pathname.split('/').pop()
        if (state === 'Offline' && !['profiles', 'user', 'token'].includes(table)) return res.destroy()
        const primary = ['bank_cards', 'budgets', 'goals', 'debts'].includes(table)
          || (source.pathname === '/profile' && table === 'profiles')
        if (state === 'Loading' && primary) return
        let result = fixtures(state)[table] ?? []
        if (state === 'No options' && ['categories', 'bank_cards', 'e_wallets'].includes(table)) result = []
        if (state === 'Entry options' && table === 'categories') {
          result = Array.from({ length: 36 }, (_, index) => ({
            ...result[0], id: 'category-' + index, type: index < 24 ? 'expense' : 'income',
            name: index === 0 ? '家計費 👩🏽‍💻 ' + 'Unbroken'.repeat(5) : 'Category ' + (index + 1),
          }))
        }
        if (state === 'Entry options' && table === 'bank_cards') {
          result = Array.from({ length: 8 }, (_, index) => ({
            id: 'card-' + index, user_id: user.id, card_type: 'debit', is_active: true,
            last_four: String(1000 + index), color: '#1e3a8a', text_color: '#ffffff',
            card_name: index === 0 ? '給与 💳 ' + 'Northwind'.repeat(5) : 'Savings ' + index,
            balance: index === 0 ? -999999999999.99 : index === 1 ? 0 : 25000,
          }))
        }
        if (table === 'transactions') {
          if (url.searchParams.has('limit')) result = result.slice(-Number(url.searchParams.get('limit')))
          if (url.searchParams.has('type')) result = result.filter(row => row.type === 'expense')
        }
        if (table === 'debts' && url.searchParams.has('status')) {
          result = result.filter(row => 'eq.' + row.status === url.searchParams.get('status'))
        }
        if (primary && state === 'Failure') {
          res.statusCode = 503
          result = { message: 'Records unavailable' }
        }
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(result))
      })
    },
  }],
})
await server.listen()
server.printUrls()
