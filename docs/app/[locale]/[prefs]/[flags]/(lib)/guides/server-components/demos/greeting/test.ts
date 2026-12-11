import { test, expect } from '@playwright/test'
import { chunksOf, collectErrors, expectTexts, preview, routeOf, withoutMarks } from '../../../../testing'

test('formats on the server, in the page’s locale', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(routeOf(import.meta.filename))
  await expectTexts((await preview(page)).locator('p'), [
    'Hello, Dana!',
    '12 seeds planted',
    'Rendered for December 10, 2026',
  ])

  await page.goto(routeOf(import.meta.filename, 'fr'))
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expectTexts((await preview(page)).locator('p'), [
    'Bonjour, Dana !',
    '12 graines semées',
    'Rendu pour le 10 décembre 2026',
  ])
  expect(errors).toEqual([])
})

test('sends the strings in the HTML, and none of the section’s messages', async ({ request }) => {
  const { html, scripts } = await chunksOf(request, routeOf(import.meta.filename))
  expect(withoutMarks(html)).toContain('Hello, Dana!')
  expect(scripts.length).toBeGreaterThan(0)
  // The guides' messages, in either locale: this page's server strings need
  // none of them, in its HTML or in its JavaScript. (Links to other guides
  // prefetch theirs, which is the next page's cost.)
  for (const text of [html, ...scripts]) {
    expect(text).not.toContain('heirloom tomato')
    expect(text).not.toContain('graines semées')
  }
})
