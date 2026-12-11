// What one translated string costs: getMessage and formatPattern, by the kind
// of message. Runs in Node and, bundled by strings.ts, in a page.
import { FluentBundle, FluentResource, type FluentVariable } from '@fluent/bundle'
import { prime } from './measure.ts'

/** The messages in fixtures/strings.ftl. */
export const KINDS = ['plain', 'variable', 'term', 'attribute', 'plural', 'number', 'date'] as const
export type Kind = (typeof KINDS)[number]

const variables = (): Record<string, FluentVariable> => ({
  name: 'Dana',
  count: 5,
  size: 12.345,
  when: new Date(Date.UTC(2026, 11, 10, 12)),
})

const load = (source: string) => {
  const bundle = new FluentBundle('en-US')
  bundle.addResource(new FluentResource(source))
  return bundle
}

/** What an app calls for a string: look the message up, then format it. */
const translate = (bundle: FluentBundle, kind: Kind, args: Record<string, FluentVariable>) => {
  const message = bundle.getMessage(kind)!
  const pattern = kind === 'attribute' ? message.attributes.title : message.value!
  return bundle.formatPattern(pattern, args)
}

/**
 * Ways to have the engine set up Intl before the first string, as an app could
 * while idle. Fluent still makes its own formatters, with each message's
 * options; these only make the engine's first ones.
 */
export const WARMUPS = ['none', 'create', 'create + format'] as const
export type Warmup = (typeof WARMUPS)[number]

const warmIntl = (locale: string, warmup: Warmup) => {
  if (warmup === 'none') return
  const number = new Intl.NumberFormat(locale)
  const date = new Intl.DateTimeFormat(locale)
  const plural = new Intl.PluralRules(locale)
  if (warmup === 'create + format') {
    number.format(0)
    date.format(0)
    plural.select(0)
  }
}

export interface FirstString {
  /** Milliseconds the warm-up took. */
  warmup: number
  /** Milliseconds for the first string this process or page formats. */
  first: number
  /** The same string straight after. */
  again: number
  text: string
}

export const firstString = (
  kind: Kind,
  source: string,
  now: () => number,
  warmup: Warmup = 'none'
): FirstString => {
  const args = variables()
  const bundle = load(source)
  prime(now)
  const before = now()
  warmIntl('en-US', warmup)
  const start = now()
  const text = translate(bundle, kind, args)
  const first = now()
  translate(bundle, kind, args)
  const again = now()
  return { warmup: start - before, first: first - start, again: again - first, text }
}

/** Microseconds per string once optimized: the median of seven rounds. */
export const perString = (kind: Kind, source: string, now: () => number): number => {
  const args = variables()
  const bundle = load(source)
  for (let i = 0; i < 5000; i++) translate(bundle, kind, args)
  const rounds: number[] = []
  for (let round = 0; round < 7; round++) {
    const n = 20_000
    const start = now()
    for (let i = 0; i < n; i++) translate(bundle, kind, args)
    rounds.push(((now() - start) / n) * 1000)
  }
  return rounds.sort((a, b) => a - b)[3]
}
