import { test, expect, type Browser } from '@playwright/test'
import { collectErrors, hydrated, preview, routeOf } from '../../../../testing'

/** A page whose browser asks for `language`, and the errors it logs. */
const browsing = async (browser: Browser, language: string) => {
  const context = await browser.newContext({ locale: language })
  const page = await context.newPage()
  return { context, page, errors: collectErrors(page) }
}

const english = (pathname: string) => new RegExp(`:\\d+${pathname}$`)

test('a French browser is offered French, and the choice is followed from then on', async ({ browser }) => {
  const { context, page, errors } = await browsing(browser, 'fr-FR')
  await page.goto('/guides/messages')
  const banner = page.locator('.language-banner')
  await expect(banner).toHaveAttribute('lang', 'fr')
  await expect(banner).toContainText('Cette page existe aussi en français.')
  const switching = banner.getByRole('link', { name: 'Passer au français' })
  await hydrated(switching)
  await switching.click()
  await expect(page).toHaveURL(/\/fr\/guides\/messages$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page.locator('.language-banner')).toHaveCount(0)

  // A choice, unlike the browser's language, holds on every page: an
  // English address opens in French.
  await page.goto('/guides/server-components')
  await expect(page).toHaveURL(/\/fr\/guides\/server-components$/)
  // Choosing English is a choice too.
  const back = page.getByRole('link', { name: 'Read in English' })
  await hydrated(back)
  await back.click()
  await expect(page).toHaveURL(english('/guides/server-components'))
  await page.reload()
  await expect(page).toHaveURL(english('/guides/server-components'))
  await expect(page.locator('.language-banner')).toHaveCount(0)
  expect(errors, errors.join('\n')).toEqual([])
  await context.close()
})

test('staying is a choice: the banner goes, and French addresses open in English', async ({ browser }) => {
  const { context, page, errors } = await browsing(browser, 'fr-FR')
  await page.goto('/guides/messages')
  const stay = page.locator('.language-banner').getByRole('button', { name: 'Rester en anglais' })
  await hydrated(stay)
  await stay.click()
  await expect(page.locator('.language-banner')).toHaveCount(0)
  await expect(page).toHaveURL(english('/guides/messages'))
  await page.reload()
  await expect(page.locator('.language-banner')).toHaveCount(0)
  await page.goto('/fr/guides')
  await expect(page).toHaveURL(english('/guides'))
  expect(errors, errors.join('\n')).toEqual([])
  await context.close()
})

test('an English browser is offered English on a French page, in English', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/fr/guides/messages')
  const banner = page.locator('.language-banner')
  await expect(banner).toHaveAttribute('lang', 'en-US')
  await expect(banner).toContainText('This page is in English too.')
  await expect(banner.getByRole('button', { name: 'Stay in French' })).toBeVisible()
  expect(errors, errors.join('\n')).toEqual([])
})

test('no banner in the browser’s own language, or in one the site does not have', async ({ browser, page }) => {
  await page.goto('/guides/messages')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await expect(page.locator('.language-banner')).toHaveCount(0)
  const { context, page: german } = await browsing(browser, 'de-DE')
  await german.goto('/fr/guides/messages')
  await expect(german.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(german.locator('.language-banner')).toHaveCount(0)
  await context.close()
})

test('the site root goes by the browser’s language itself', async ({ browser }) => {
  const { context, page } = await browsing(browser, 'fr-FR')
  await page.goto('/')
  await expect(page).toHaveURL(/\/fr$/)
  await context.close()
})

test('the demo shows the banner for the page’s other locale', async ({ page }) => {
  await page.goto(routeOf(import.meta.filename))
  const demo = await preview(page)
  await expect(demo.locator('.language-banner')).toHaveAttribute('lang', 'fr')
  await page.goto(routeOf(import.meta.filename, 'fr'))
  await expect((await preview(page)).locator('.language-banner')).toHaveAttribute('lang', 'en-US')
})

test('a link on the site switches the language, though it could not write the cookie', async ({ browser }) => {
  // Without scripts no link writes the cookie, as with one opened in a new
  // tab: the page it leads to must not send the reader back.
  const context = await browser.newContext({ javaScriptEnabled: false })
  await context.addCookies([{ name: 'locale', value: 'fr', url: 'http://localhost:3134' }])
  const page = await context.newPage()
  // Arriving from outside, the choice is followed.
  await page.goto('/guides/messages')
  await expect(page).toHaveURL(/\/fr\/guides\/messages$/)
  await page.getByRole('link', { name: 'Read in English' }).click()
  await expect(page).toHaveURL(english('/guides/messages'))
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await context.close()
})
