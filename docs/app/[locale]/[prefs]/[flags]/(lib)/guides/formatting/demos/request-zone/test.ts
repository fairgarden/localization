import { test, expect } from '@playwright/test'
import { collectErrors, expectTexts, hydrated, preview, routeOf } from '../../../../testing'

const route = routeOf(import.meta.filename)
const UTC = 'Planted Thursday, December 10, 2026 at 11:30 PM UTC'
const TOKYO = 'Planted Friday, December 11, 2026 at 8:30 AM GMT+9'
const NEW_YORK = 'Planted Thursday, December 10, 2026 at 6:30 PM EST'
const PARIS = 'Planted Friday, December 11, 2026 at 12:30 AM GMT+1'

test('the server and the browser format in the zone the reader picks', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(route)
  const demo = await preview(page)
  // Nothing picked, nothing in the request: UTC, in both components.
  await expectTexts(demo.locator('dd'), [UTC, UTC])
  const picker = demo.getByRole('combobox')
  await hydrated(picker)
  await picker.selectOption('tokyo')
  await expectTexts(demo.locator('dd'), [TOKYO, TOKYO])
  // The cookie it set: the server renders the page in Tokyo from now on.
  await page.reload()
  await expectTexts((await preview(page)).locator('dd'), [TOKYO, TOKYO])
  await expect((await preview(page)).getByRole('combobox')).toHaveValue('tokyo')
  expect(errors, errors.join('\n')).toEqual([])
})

test('without a choice, the zone the request comes from: Vercel’s header', async ({ browser }) => {
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-vercel-ip-timezone': 'America/New_York' } })
  const page = await context.newPage()
  const errors = collectErrors(page)
  await page.goto(route)
  const demo = await preview(page)
  await expectTexts(demo.locator('dd'), [NEW_YORK, NEW_YORK])
  // A choice wins over where the request comes from.
  await hydrated(demo.getByRole('combobox'))
  await demo.getByRole('combobox').selectOption('paris')
  await expectTexts(demo.locator('dd'), [PARIS, PARIS])
  expect(errors, errors.join('\n')).toEqual([])
  await context.close()
})

test('both are in the server HTML, in the request’s zone', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    extraHTTPHeaders: { 'x-vercel-ip-timezone': 'Asia/Tokyo' },
  })
  const page = await context.newPage()
  await page.goto(route)
  await expectTexts((await preview(page)).locator('dd'), [TOKYO, TOKYO])
  await context.close()
})
