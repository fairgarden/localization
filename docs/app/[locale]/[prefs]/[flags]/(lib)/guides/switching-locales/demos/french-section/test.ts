import { test, expect } from '@playwright/test'
import { collectErrors, expectTexts, hydrated, preview, routeOf } from '../../../../testing'

test('a section’s provider switches its server strings, in the server HTML', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(routeOf(import.meta.filename))
  const demo = await preview(page)
  await expectTexts(demo.locator('> p'), ['Hello, Dana!'])
  await expectTexts(demo.locator('section[lang="fr"] p'), ['Bonjour, Dana !', 'Aucune graine semée'])
  await context.close()
})

test('client components in the section follow its provider', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(routeOf(import.meta.filename))
  const section = (await preview(page)).locator('section[lang="fr"]')
  await hydrated(section.getByRole('button', { name: 'Semer une graine' }))
  await section.getByRole('button', { name: 'Semer une graine' }).click()
  await expectTexts(section.locator('p'), ['Bonjour, Dana !', 'Une graine semée'])
  expect(errors).toEqual([])
})
