// createLocale for client components, rendered as a server renders them: the
// section's locales are imported with it, so its messages render at once.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement as h } from 'react'
import { prerender } from 'react-dom/static'
import { compileLocale } from '../dist/index.js'
import { createLocale, useText } from '../dist/locale.js'
import { LocaleContextProvider, LocaleText } from '../dist/context.js'

const compiled = (file) =>
  compileLocale(readFileSync(new URL(`fixtures/${file}`, import.meta.url), 'utf8')).compiled

const english = compiled('en-US.ftl')
const french = compiled('fr.ftl')

const {
  messages: Locale,
  provider: LocaleProvider,
  locales,
  source,
} = createLocale({ 'en-US': english, fr: french }, { section: '[locale]', name: 'Locale', useIsolating: false })

// Without React's text separators (`<!-- -->`) between adjacent text.
const render = async (element) => {
  const { prelude } = await prerender(element)
  return (await new Response(prelude).text()).replaceAll('<!-- -->', '')
}

test('lists its locales, the first the source', () => {
  assert.deepEqual(locales, ['en-US', 'fr'])
  assert.equal(source, 'en-US')
})

test('each message is a component, and each attribute one on it', () => {
  assert.deepEqual(Object.keys(Locale), ['Hello', 'FundsDue', 'Emails', 'Welcome', 'Search', 'OnlyEnglish'])
  assert.equal(typeof Locale.FundsDue, 'function')
  assert.equal(Locale.FundsDue.displayName, 'Locale.FundsDue')
  // search has only attributes: it holds them, and renders nothing itself.
  assert.equal(typeof Locale.Search, 'object')
  assert.equal(Locale.Search.AriaLabel.displayName, 'Locale.Search.AriaLabel')
})

test('a message renders its string in the provider’s locale, $name and all', async () => {
  const html = await render(
    h(LocaleProvider, { locale: 'fr' }, h('p', null, h(Locale.Hello, { name: 'Dana' })), h(Locale.Emails, { count: 2 }))
  )
  assert.equal(html, '<p>Bonjour, Dana !</p>2 nouveaux courriels')
})

test('an attribute renders as its own component', async () => {
  const html = await render(h(LocaleProvider, { locale: 'en-US' }, h(Locale.Search.AriaLabel, { query: 'seeds' })))
  assert.equal(html, 'Search for seeds')
})

test('a message missing from a locale shows the source’s', async () => {
  const html = await render(h(LocaleProvider, { locale: 'fr' }, h(Locale.OnlyEnglish)))
  assert.equal(html, 'Only in English')
})

test('a nested provider switches its section', async () => {
  const html = await render(
    h(
      LocaleProvider,
      { locale: 'en-US' },
      h('p', null, h(Locale.Search.Placeholder)),
      h(LocaleProvider, { locale: 'fr' }, h('p', null, h(Locale.Search.Placeholder)))
    )
  )
  assert.equal(html, '<p>Search FairGarden</p><p>Rechercher dans FairGarden</p>')
})

test('the Html provider sets lang and dir, and keeps other attributes', async () => {
  const html = await render(
    h(LocaleProvider.Html, { locale: 'fr', 'data-theme': 'dark' }, h('body', null, h(Locale.Emails, { count: 1 })))
  )
  assert.match(html, /^<!DOCTYPE html><html lang="fr" dir="ltr" data-theme="dark"><head><\/head><body>Un nouveau courriel<\/body><\/html>$/)
})

test('a message needs a provider', async () => {
  await assert.rejects(render(h(Locale.Hello, { name: 'Dana' })), /<Locale\.Hello> needs a LocaleProvider/)
})

test('a section without the locale shows its source’s messages, and says so once', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const { messages: LocaleBilling, provider: LocaleBillingProvider } = createLocale(
    { 'en-US': compileLocale('due = { $count ->\n    [one] One invoice\n   *[other] { $count } invoices\n  }\n').compiled },
    { section: '[locale]/billing', name: 'LocaleBilling', useIsolating: false }
  )
  // Under another section's provider, and under its own.
  const html = await render(
    h(
      LocaleProvider,
      { locale: 'fr' },
      h('p', null, h(LocaleBilling.Due, { count: 0 })),
      h(LocaleBillingProvider, { locale: 'fr' }, h('p', null, h(LocaleBilling.Due, { count: 1 })))
    )
  )
  // English's plural rules: French would make 0 "one".
  assert.equal(html, '<p>0 invoices</p><p>One invoice</p>')
  assert.equal(warn.mock.callCount(), 1)
  assert.match(warn.mock.calls[0].arguments[0], /LocaleBilling has no fr\.ftl, so its messages show in en-US there/)
})

test('given a function as children, a message renders what it makes of its string', async () => {
  const html = await render(
    h(
      LocaleProvider,
      { locale: 'fr' },
      h(Locale.Search.AriaLabel, { query: 'graines', children: (text) => h('input', { 'aria-label': text }) })
    )
  )
  assert.equal(html, '<input aria-label="Rechercher graines"/>')
})

test('useText gives a message as a string, in the provider’s locale', async () => {
  function Search() {
    const placeholder = useText(Locale.Search.Placeholder)
    return h('input', { placeholder, 'aria-label': useText(Locale.Search.AriaLabel, { query: 'seeds' }) })
  }
  assert.equal(
    await render(h(LocaleProvider, { locale: 'fr' }, h(Search))),
    '<input placeholder="Rechercher dans FairGarden" aria-label="Rechercher seeds"/>'
  )
  await assert.rejects(render(h(Search)), /useText\(Locale\.Search\.Placeholder\) needs a LocaleProvider/)
  await assert.rejects(
    render(h(LocaleProvider, { locale: 'fr' }, h(() => useText(() => null)))),
    /useText takes a message component/
  )
})

test('.text() in a client component formats in the locale it is given', async () => {
  assert.equal(await Locale.Hello.text({ name: 'Dana' }, { locale: 'fr' }), 'Bonjour, Dana !')
  assert.equal(await Locale.Search.Placeholder.text(undefined, { locale: 'de' }), 'Search FairGarden')
  await assert.rejects(Locale.Hello.text({ name: 'Dana' }), /Locale\.Hello\.text\(\) needs a locale in a client component.*useText\(Locale\.Hello\)/)
})

const seen = compileLocale('seen = Seen { DATETIME($at, hour: "numeric", minute: "numeric") }\n').compiled

test('a provider’s time zone applies below it, unless a value names its own', async () => {
  const { messages, provider } = createLocale({ 'en-US': seen }, { useIsolating: false })
  const at = new Date('2026-12-10T23:30:00Z')
  const html = await render(
    h(
      provider,
      { locale: 'en-US', timeZone: 'UTC' },
      h('p', null, h(messages.Seen, { at })),
      h('p', null, h(messages.Seen, { at: { value: at, timeZone: 'Asia/Tokyo' } })),
      // Another locale keeps the zone.
      h(provider, { locale: 'en-GB' }, h('p', null, h(messages.Seen, { at })))
    )
  )
  assert.equal(html, '<p>Seen 11:30 PM</p><p>Seen 8:30 AM</p><p>Seen 11:30 PM</p>')
})

test('a message keeps its own section’s options under another section’s provider', async () => {
  const { messages } = createLocale({ 'en-US': compileLocale('hi = Hi, { $name }!\n').compiled }, { section: 'isolating' })
  // The fixture's provider has useIsolating: false; this section does not.
  assert.equal(await render(h(LocaleProvider, { locale: 'en-US' }, h(messages.Hi, { name: 'Dana' }))), 'Hi, \u2068Dana\u2069!')
})

test('a client provider hands on its section’s messages, for server strings below it', async () => {
  const html = await render(
    h(
      LocaleProvider,
      { locale: 'fr' },
      h(LocaleText, { locale: 'en-US', text: 'Hello, Dana!', section: '[locale]', id: 'hello', args: { name: 'Dana' } })
    )
  )
  assert.equal(html, 'Bonjour, Dana !')
})

test('LocaleText shows a server string as is in its own locale', async () => {
  const html = await render(
    h(LocaleContextProvider, { locale: 'en-US' }, h(LocaleText, { locale: 'en-US', text: 'Hi', section: '', id: 'hello' }))
  )
  assert.equal(html, 'Hi')
})

test('LocaleText keeps the server string when its section was not switched', async () => {
  const html = await render(
    h(
      LocaleContextProvider,
      { locale: 'fr', sections: { '[locale]/billing': { locale: 'fr', messages: french } } },
      h(LocaleText, { locale: 'en-US', text: 'Hello', section: '[locale]', id: 'hello' })
    )
  )
  assert.equal(html, 'Hello')
})

test('providers for the same locale add up their sections; another locale starts afresh', async () => {
  const seen = []
  const Probe = () => {
    seen.push('probe')
    return null
  }
  const html = await render(
    h(
      LocaleContextProvider,
      { locale: 'fr', sections: { a: { locale: 'fr', messages: french, useIsolating: false } } },
      h(
        LocaleContextProvider,
        { locale: 'fr', sections: { b: { locale: 'fr', messages: french } } },
        h(LocaleText, { locale: 'en-US', text: 'x', section: 'a', id: 'emails', args: { count: 1 } })
      ),
      h(
        LocaleContextProvider,
        { locale: 'de', sections: { b: { locale: 'fr', messages: french } } },
        h(LocaleText, { locale: 'en-US', text: 'kept', section: 'a', id: 'emails', args: { count: 1 } })
      ),
      h(Probe)
    )
  )
  assert.equal(html, 'Un nouveau courrielkept')
})

test('a variable only a translation uses reaches it, and the others ignore it', async () => {
  const { messages, provider } = createLocale(
    {
      'en-US': compileLocale('signed-in = You are signed in.\n').compiled,
      fr: compileLocale(
        'signed-in =\n    { $gender ->\n        [female] Vous êtes connectée.\n       *[other] Vous êtes connecté.\n    }\n'
      ).compiled,
    },
    { useIsolating: false }
  )
  const page = (locale) => h(provider, { locale }, h(messages.SignedIn, { gender: 'female' }))
  assert.equal(await render(page('en-US')), 'You are signed in.')
  assert.equal(await render(page('fr')), 'Vous êtes connectée.')
})

test('a fixed time zone of the app’s applies where no provider names one', async () => {
  const { messages, provider } = createLocale({ 'en-US': seen }, { useIsolating: false, timeZone: 'Asia/Tokyo' })
  const at = new Date('2026-12-10T23:30:00Z')
  const html = await render(
    h(
      provider,
      { locale: 'en-US' },
      h('p', null, h(messages.Seen, { at })),
      h(provider, { locale: 'en-US', timeZone: 'UTC' }, h('p', null, h(messages.Seen, { at })))
    )
  )
  assert.equal(html, '<p>Seen 8:30 AM</p><p>Seen 11:30 PM</p>')
})
