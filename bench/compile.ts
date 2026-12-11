// The build step: compile each fixture to JSON and to Fluent without comments,
// check all three give the same resource and the same strings, and record
// what each weighs.
import { deepStrictEqual } from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { FluentResource } from '@fluent/bundle'
import { compileResource, stripComments } from './lib-compile.ts'
import { loadResource } from './lib-load.ts'
import { FIXTURES, file, fixtureArgs, out, type Fixture } from './fixtures.ts'
import { formatAll, MODES, type Mode } from './measure.ts'

export interface Weight {
  raw: number
  gzip: number
  brotli: number
}

const weigh = (text: string): Weight => {
  const bytes = Buffer.from(text)
  return {
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    }).length,
  }
}

export const compile = () => {
  mkdirSync(out, { recursive: true })
  const weights = {} as Record<Fixture, Record<Mode, Weight> & { messages: number }>

  for (const fixture of FIXTURES) {
    const source = readFileSync(file(fixture, 'ftl'), 'utf8')
    const json = compileResource(source)
    const min = stripComments(source)
    writeFileSync(file(fixture, 'json'), json)
    writeFileSync(file(fixture, 'ftl-min'), min)

    // JSON gives back the very resource, down to attributes having no
    // prototype. Without comments, the serializer joins a value that began on
    // the next line onto its message's, which parses to a string rather than
    // a one-element array: different shape, same strings.
    const parsed = new FluentResource(source)
    deepStrictEqual(loadResource(json).body, parsed.body)
    const strings = formatAll(parsed, fixtureArgs[fixture])
    deepStrictEqual(formatAll(loadResource(json), fixtureArgs[fixture]), strings)
    deepStrictEqual(formatAll(new FluentResource(min), fixtureArgs[fixture]), strings)

    weights[fixture] = {
      messages: parsed.body.length,
      ftl: weigh(source),
      'ftl-min': weigh(min),
      json: weigh(json),
    }
  }
  return weights
}

if (import.meta.main) console.table(
  Object.fromEntries(
    Object.entries(compile()).flatMap(([fixture, w]) =>
      MODES.map((mode) => [`${fixture} ${mode}`, w[mode]])
    )
  )
)
