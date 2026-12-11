import { test, expect } from '@playwright/test'
import { chunksOf, collectErrors, expectTexts, hydrated, preview, routeOf } from '../../../../testing'

test('renders on the server: the strings are there without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(routeOf(import.meta.filename, 'fr'))
  const demo = await preview(page)
  await expectTexts(demo.locator('p'), ['Aucune graine semée'])
  await expect(demo.getByRole('button', { name: 'Semer une graine' })).toBeVisible()
  await context.close()
})

test('hydrates without a mismatch and formats again as its state changes', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(routeOf(import.meta.filename))
  const demo = await preview(page)
  const button = demo.getByRole('button', { name: 'Plant a seed' })
  await expectTexts(demo.locator('p'), ['No seeds planted yet'])
  await expect(button).toHaveAttribute('title', 'Plant the first seed')
  await hydrated(button)
  await button.click()
  await expectTexts(demo.locator('p'), ['One seed planted'])
  await expect(button).toHaveAttribute('title', 'Plant a second seed')
  await button.click()
  await expectTexts(demo.locator('p'), ['2 seeds planted'])
  // Fluent isolates the number, as it does every placeable.
  await expect(button).toHaveAttribute('title', 'Plant one more, after \u20682\u2069')

  await page.goto(routeOf(import.meta.filename, 'fr'))
  const french = await preview(page)
  await hydrated(french.getByRole('button', { name: 'Semer une graine' }))
  await expect(french.getByRole('button', { name: 'Semer une graine' })).toHaveAttribute('title', 'Semer la première graine')
  await french.getByRole('button', { name: 'Semer une graine' }).click()
  await expectTexts(french.locator('p'), ['Une graine semée'])
  await expect(french.getByRole('button', { name: 'Semer une graine' })).toHaveAttribute('title', 'Semer une deuxième graine')
  expect(errors).toEqual([])
})

test('its chunk carries the section’s messages, in every locale', async ({ request }) => {
  const { scripts } = await chunksOf(request, routeOf(import.meta.filename))
  expect(scripts.some((script) => script.includes('graines semées') && script.includes('heirloom tomato'))).toBe(true)
})
