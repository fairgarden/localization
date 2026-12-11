// Runs in Node and, bundled by browser.ts, in a page: nothing here may touch
// the file system.
import { FluentBundle, FluentResource } from '@fluent/bundle'
import type { FluentFunction } from '@fluent/bundle'
import { loadResource } from './lib-load.ts'

/** ftl: the file as written. ftl-min: without comments. json: compiled. */
export const MODES = ['ftl', 'ftl-min', 'json'] as const
export type Mode = (typeof MODES)[number]

/** A fixture's arguments and functions, from fluent.js's benchmarks.json. */
export interface FixtureArgs {
  args: Record<string, string | number>
  functions: Record<string, string>
}

export interface Timing {
  /** FluentResource from Fluent source, or loadResource from JSON. */
  parse: number
  /** new FluentBundle and addResource. */
  add: number
  /** Every message value and attribute, formatted once. */
  format: number
  total: number
  strings: number
  errors: number
}

/**
 * Start-up any page has paid before its translations load, and nothing of
 * Fluent's: the clock (Firefox's first performance.now() costs about a
 * millisecond, after it has read the time), the JIT, JSON and regex.
 */
export const prime = (now: () => number) => {
  now()
  let sum = 0
  for (let i = 0; i < 10_000; i++) sum += i % 7
  JSON.parse('{"a":[1,"b"]}')
  ;/x(y)/y.exec('xy')
  return sum
}

export const measure = (
  mode: Mode,
  text: string,
  { args, functions }: FixtureArgs,
  now: () => number
): Timing => {
  const fns: Record<string, FluentFunction> = {}
  for (const [name, body] of Object.entries(functions)) {
    fns[name] = new Function(body) as FluentFunction
  }
  prime(now)

  const start = now()
  const resource = mode === 'json' ? loadResource(text) : new FluentResource(text)
  const parsed = now()
  const bundle = new FluentBundle('en-US', { functions: fns })
  bundle.addResource(resource)
  const added = now()

  const errors: Error[] = []
  let strings = 0
  for (const entry of resource.body) {
    if (entry.id.startsWith('-')) continue
    const message = bundle.getMessage(entry.id)!
    if (message.value) {
      bundle.formatPattern(message.value, args, errors)
      strings++
    }
    for (const name in message.attributes) {
      bundle.formatPattern(message.attributes[name], args, errors)
      strings++
    }
  }
  const formatted = now()

  return {
    parse: parsed - start,
    add: added - parsed,
    format: formatted - added,
    total: formatted - start,
    strings,
    errors: errors.length,
  }
}

/** Every string a resource formats to, keyed by message and attribute. */
export const formatAll = (
  resource: FluentResource,
  { args, functions }: FixtureArgs
): Record<string, string> => {
  const fns: Record<string, FluentFunction> = {}
  for (const [name, body] of Object.entries(functions)) {
    fns[name] = new Function(body) as FluentFunction
  }
  const bundle = new FluentBundle('en-US', { functions: fns, useIsolating: false })
  bundle.addResource(resource)
  const out: Record<string, string> = {}
  for (const entry of resource.body) {
    if (entry.id.startsWith('-')) continue
    const message = bundle.getMessage(entry.id)!
    if (message.value) out[entry.id] = bundle.formatPattern(message.value, args, [])
    for (const name in message.attributes) {
      out[`${entry.id}.${name}`] = bundle.formatPattern(message.attributes[name], args, [])
    }
  }
  return out
}
