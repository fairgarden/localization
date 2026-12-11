import path from 'node:path'
import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test'

/**
 * A page's public route from its folder under `app/`, in a locale: route
 * groups such as `(lib)` are not part of the URL, the default locale has no
 * prefix and the others have theirs (`/fr/guides/…`).
 */
export function routeOf(filename: string, locale: 'en-US' | 'fr' = 'en-US'): string {
  const route = path
    .dirname(filename)
    .split('/app')
    .pop()!
    .replace(/\/\([^)]+\)/g, '')
    .replace(/^\/\[locale\]\/\[prefs\]\/\[flags\]/, '')
  return locale === 'en-US' ? route || '/' : `/fr${route}`
}

/** Fluent's bidi isolation marks, which surround each placeable by default. */
export const withoutMarks = (text: string | null) => (text ?? '').replace(/[⁨⁩]/g, '')

/**
 * Every console error, uncaught error and failed response on the page: a
 * hydration mismatch is one, and so is a prefetch that asked for the wrong
 * page. Check it is empty at the end of a test. A failed response is counted
 * by its URL rather than by the console's "Failed to load resource", which
 * does not say which.
 */
export function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
      errors.push(message.text())
    }
  })
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  return errors
}

/** The demo's live component: its `.demo-panel`, above its code. */
export async function preview(page: Page) {
  const demo = page.locator('.demo .demo-panel').first()
  await expect(demo).toBeVisible()
  return demo
}

/**
 * Expect each element's text, ignoring Fluent's isolation marks, and which
 * space Intl puts before a currency or a time's AM: a no-break one, narrow or
 * not, depending on the version of its data.
 */
export async function expectTexts(locator: Locator, expected: string[]) {
  await expect
    .poll(async () => (await locator.allTextContents()).map((text) => withoutMarks(text).replace(/[\u00a0\u202f]/g, ' ')))
    .toEqual(expected)
}

/** The JavaScript a page's HTML asks for, as the page's own. */
export async function chunksOf(request: APIRequestContext, route: string) {
  const html = await (await request.get(route)).text()
  const chunks = [...new Set(html.match(/\/_next\/static\/chunks\/[\w.-]+\.js/g) ?? [])]
  return { html, scripts: await Promise.all(chunks.map(async (chunk) => (await request.get(chunk)).text())) }
}

/**
 * Wait until React has hydrated an element. A control used before then
 * changes the page without React hearing it: a click is lost, and a slider
 * moved early leaves React's view of its value out of step for good. (A
 * demo's live component keeps its state as the demo's code loads: the
 * design system's DemoFrame renders it once, around both.)
 */
export async function hydrated(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((element) => Object.keys(element).some((key) => key.startsWith('__reactFiber'))))
    .toBe(true)
}
