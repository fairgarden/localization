import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compileLocale } from '../dist/index.js'
import { direction, formatIn, formatMessage, getBundle } from '../dist/format.js'
import { formattingLocale } from '../dist/locale.js'

const compile = (file) =>
  compileLocale(readFileSync(new URL(`fixtures/${file}`, import.meta.url), 'utf8')).compiled

const english = compile('en-US.ftl')
const bundle = getBundle('en-US', english, { useIsolating: false })

test('formats messages, attributes, terms and references', () => {
  assert.deepEqual(formatMessage(bundle, 'hello', { name: 'Dana' }), {
    text: 'Hello, Dana!',
    errors: [],
  })
  assert.equal(formatMessage(bundle, 'welcome', { name: 'Dana' }).text, 'Hello, Dana! Welcome to FairGarden.')
  assert.equal(formatMessage(bundle, 'search.placeholder').text, 'Search FairGarden')
  assert.equal(formatMessage(bundle, 'funds-due', { total: 56.7, tax: '$3.45' }).text, 'You owe 56.70 plus $3.45 tax.')
  assert.equal(formatMessage(bundle, 'emails', { count: 1 }).text, 'One new email')
  assert.equal(formatMessage(bundle, 'emails', { count: 3 }).text, '3 new emails')
})

test('isolates placeables by default, as Fluent does', () => {
  const isolating = getBundle('en-US', english)
  assert.equal(formatMessage(isolating, 'hello', { name: 'Dana' }).text, 'Hello, ⁨Dana⁩!')
})

test('a missing variable is an error, and shows as Fluent prints it', () => {
  const { text, errors } = formatMessage(bundle, 'hello', {})
  assert.equal(text, 'Hello, {$name}!')
  assert.match(errors[0].message, /Unknown variable: \$name/)
})

test('an unknown message or attribute has no text', () => {
  assert.equal(formatMessage(bundle, 'nope').text, undefined)
  assert.equal(formatMessage(bundle, 'search.nope').text, undefined)
  assert.equal(formatMessage(bundle, 'search').text, undefined)
})

test('parses a message only when it is formatted, and keeps attributes without a prototype', () => {
  const compiled = compileLocale('a = A\n    .toString = T\nb = B\n').compiled
  let parses = 0
  const counting = Object.fromEntries(
    Object.entries(compiled).map(([id, message]) => [
      id,
      {
        ...message,
        get ast() {
          parses++
          return message.ast
        },
      },
    ])
  )
  const lazy = getBundle('en-US', counting, { useIsolating: false })
  assert.equal(parses, 0)
  assert.equal(formatMessage(lazy, 'a').text, 'A')
  assert.equal(parses, 1)
  assert.equal(Object.getPrototypeOf(lazy.getMessage('a').attributes), null)
  assert.equal(formatMessage(lazy, 'a.toString').text, 'T')
  assert.equal(parses, 1)
})

test('keeps one bundle per compiled locale and options', () => {
  assert.equal(getBundle('en-US', english, { useIsolating: false }), bundle)
  assert.notEqual(getBundle('en-US', english), bundle)
  assert.notEqual(getBundle('en-US', english, { useIsolating: false, timeZone: 'UTC' }), bundle)
})

test('knows which way a locale’s text runs', () => {
  assert.equal(direction('en-US'), 'ltr')
  assert.equal(direction('ar'), 'rtl')
  assert.equal(direction('he-IL'), 'rtl')
  assert.equal(direction('pa-Arab'), 'rtl')
  assert.equal(direction('pa-Guru'), 'ltr')
})

test('formats in a locale, else in the source', () => {
  const locales = { 'en-US': english, fr: compile('fr.ftl') }
  const options = { useIsolating: false }
  assert.equal(formatIn(locales, 'fr', 'en-US', 'hello', { name: 'Dana' }, options), 'Bonjour, Dana !')
  assert.equal(formatIn(locales, 'fr', 'en-US', 'only-english', undefined, options), 'Only in English')
  assert.equal(formatIn(locales, 'fr', 'en-US', 'nope', undefined, options), 'nope')
})

const money = getBundle(
  'en-US',
  compileLocale('due = You owe { $total }.\nexact = { NUMBER($total, minimumFractionDigits: 3) }\n').compiled,
  { useIsolating: false }
)

test('a number may bring the options a translation cannot choose, as its currency', () => {
  assert.equal(formatMessage(money, 'due', { total: { value: 56.78, currency: 'EUR' } }).text, 'You owe €56.78.')
  assert.equal(formatMessage(money, 'due', { total: { value: 56.78, style: 'currency', currency: 'JPY' } }).text, 'You owe ¥57.')
  assert.equal(formatMessage(money, 'due', { total: { value: 0.5, style: 'percent' } }).text, 'You owe 50%.')
  // The translation's own options apply on top.
  assert.equal(formatMessage(money, 'exact', { total: { value: 2, currency: 'USD' } }).text, '$2.000')
})

const instant = new Date('2026-12-10T23:30:00Z')
const dates = compileLocale(
  'seen = { DATETIME($at, hour: "numeric", minute: "numeric", day: "numeric") }\nplain = { $at }\n'
).compiled

test('a date may bring its time zone, and a bundle may give one to dates without', () => {
  const utc = getBundle('en-US', dates, { useIsolating: false, timeZone: 'UTC' })
  assert.equal(formatMessage(utc, 'seen', { at: instant }).text, '10, 11:30 PM')
  // A timestamp to DATETIME, too.
  assert.equal(formatMessage(utc, 'seen', { at: instant.getTime() }).text, '10, 11:30 PM')
  // The value's own zone wins over the bundle's.
  assert.equal(formatMessage(utc, 'seen', { at: { value: instant, timeZone: 'Asia/Tokyo' } }).text, '11, 8:30 AM')
  // A timestamp with a date option is a date.
  assert.equal(
    formatMessage(utc, 'plain', { at: { value: instant.getTime(), timeZone: 'Asia/Tokyo', dateStyle: 'short' } }).text,
    '12/11/26'
  )
  const paris = getBundle('en-US', dates, { useIsolating: false, timeZone: 'Europe/Paris' })
  assert.equal(formatMessage(paris, 'seen', { at: instant }).text, '11, 12:30 AM')
})

test('in development, says each problem once', (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const locales = { 'en-US': english }
  for (let i = 0; i < 3; i++) formatIn(locales, 'en-US', 'en-US', 'hello', {}, { useIsolating: false })
  assert.equal(warn.mock.callCount(), 1)
  assert.match(warn.mock.calls[0].arguments[0], /en-US "hello": Unknown variable: \$name/)
})

test('isolates placeables in right-to-left locales alone, when asked', () => {
  const of = (locale) => formatMessage(getBundle(locale, english, { useIsolating: 'rtl' }), 'hello', { name: 'Dana' }).text
  assert.equal(of('en-US'), 'Hello, Dana!')
  assert.equal(of('ar'), 'Hello, ⁨Dana⁩!')
  assert.equal(of('ur'), 'Hello, ⁨Dana⁩!')
})

test('formats a locale Intl has no data for as its parent, not as the runtime', () => {
  const { compiled } = compileLocale('joined = { DATETIME($on, dateStyle: "long") }', 'ht.ftl')
  const bundle = getBundle('ht', compiled, { useIsolating: false, timeZone: 'UTC' })
  assert.equal(formatMessage(bundle, 'joined', { on: new Date('2026-12-11') }).text, '11 décembre 2026')
})

test('writes Arabic with no country of its own in the digits every engine then writes', () => {
  const { compiled } = compileLocale('count = { $count } في { DATETIME($on, dateStyle: "long") }', 'ar.ftl')
  const of = (locale) => formatMessage(getBundle(locale, compiled, { useIsolating: false, timeZone: 'UTC' }), 'count', { count: 1234, on: new Date('2026-12-11') }).text
  assert.equal(of('ar'), '1,234 في 11 ديسمبر 2026')
  assert.equal(of('ar-US'), '1,234 في 11 ديسمبر 2026')
  assert.equal(of('ar-EG'), '١٬٢٣٤ في ١١ ديسمبر ٢٠٢٦')
  for (const [locale, formatted] of [
    ['ar', 'ar-u-nu-latn'],
    ['ar-US', 'ar-US-u-nu-latn'],
    ['ar-u-nu-latn', 'ar-u-nu-latn'],
    ['ar-u-nu-arab', 'ar-u-nu-arab'],
    ['ar-EG', 'ar-EG'],
    ['ht', 'fr-HT'],
    ['bn', 'bn'],
    ['en-US', 'en-US'],
    // Not for `Intl` to read, and no reason to lose the words.
    ['es_MX', 'es_MX'],
  ]) {
    assert.equal(formattingLocale(locale), formatted)
  }
})

test('a locale Intl cannot read still has its words', () => {
  assert.equal(formatMessage(getBundle('es_MX', english, { useIsolating: false }), 'hello', { name: 'Dana' }).text, 'Hello, Dana!')
})
