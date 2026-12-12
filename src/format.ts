import {
  FluentBundle,
  FluentDateTime,
  FluentNone,
  FluentNumber,
  type FluentFunction,
  type FluentVariable,
  type Message,
} from '@fluent/bundle'
import type { CompiledLocale, CompiledMessage } from './types.ts'

/**
 * A message's arguments as its component takes them: strings, numbers,
 * dates, and the plain NumberValue and DateValue objects, which format turns
 * into Fluent's types. Plain, so a server component can send them on.
 */
export type Args = Record<string, unknown>

export interface FormatOptions {
  /** Fluent's bidi isolation marks around placeables, or `'rtl'` for them in right-to-left locales alone. Default: true. */
  useIsolating?: boolean | 'rtl'
  /** The time zone a date without one formats in. Default: the runtime's. */
  timeZone?: string
}

/**
 * A bundle entry that parses its compiled JSON the first time it is read.
 * `FluentBundle.addResource` reads nothing but `id`, so a page parses only
 * the messages it formats, and the messages and terms they reference.
 */
const lazyEntry = (id: string, message: CompiledMessage): Message => {
  let parsed: Pick<Message, 'value' | 'attributes'> | undefined
  const read = () => {
    if (!parsed) {
      const { value, attributes } = JSON.parse(message.ast) as Pick<Message, 'value' | 'attributes'>
      // The runtime parser gives attributes no prototype, so that an attribute
      // named like an Object.prototype member resolves to nothing. Keep that.
      const bare = Object.create(null) as Message['attributes']
      for (const name in attributes) bare[name] = attributes[name]
      parsed = { value, attributes: bare }
    }
    return parsed
  }
  return {
    id,
    get value() {
      return read().value
    },
    get attributes() {
      return read().attributes
    },
  }
}

/**
 * Locales `Intl` has no data for, and whose it has that they go by: CLDR's
 * own parents. Asked for one it lacks, `Intl` formats in the runtime's
 * locale, which is the server's on the server and the reader's in the
 * browser: the two would disagree, and neither is the page's.
 */
const FORMATTED_AS: Record<string, string> = { ht: 'fr-HT' }

/** The locale a tag's numbers, dates and plurals format in. */
const formattingLocale = (locale: string): string => FORMATTED_AS[locale.split('-')[0].toLowerCase()] ?? locale

const bundles = new WeakMap<CompiledLocale, Map<string, FluentBundle>>()
const zones = new WeakMap<FluentBundle, string>()

/** The bundle for a locale's compiled messages, made once per options and kept. */
export function getBundle(
  locale: string,
  compiled: CompiledLocale,
  { useIsolating: isolating = true, timeZone }: FormatOptions = {}
): FluentBundle {
  const useIsolating = isolating === 'rtl' ? direction(locale) === 'rtl' : isolating
  let byOptions = bundles.get(compiled)
  if (!byOptions) bundles.set(compiled, (byOptions = new Map()))
  const key = `${locale}|${useIsolating}|${timeZone ?? ''}`
  let bundle = byOptions.get(key)
  if (!bundle) {
    bundle = new FluentBundle(formattingLocale(locale), {
      useIsolating,
      functions: {
        // A translation's DATETIME($timestamp) has no zone of its own to keep.
        DATETIME: (args, opts) => {
          const result = datetime(args, opts)
          if (!(result instanceof FluentDateTime) || result.opts.timeZone !== undefined) return result
          if (timeZone) return new FluentDateTime(result, { timeZone })
          unzoned()
          return result
        },
      },
    })
    if (timeZone) zones.set(bundle, timeZone)
    bundle.addResource({
      body: Object.entries(compiled).map(([id, message]) => lazyEntry(id, message)),
    })
    byOptions.set(key, bundle)
  }
  return bundle
}

/** The options a translation may give `DATETIME()`, as Fluent's own takes them. */
const DATETIME_ALLOWED = new Set([
  'dateStyle',
  'timeStyle',
  'fractionalSecondDigits',
  'dayPeriod',
  'hour12',
  'weekday',
  'era',
  'year',
  'month',
  'day',
  'hour',
  'minute',
  'second',
  'timeZoneName',
])

/**
 * Fluent's `DATETIME()`, as `@fluent/bundle` writes it: a value's own options
 * kept, the translation's allowed ones added. The bundle's wraps it to give a
 * date without a zone the app's.
 */
const datetime: FluentFunction = (args, opts) => {
  const [arg] = args
  if (arg instanceof FluentNone) return new FluentNone(`DATETIME(${arg.valueOf()})`)
  if (arg instanceof FluentDateTime || arg instanceof FluentNumber) {
    const options: Record<string, unknown> = {}
    for (const [name, value] of Object.entries(opts)) {
      if (DATETIME_ALLOWED.has(name)) options[name] = value.valueOf()
    }
    return new FluentDateTime(arg, options as Intl.DateTimeFormatOptions)
  }
  throw new TypeError('Invalid argument to DATETIME')
}

/** Options that make a value a date rather than a number. */
const DATE_OPTIONS = new Set([
  'timeZone',
  'dateStyle',
  'timeStyle',
  'weekday',
  'era',
  'year',
  'month',
  'day',
  'dayPeriod',
  'hour',
  'minute',
  'second',
  'fractionalSecondDigits',
  'timeZoneName',
  'hour12',
  'hourCycle',
  'calendar',
])

const isPlainValue = (value: unknown): value is { value: unknown } & Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  Object.getPrototypeOf(value) === Object.prototype &&
  'value' in value

/**
 * On the server, in development, say once that a date formats in the
 * runtime's time zone: a server component's then shows the server's zone,
 * and a client component's differs between the server's render and the
 * browser's. In the browser alone, the runtime's is the reader's.
 */
const unzoned = () => {
  if (typeof window !== 'undefined') return
  const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone
  warnOnce(
    `A date formats in the runtime's time zone, ${zone}, on the server, which may not be the reader's or the browser's. ` +
      `Give the app's localization.ts a timeZone, or the date one of its own.`
  )
}

/** One argument as Fluent takes it, its time zone defaulted. */
const toFluent = (value: unknown, timeZone: string | undefined): FluentVariable => {
  if (value instanceof Date) {
    if (!timeZone) unzoned()
    return new FluentDateTime(value, timeZone ? { timeZone } : {})
  }
  if (isPlainValue(value)) {
    const { value: inner, ...options } = value
    const date = inner instanceof Date || Object.keys(options).some((option) => DATE_OPTIONS.has(option))
    if (date) {
      if (!timeZone && options.timeZone === undefined) unzoned()
      return new FluentDateTime(inner as Date | number, {
        ...(timeZone ? { timeZone } : {}),
        ...(options as Intl.DateTimeFormatOptions),
      })
    }
    // A currency implies its style, as it does nowhere else in Intl.
    const style = options.currency !== undefined && options.style === undefined ? { style: 'currency' as const } : {}
    return new FluentNumber(inner as number, { ...style, ...(options as Intl.NumberFormatOptions) })
  }
  return value as FluentVariable
}

/**
 * Format a message, or one of its attributes as `message.attribute`.
 * `text` is undefined when the bundle has no such message.
 */
export function formatMessage(
  bundle: FluentBundle,
  name: string,
  args: Args | undefined
): { text: string | undefined; errors: Error[] } {
  const dot = name.indexOf('.')
  const id = dot === -1 ? name : name.slice(0, dot)
  const message = bundle.getMessage(id)
  const pattern = dot === -1 ? message?.value : message?.attributes[name.slice(dot + 1)]
  if (!pattern) return { text: undefined, errors: [] }
  let fluent: Record<string, FluentVariable> | undefined
  if (args) {
    const timeZone = zones.get(bundle)
    fluent = {}
    for (const key in args) fluent[key] = toFluent(args[key], timeZone)
  }
  const errors: Error[] = []
  return { text: bundle.formatPattern(pattern, fluent, errors), errors }
}

/**
 * A message in a locale, else in the source locale: a message not
 * translated yet shows in the source's language, and in development says so.
 */
export function formatIn(
  locales: Record<string, CompiledLocale>,
  locale: string,
  source: string,
  id: string,
  args: Args | undefined,
  options?: FormatOptions
): string {
  let { text, errors } = formatMessage(getBundle(locale, locales[locale], options), id, args)
  if (text === undefined && locale !== source) {
    report(locale, id, `missing; showing ${source}`)
    ;({ text, errors } = formatMessage(getBundle(source, locales[source], options), id, args))
  }
  if (errors.length > 0) report(locale, id, errors)
  if (text === undefined) report(locale, id, 'no such message')
  return text ?? id
}

const warned = new Set<string>()

/**
 * In development, say once what went wrong: a message renders again and
 * again, twice under StrictMode, and the problem is the same each time.
 */
export function warnOnce(message: string) {
  if (process.env.NODE_ENV === 'production' || warned.has(message)) return
  warned.add(message)
  console.warn(`[@fairgarden/localization] ${message}`)
}

/** In development, say once what went wrong formatting a message. */
export function report(locale: string, name: string, problem: string | Error[]) {
  if (process.env.NODE_ENV === 'production') return
  const problems = typeof problem === 'string' ? [problem] : problem.map((error) => error.message)
  for (const message of problems) warnOnce(`${locale} "${name}": ${message}`)
}

/**
 * A message component's props, as its arguments: every prop is a variable,
 * but its render prop. Undefined when there are none, so a server string
 * sends nothing.
 */
export const argsOf = (props: Record<string, unknown> | undefined): Args | undefined => {
  let args: Args | undefined
  for (const key in props) {
    if (key !== 'children') (args ??= {})[key] = props[key]
  }
  return args
}

/** Languages written right to left in their usual script. */
const RTL_LANGUAGES = new Set(['ar', 'ckb', 'dv', 'fa', 'he', 'ks', 'ps', 'sd', 'ug', 'ur', 'yi'])
/** Right-to-left scripts, for a tag that names one: `pa-Arab`. */
const RTL_SCRIPT = /-(Adlm|Arab|Hebr|Nkoo|Rohg|Syrc|Thaa)(-|$)/i

/** The direction a locale's text runs, for `<html dir>`. */
export const direction = (locale: string): 'ltr' | 'rtl' =>
  RTL_SCRIPT.test(locale) || RTL_LANGUAGES.has(locale.split('-')[0].toLowerCase()) ? 'rtl' : 'ltr'
