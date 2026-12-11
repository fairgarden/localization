// createLocale for server components, called as React calls them. In Next
// the page's locale comes from next/root-params; here `options.locale` stands
// in for it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compileLocale } from '../dist/index.js'
import { createLocale, useText } from '../dist/locale.server.js'
import { LocaleContextProvider, LocaleText } from '../dist/context.js'

const compiled = (file) =>
  compileLocale(readFileSync(new URL(`fixtures/${file}`, import.meta.url), 'utf8')).compiled

const english = compiled('en-US.ftl')
const french = compiled('fr.ftl')

let page = 'fr'
const { messages: LocaleBilling, provider: LocaleBillingProvider } = createLocale(
  { 'en-US': english, fr: french },
  { section: '[locale]/billing', name: 'LocaleBilling', locale: () => page, useIsolating: false }
)

test('a server message formats in the page’s locale, and hands its string to LocaleText', async () => {
  page = 'fr'
  const element = await LocaleBilling.Hello({ name: 'Dana' })
  assert.equal(element.type, LocaleText)
  assert.deepEqual(element.props, {
    locale: 'fr',
    text: 'Bonjour, Dana !',
    section: '[locale]/billing',
    id: 'hello',
    args: { name: 'Dana' },
  })
})

test('an attribute formats as its own message', async () => {
  page = 'en-US'
  const element = await LocaleBilling.Search.AriaLabel({ query: 'seeds' })
  assert.equal(element.props.text, 'Search for seeds')
  assert.equal(element.props.id, 'search.aria-label')
})

test('a message missing from the page’s locale shows the source’s', async () => {
  page = 'fr'
  const element = await LocaleBilling.OnlyEnglish({})
  assert.equal(element.props.text, 'Only in English')
  assert.equal(element.props.args, undefined)
})

test('the provider for the page’s own locale sends no messages', async () => {
  page = 'en-US'
  const element = await LocaleBillingProvider({ locale: 'en-US', children: 'x' })
  assert.equal(element.type, LocaleContextProvider)
  assert.deepEqual(element.props, { locale: 'en-US', timeZone: undefined, sections: undefined, children: 'x' })
})

test('a provider switching its section to another locale sends the section’s messages in it', async () => {
  page = 'en-US'
  const element = await LocaleBillingProvider({ locale: 'fr', timeZone: 'Europe/Paris', children: 'x' })
  assert.deepEqual(element.props.sections, { '[locale]/billing': { locale: 'fr', messages: french, useIsolating: false } })
  assert.equal(element.props.timeZone, 'Europe/Paris')
})

test('.text() gives a message as a string, in the page’s locale or the one given', async () => {
  page = 'fr'
  assert.equal(await LocaleBilling.Hello.text({ name: 'Dana' }), 'Bonjour, Dana !')
  assert.equal(await LocaleBilling.Search.Placeholder.text(), 'Rechercher dans FairGarden')
  assert.equal(await LocaleBilling.Hello.text({ name: 'Dana' }, { locale: 'en-US' }), 'Hello, Dana!')
  const at = new Date('2026-12-10T23:30:00Z')
  const { messages } = createLocale(
    { 'en-US': compileLocale('seen = { DATETIME($at, hour: "numeric", minute: "numeric") }\n').compiled },
    { locale: () => 'en-US', useIsolating: false }
  )
  assert.equal(await messages.Seen.text({ at }, { timeZone: 'Asia/Tokyo' }), '8:30 AM')
})

test('given a function as children, a server message renders what it makes of its string', async () => {
  page = 'fr'
  const made = await LocaleBilling.Search.AriaLabel({ query: 'graines', children: (text) => ({ made: text }) })
  assert.deepEqual(made, { made: 'Rechercher graines' })
})

test('useText is for client components, and says what to use instead', () => {
  assert.throws(() => useText(LocaleBilling.Hello, { name: 'Dana' }), /await LocaleBilling\.Hello\.text\(\) instead/)
})

test('a section without the page’s locale shows its source’s, and a provider sends those', async (t) => {
  t.mock.method(console, 'warn', () => {})
  page = 'fr'
  const { messages, provider } = createLocale(
    { 'en-US': english },
    { section: '[locale]/account', name: 'LocaleAccount', locale: () => page, useIsolating: false }
  )
  const element = await messages.Emails({ count: 0 })
  // Formatted for the page's locale, with English's plural rules.
  assert.deepEqual([element.props.locale, element.props.text], ['fr', '0 new emails'])
  page = 'en-US'
  const switched = await provider({ locale: 'fr', children: 'x' })
  assert.deepEqual(switched.props.sections, {
    '[locale]/account': { locale: 'en-US', messages: english, useIsolating: false },
  })
})

test('Html renders <html> with lang and dir around the provider', () => {
  const element = LocaleBillingProvider.Html({ locale: 'en-US', className: 'page', children: 'x' })
  assert.equal(element.type, 'html')
  assert.equal(element.props.lang, 'en-US')
  assert.equal(element.props.dir, 'ltr')
  assert.equal(element.props.className, 'page')
  assert.equal(element.props.children.type, LocaleBillingProvider)
})

test('without a locale for the page, it says how to give one', async () => {
  const { messages } = createLocale({ 'en-US': english }, { locale: () => undefined })
  await assert.rejects(messages.Hello({ name: 'Dana' }), /No locale for this page/)
})

test('the app’s time zone, found from the request, formats server messages and goes to the client', async () => {
  const seen = []
  const { messages, provider } = createLocale(
    { 'en-US': compileLocale('seen = { DATETIME($at, hour: "numeric", minute: "numeric") }\n').compiled },
    {
      locale: () => 'en-US',
      useIsolating: false,
      timeZone: async (request) => {
        seen.push(Object.keys(request).sort().join())
        return 'Asia/Tokyo'
      },
    }
  )
  const at = new Date('2026-12-10T23:30:00Z')
  assert.equal((await messages.Seen({ at })).props.text, '8:30 AM')
  assert.equal(await messages.Seen.text({ at }), '8:30 AM')
  // Given a locale, there is no page: only a zone given too applies.
  assert.equal(await messages.Seen.text({ at }, { locale: 'en-US', timeZone: 'UTC' }), '11:30 PM')
  // The provider hands the zone to the client components below it.
  assert.equal((await provider({ locale: 'en-US', children: 'x' })).props.timeZone, 'Asia/Tokyo')
  assert.equal((await provider({ locale: 'en-US', timeZone: 'UTC', children: 'x' })).props.timeZone, 'UTC')
  assert.deepEqual([...new Set(seen)], ['cookie,header,param'])
})

test('on the server, a date without a time zone says so once', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const { messages } = createLocale(
    { 'en-US': compileLocale('seen = { DATETIME($at, hour: "numeric") }\nplain = { $at }\n').compiled },
    { locale: () => 'en-US', useIsolating: false }
  )
  const at = new Date('2026-12-10T23:30:00Z')
  await messages.Seen({ at })
  await messages.Seen({ at: at.getTime() })
  await messages.Plain({ at })
  await messages.Seen({ at: { value: at, timeZone: 'UTC' } })
  assert.equal(warn.mock.callCount(), 1)
  assert.match(warn.mock.calls[0].arguments[0], /A date formats in the runtime's time zone, .+, on the server/)
})
