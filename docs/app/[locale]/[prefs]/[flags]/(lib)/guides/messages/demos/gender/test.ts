import { test, expect } from '@playwright/test'
import { collectErrors, expectTexts, preview, routeOf } from '../../../../testing'

test('French agrees with the gender English never needed', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(routeOf(import.meta.filename))
  await expectTexts((await preview(page)).locator('li'), [
    'Camille is signed in.',
    'Louis is signed in.',
    'Sam is signed in.',
  ])
  await page.goto(routeOf(import.meta.filename, 'fr'))
  await expectTexts((await preview(page)).locator('li'), [
    'Camille est connectée.',
    'Louis est connecté.',
    'Sam est connecté·e.',
  ])
  expect(errors).toEqual([])
})
