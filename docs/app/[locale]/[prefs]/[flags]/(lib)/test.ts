import { test, expect } from '@playwright/test'
import { collectErrors, hydrated } from './testing'

test('the site is in the page’s locale, and links to the other', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  // Following the switcher is a choice, which the site then follows on every
  // page: only a hydrated link writes it down.
  const french = page.getByRole('link', { name: 'Lire en français' })
  await hydrated(french)
  await french.click()
  await expect(page).toHaveURL(/\/fr$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  const english = page.getByRole('link', { name: 'Read in English' })
  await hydrated(english)
  await english.click()
  await expect(page).toHaveURL(/:\d+\/$/)
  await page.reload()
  await expect(page).toHaveURL(/:\d+\/$/)
  expect(errors, errors.join('\n')).toEqual([])
})

test('the description is a message as a string, in the page’s locale', async ({ page }) => {
  // The layout's, which a page without its own keeps: a demo's, here. The
  // docs engine gives each page of prose its first paragraph.
  const description = page.locator('meta[name="description"]')
  await page.goto('/guides/messages/demos/variables')
  await expect(description).toHaveAttribute('content', /^Fluent translations for React: compiled at build time/)
  await page.goto('/fr/guides/messages/demos/variables')
  await expect(description).toHaveAttribute('content', /^Des traductions Fluent pour React : compilées/)
})

test('the home page is translated, and a page that is not shows English', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')
  await expect(page.locator('main')).toContainText('Fluent translations for React')
  await page.goto('/fr')
  await expect(page.locator('main')).toContainText('Les traductions Fluent pour React')
  await expect(page.locator('main')).not.toContainText('Fluent translations for React')
  // The folder in the address redirects to the page.
  await page.goto('/fr/fr')
  await expect(page).toHaveURL(/:\d+\/fr$/)
  await expect(page.locator('main')).toContainText('Les traductions Fluent pour React')
  // Not translated: the same route in French shows the English page, with
  // the site's own chrome in French.
  await page.goto('/fr/overview/introduction')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page.locator('main h1')).toHaveText('Getting started')
  await expect(page.getByRole('link', { name: 'Read in English' })).toBeVisible()
  expect(errors, errors.join('\n')).toEqual([])
})

test('a section index links to its pages', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/fr/guides')
  const links = await page.locator('main a[href*="guides/"]').evaluateAll((all) => all.map((a) => a.getAttribute('href')))
  expect(links.length).toBeGreaterThan(0)
  for (const href of links) expect(href).toMatch(/^\/fr\/guides\/[a-z-]+(#.*)?$/)
  await page.locator('main a[href="/fr/guides/messages"]').first().click()
  await expect(page.locator('main h1')).toHaveText('Messages')
  expect(errors, errors.join('\n')).toEqual([])
})
