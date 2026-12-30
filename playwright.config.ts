import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  testIgnore: '**/production/**',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 13'] },
      testMatch: /.*(?:auth|tapTargets|mobileExperience|offlineExperience|routeTransition|modalFocus|transactionModalOverflow|mobileNavigation|mobilePrimaryAction|quickAddTransaction|detailsDesign|deletionDesign|authDesign|publicDesign|entryDesign|pickersDesign|pwa|dailySpendingCalendar|dashboardDesign|activityDesign|accountsDesign|reportsDesign|monitoringDesign|debtsDesign|profileDesign|moreDesign|mobileTabsDesign|remainingAppDesign|debts|payments|recurring|notifications)\.spec\.ts/,
    },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    // Never reuse a user's dev server with stale transforms or another checkout.
    reuseExistingServer: false,
    timeout: 120 * 1000,
  },
})
