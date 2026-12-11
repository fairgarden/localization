import { test, expect } from '@playwright/test'
import { collectErrors, expectTexts, hydrated, preview, routeOf } from '../../../../testing'

test('each locale formats the weight, the price and the time as they are chosen', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(routeOf(import.meta.filename))
  const demo = await preview(page)
  // The provider's time zone: the server's render and the browser's agree.
  await expectTexts(demo.locator('dd'), [
    'The harvest weighed 12.5 kg.',
    'A packet costs €4.50.',
    'Planted Thursday, December 10, 2026 at 11:30 PM UTC',
    'La récolte pesait 12,5 kg.',
    'Un sachet coûte 4,50 €.',
    'Semées le jeudi 10 décembre 2026 à 23:30 UTC',
  ])
  // React can claim an input a moment before it hears it. Typing again then
  // has to change the value first, or React takes the same value for none.
  const [weight, price] = await demo.getByRole('spinbutton').all()
  await hydrated(weight)
  await expect(async () => {
    await weight.fill('')
    await weight.fill('3.25')
    await price.fill('')
    await price.fill('1200')
    await demo.getByRole('combobox').first().selectOption('EUR')
    await demo.getByRole('combobox').first().selectOption('JPY')
    await demo.getByRole('combobox').last().selectOption('UTC')
    await demo.getByRole('combobox').last().selectOption('Asia/Tokyo')
    await expectTexts(demo.locator('dd'), [
      'The harvest weighed 3.3 kg.',
      'A packet costs ¥1,200.',
      'Planted Friday, December 11, 2026 at 8:30 AM GMT+9',
      'La récolte pesait 3,3 kg.',
      'Un sachet coûte 1 200 JPY.',
      'Semées le vendredi 11 décembre 2026 à 08:30 UTC+9',
    ])
  }).toPass()
  expect(errors).toEqual([])
})
