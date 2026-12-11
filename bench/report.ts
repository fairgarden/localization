import type { Fixture } from './fixtures.ts'
import type { Mode, Timing } from './measure.ts'

export type Samples = Partial<Record<`${Fixture} ${Mode}`, Timing[]>>

export const quantile = (values: number[], q: number): number => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]
}

const ms = (value: number) => (value < 0.1 ? value.toFixed(3) : value < 10 ? value.toFixed(2) : value.toFixed(1))

const cell = (timings: Timing[], phase: keyof Timing) =>
  `${ms(quantile(timings.map((t) => t[phase]), 0.5))} (${ms(quantile(timings.map((t) => t[phase]), 0.9))})`

/** Median (p90) milliseconds per phase, a row per fixture. */
export const table = (samples: Samples, fixtures: readonly Fixture[]): string => {
  const rows = fixtures.map((fixture) => {
    const ftl = samples[`${fixture} ftl`]!
    const min = samples[`${fixture} ftl-min`]!
    const json = samples[`${fixture} json`]!
    const speedup =
      quantile(ftl.map((t) => t.parse), 0.5) / quantile(json.map((t) => t.parse), 0.5)
    return [
      `${fixture} (${json[0].strings} strings)`,
      cell(ftl, 'parse'),
      cell(min, 'parse'),
      cell(json, 'parse'),
      `${speedup.toFixed(1)}×`,
      cell(ftl, 'format'),
      cell(json, 'format'),
      cell(ftl, 'total'),
      cell(json, 'total'),
    ]
  })
  const head = [
    'fixture',
    'parse FTL',
    'parse FTL, no comments',
    'load JSON',
    'JSON faster by',
    'format all (FTL)',
    'format all (JSON)',
    'total FTL',
    'total JSON',
  ]
  return [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n')
}

/** Fisher–Yates, so no mode always runs first. */
export const shuffle = <T>(items: T[]): T[] => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}
