import { test, expect } from '@playwright/test'
import { collectErrors, expectTexts, preview, routeOf } from '../../../../testing'

test('selects, numbers, terms and attributes, in each locale', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(routeOf(import.meta.filename))
  await expectTexts((await preview(page)).locator('dd'), [
    'Her garden',
    'The harvest weighed 12.5 kg.',
    'FairGarden grows with its community.',
    'Seed packet',
    'This sentence has not been translated yet.',
  ])
  await expect((await preview(page)).locator('abbr')).toHaveAttribute('title', 'A packet of heirloom tomato seeds')

  await page.goto(routeOf(import.meta.filename, 'fr'))
  await expectTexts((await preview(page)).locator('dd'), [
    'Son jardin à elle',
    'La récolte pesait 12,5 kg.',
    'FairGarden grandit avec sa communauté.',
    'Sachet de graines',
    // Not in fr.ftl yet: the English shows, and `fg-locale types --strict` fails.
    'This sentence has not been translated yet.',
  ])
  await expect((await preview(page)).locator('abbr')).toHaveAttribute(
    'title',
    'Un sachet de graines de tomates anciennes'
  )
  expect(errors).toEqual([])
})
