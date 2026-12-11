// What an app's editor and type checker see: the test app's sections with
// types from the CLI, and the TypeScript the package is built with.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { makeApp } from './app.js'

const require = createRequire(import.meta.url)
const ts = require('typescript')
const app = makeApp('editor')
// French agrees the participle with who signed in; English needs no $gender.
appendFileSync(`${app}app/[locale]/_locales/en-US.ftl`, 'signed-in = You are signed in.\n')
appendFileSync(
  `${app}app/[locale]/_locales/fr.ftl`,
  '# Variables:\n#   $gender (String) - The signed-in person\'s.\nsigned-in =\n    { $gender ->\n        [female] Vous êtes connectée.\n       *[other] Vous êtes connecté.\n    }\n'
)

// The app's options, which every section's index passes to createLocale.
writeFileSync(
  `${app}localization.ts`,
  `import type { LocalizationConfig } from '@fairgarden/localization'

const ZONES: Record<string, string> = { tokyo: 'Asia/Tokyo' }

export default {
  timeZone: async (request) => ZONES[(await request.param('prefs')) ?? ''] ?? (await request.header('x-vercel-ip-timezone')) ?? 'UTC',
} satisfies LocalizationConfig
`
)

const usage = `import { useText } from '@fairgarden/localization/locale'
import { Locale, LocaleProvider } from './app/[locale]/_locales'
import { LocaleBilling, LocaleBillingProvider } from './app/[locale]/billing/_locales'

export const page = (
  <LocaleProvider.Html locale="fr" data-theme="dark">
    <body>
      <Locale.Hello name="Dana" />
      <Locale.Emails count={3} />
      <Locale.Search.Placeholder />
      <Locale.Search.AriaLabel query="seeds" />
      <LocaleBilling.FundsDue total={56.78} tax={3.45} />
      <LocaleBillingProvider locale="en-US">
        <LocaleBilling.InvoiceCount count={1} />
      </LocaleBillingProvider>
    </body>
  </LocaleProvider.Html>
)

// @ts-expect-error: there is no such message
export const unknown = <Locale.Nope />
// @ts-expect-error: FundsDue takes tax too
export const missing = <LocaleBilling.FundsDue total={1} />
// @ts-expect-error: count is a number
export const wrong = <Locale.Emails count="three" />
// @ts-expect-error: OnlyEnglish takes no variables
export const stray = <Locale.OnlyEnglish extra="x" />
// React's key is not a variable, and every element may have one.
export const keyed = [<Locale.OnlyEnglish key="a" />, <Locale.Hello key="b" name="Dana" />]
// @ts-expect-error: search has only attributes
export const bare = <Locale.Search />
// French needs it, so every locale takes it.
export const gendered = <Locale.SignedIn gender="female" />
// @ts-expect-error: gender is required, though only French uses it
export const ungendered = <Locale.SignedIn />

// A number may bring its currency.
export const euros = <LocaleBilling.FundsDue total={{ value: 56.78, currency: 'EUR' }} tax={3.45} />
// @ts-expect-error: a NumberValue's value is a number
export const notANumber = <LocaleBilling.FundsDue total={{ value: 'lots' }} tax={3.45} />
// Given a function as children, a message renders what it makes of its string.
export const rendered = <Locale.Search.Placeholder>{(text) => <input placeholder={text} />}</Locale.Search.Placeholder>
// As a string: .text() on the server, useText in a client component.
export const title: Promise<string> = Locale.Hello.text({ name: 'Dana' })
export const placeholder: Promise<string> = Locale.Search.Placeholder.text()
export const inFrench: Promise<string> = Locale.Search.Placeholder.text({}, { locale: 'fr' })
// @ts-expect-error: Hello takes name
export const untitled = Locale.Hello.text()
export function Search() {
  const text: string = useText(Locale.Search.Placeholder)
  const label: string = useText(Locale.Search.AriaLabel, { query: 'seeds' })
  // @ts-expect-error: AriaLabel takes query
  useText(Locale.Search.AriaLabel)
  return <input placeholder={text} aria-label={label} />
}
// A plain placeable takes a currency or a date too, without a comment.
export const plainCurrency = <Locale.Search.AriaLabel query={{ value: 5, currency: 'EUR' }} />
export const plainDate = <Locale.Search.AriaLabel query={new Date()} />
// @ts-expect-error: Placeholder takes no variables, so its props are none: the locale goes second
export const misplaced = Locale.Search.Placeholder.text({ locale: 'fr' })
export const placed: Promise<string> = Locale.Search.Placeholder.text(undefined, { locale: 'fr' })
// Client components format dates in the provider's time zone.
export const zoned = <LocaleProvider locale="fr" timeZone="Europe/Paris"><Locale.Emails count={1} /></LocaleProvider>

export const completing = LocaleBilling.
`
writeFileSync(`${app}usage.tsx`, usage)

const generated = spawnSync(process.execPath, [fileURLToPath(new URL('../dist/cli.js', import.meta.url)), 'types'], {
  cwd: app,
  encoding: 'utf8',
})

test('the CLI writes the app’s types, and each index passes the app’s options', () => {
  assert.equal(generated.status, 0, generated.stderr)
  assert.match(readFileSync(`${app}app/[locale]/_locales/index.ts`, 'utf8'), /import config from '\.\.\/\.\.\/\.\.\/localization'/)
})

test('a message type-checks by its variables, and a wrong one does not', () => {
  const tsc = require.resolve('typescript/bin/tsc')
  const { stdout } = spawnSync(process.execPath, [tsc, '-p', app], { encoding: 'utf8' })
  // Every @ts-expect-error above must meet an error, and nothing else may
  // fail but the unfinished last line.
  const errors = stdout.split('\n').filter((line) => line.includes('error TS'))
  assert.equal(errors.length, 1, stdout)
  assert.match(errors[0], /usage\.tsx\(\d+,\d+\): error TS1003: Identifier expected/)
})

const service = () => {
  const { config } = ts.readConfigFile(`${app}tsconfig.json`, ts.sys.readFile)
  const parsed = ts.parseJsonConfigFileContent(config, ts.sys, app)
  return ts.createLanguageService({
    getScriptFileNames: () => parsed.fileNames,
    getScriptVersion: () => '1',
    getScriptSnapshot: (file) => (ts.sys.fileExists(file) ? ts.ScriptSnapshot.fromString(ts.sys.readFile(file)) : undefined),
    getCurrentDirectory: () => app,
    getCompilationSettings: () => parsed.options,
    getDefaultLibFileName: (options) => ts.getDefaultLibFilePath(options),
    fileExists: ts.sys.fileExists,
    readFile: ts.sys.readFile,
    readDirectory: ts.sys.readDirectory,
    directoryExists: ts.sys.directoryExists,
    getDirectories: ts.sys.getDirectories,
  })
}

test('hovering a message shows its comment and its FTL', () => {
  const at = usage.indexOf('<LocaleBilling.FundsDue total={56.78}') + '<LocaleBilling.F'.length
  const info = service().getQuickInfoAtPosition(`${app}usage.tsx`, at)
  assert.match(ts.displayPartsToString(info.displayParts), /^\(property\) Messages\.FundsDue: Message<\{/)
  assert.equal(
    ts.displayPartsToString(info.documentation),
    'What is owed.\nVariables:\n  $total (Number) - The amount due, before tax.\n\n' +
      '```ftl\nfunds-due = You owe { NUMBER($total, minimumFractionDigits: 2) } plus { $tax } tax.\n```'
  )
})

test('hovering a variable shows what its comment says of it', () => {
  const at = usage.indexOf('total={56.78}') + 1
  const info = service().getQuickInfoAtPosition(`${app}usage.tsx`, at)
  assert.equal(ts.displayPartsToString(info.displayParts), '(property) total: number | NumberValue')
  assert.equal(ts.displayPartsToString(info.documentation), 'The amount due, before tax.')
})

test('a section completes to its messages, and a message to its attributes', () => {
  const names = (needle) =>
    service()
      .getCompletionsAtPosition(`${app}usage.tsx`, usage.indexOf(needle) + needle.length, {})
      .entries.map((entry) => entry.name)
      .sort()
  assert.deepEqual(names('completing = LocaleBilling.'), ['FundsDue', 'InvoiceCount'])
  assert.deepEqual(names('<Locale.Search.'), ['AriaLabel', 'Placeholder'])
})

test('a variable only a translation uses says so, with what its comment says', () => {
  const at = usage.indexOf('gender="female"') + 1
  const info = service().getQuickInfoAtPosition(`${app}usage.tsx`, at)
  assert.equal(ts.displayPartsToString(info.displayParts), '(property) gender: "female" | "other" | (string & {})')
  assert.equal(
    ts.displayPartsToString(info.documentation),
    "Only fr uses it, but every locale takes it. The signed-in person's."
  )
})
