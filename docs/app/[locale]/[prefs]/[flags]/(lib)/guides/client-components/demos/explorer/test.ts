import { test, expect } from '@playwright/test'
import { collectErrors, expectTexts, hydrated, preview, routeOf } from '../../../../testing'

test('formats again as the count, the gender and the language change', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(routeOf(import.meta.filename))
  const demo = await preview(page)
  const results = demo.locator('section p')
  // The controls speak the page's English; the results start in French.
  await expectTexts(results, ['Une graine semée', 'Camille est connectée.'])

  const slider = demo.getByRole('slider')
  // As in the formatting demo: move it off and back until React hears it.
  await hydrated(slider)
  await expect(async () => {
    await slider.fill('0')
    await slider.fill('3')
    await expectTexts(results, ['3 graines semées', 'Camille est connectée.'])
  }).toPass()

  await demo.getByRole('radio', { name: 'Male', exact: true }).check()
  await expectTexts(results, ['3 graines semées', 'Camille est connecté.'])

  await demo.getByRole('radio', { name: 'English', exact: true }).check()
  await expect(demo.locator('section')).toHaveAttribute('lang', 'en-US')
  await expectTexts(results, ['3 seeds planted', 'Camille is signed in.'])

  await slider.fill('0')
  await expectTexts(results, ['No seeds planted yet', 'Camille is signed in.'])
  expect(errors).toEqual([])
})

test('on the French page the controls speak French', async ({ page }) => {
  await page.goto(routeOf(import.meta.filename, 'fr'))
  const demo = await preview(page)
  await expect(demo.getByRole('radio', { name: 'Masculin', exact: true })).toBeVisible()
  await expect(demo.getByRole('group', { name: 'Genre' })).toBeVisible()
})
