import { expect, test } from '@playwright/test'
import { createServer, request } from 'node:http'
import type { AddressInfo } from 'node:net'

test('built worker serves only a public fallback and retry retains the requested URL', async ({ page, context, baseURL }) => {
  let connected = true
  // WebKit's setOffline rejects even worker-supplied navigations (Playwright #42775).
  // Break the actual local origin connection instead, exercising the shipped worker.
  const origin = createServer((incoming, outgoing) => {
    if (!connected) { incoming.socket.destroy(); return }
    if (incoming.url === '/server-error') { outgoing.writeHead(503); outgoing.end('Server unavailable'); return }
    const upstream = request(new URL(incoming.url!, baseURL), (response) => {
      outgoing.writeHead(response.statusCode ?? 502, response.headers)
      response.pipe(outgoing)
    })
    upstream.on('error', () => { outgoing.writeHead(502); outgoing.end() })
    upstream.end()
  })
  await new Promise<void>((resolve) => origin.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${(origin.address() as AddressInfo).port}`
  try {
  await context.route('https://**/*', (route) => route.abort())
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto(`${base}/forgot-password`)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.evaluate(() => localStorage.setItem('theme', 'dark'))
  await page.reload()
  await expect(page.getByRole('form')).toHaveCSS('color-scheme', 'dark')
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  const requested = '/transactions?type=expense&page=2'
  connected = false
  await page.goto(base + requested)
  await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible()
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#020617')
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(requested)
  const cached = await page.evaluate(async () => {
    const keys = (await caches.keys()).filter((key) => key.startsWith('pennywings-offline-'))
    return Promise.all(keys.map(async (key) => (await (await caches.open(key)).keys()).map((request) => new URL(request.url).pathname)))
  })
  expect(cached).toEqual([['/offline.html']])
  // A failed retry returns to a usable fallback at the same deep link.
  await page.getByRole('button', { name: 'Open PennyWings' }).click()
  await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open PennyWings' })).toBeEnabled()
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(requested)
  connected = true
  await page.getByRole('button', { name: 'Open PennyWings' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('form')).toHaveCSS('color-scheme', 'dark')
  await expect(page.locator('meta[name="theme-color"][media="all"]')).toHaveAttribute('content', '#020617')
  await expect(page.getByRole('heading', { name: "You're offline" })).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('pennywings:return'))).toBe(requested)
  const response = await page.goto(`${base}/server-error`)
  expect(response?.status()).toBe(503)
  await expect(page.locator('body')).toHaveText('Server unavailable')
  } finally {
    origin.closeAllConnections()
    await new Promise<void>((resolve) => origin.close(() => resolve()))
  }
})
