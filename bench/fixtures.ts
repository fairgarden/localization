import { readFileSync } from 'node:fs'
import type { FixtureArgs, Mode } from './measure.ts'

/** fluent.js's perf fixtures (tools/perf/fixtures), Firefox's own strings. */
export const FIXTURES = ['simple', 'menubar', 'workload-low', 'preferences'] as const
export type Fixture = (typeof FIXTURES)[number]

const here = new URL('.', import.meta.url)
export const out = new URL('out/', here)

export const fixtureArgs: Record<Fixture, FixtureArgs> = JSON.parse(
  readFileSync(new URL('fixtures/benchmarks.json', here), 'utf8')
)

/** Where a fixture is, as written or as compile.ts left it. */
export const file = (fixture: Fixture, mode: Mode): URL =>
  mode === 'ftl'
    ? new URL(`fixtures/${fixture}.ftl`, here)
    : new URL(`${fixture}.${mode === 'json' ? 'json' : 'min.ftl'}`, out)
