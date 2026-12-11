import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium, firefox, type Browser, type Page } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))

/** Bundle an entry, written as if it sat at the package root, for a page. */
export const bundle = async (contents: string): Promise<string> =>
  (
    await build({
      stdin: { contents, resolveDir: root, loader: 'ts' },
      bundle: true,
      minify: true,
      format: 'iife',
      platform: 'browser',
      target: 'es2022',
      write: false,
    })
  ).outputFiles[0].text

export const BROWSERS = [
  ['Chromium', chromium],
  ['Firefox', firefox],
] as const

export const launch = ([name, type]: (typeof BROWSERS)[number]): Promise<Browser> =>
  type.launch({
    args: name === 'Chromium' ? ['--js-flags=--expose-gc'] : [],
    firefoxUserPrefs: {
      'privacy.reduceTimerPrecision': false,
      'privacy.reduceTimerPrecision.unconditional': false,
    },
  })

/**
 * A page in a context of its own, running the script. Cross-origin isolation
 * buys performance.now() its finest resolution, 5µs in Chromium; launch's
 * prefs lift Firefox's clamping altogether.
 */
export const open = async (browser: Browser, script: string): Promise<Page> => {
  const context = await browser.newContext()
  await context.route('http://localhost/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
      body: `<!doctype html><script>${script}</script>`,
    })
  )
  const page = await context.newPage()
  await page.goto('http://localhost/')
  return page
}
