import { defineConfig } from '@playwright/test'

// A port of its own, so the tests always get their own production server:
// never the dev server on the start script's port (3034), nor any other
// running here.
const PORT = 3134

export default defineConfig({
  testDir: './app',
  testMatch: '**/test.ts',
  forbidOnly: !!process.env.CI,
  // `trace: 'on-first-retry'` below only ever produces a trace if retries are
  // allowed. A test that passes on retry is still reported as flaky rather
  // than green, and one that keeps failing leaves a trace to diagnose from.
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'html' : 'line',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    // `exec`, not `pnpm exec`: pnpm 12 starts what it runs in a process group
    // of its own, which Playwright's shutdown never reaches, so the server
    // outlived the run and the run waited on it.
    command: `pnpm build && exec next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    stdout: 'pipe',
    timeout: 5 * 60 * 1000,
  },
})
