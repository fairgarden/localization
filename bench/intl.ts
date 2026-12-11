// What warming Intl up ahead of time does to the first string that formats a
// number, a plural or a date, and what the warm-up itself costs, in Node,
// Chromium and Firefox. Plain text is the control.
//
//   node bench/intl.ts [samples]
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { BROWSERS, bundle, launch, open } from './browsers.ts'
import { out } from './fixtures.ts'
import { quantile, shuffle } from './report.ts'
import { WARMUPS, type FirstString, type Kind, type Warmup } from './string.ts'

declare global {
  // Set by the bundled string.ts.
  var firstString: typeof import('./string.ts').firstString
}

const KINDS = ['plain', 'plural', 'number', 'date'] as const satisfies readonly Kind[]
const count = Number(process.argv[2] ?? 30)
const source = readFileSync(new URL('fixtures/strings.ftl', import.meta.url), 'utf8')
const sample = fileURLToPath(new URL('string-sample.ts', import.meta.url))

type Cell = `${Kind} ${Warmup}`
const jobs = KINDS.flatMap((kind) => WARMUPS.map((warmup) => ({ kind, warmup })))
const results: Record<string, Partial<Record<Cell, FirstString[]>>> = {}

{
  const cells: Partial<Record<Cell, FirstString[]>> = {}
  for (let i = 0; i < count; i++) {
    for (const { kind, warmup } of shuffle([...jobs])) {
      const run = spawnSync(
        process.execPath,
        ['--expose-gc', '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', sample, kind, warmup],
        { encoding: 'utf8' }
      )
      if (run.status !== 0) throw new Error(run.stderr)
      ;(cells[`${kind} ${warmup}`] ??= []).push(JSON.parse(run.stdout) as FirstString)
    }
    process.stderr.write(`\rNode ${i + 1}/${count}`)
  }
  process.stderr.write('\n')
  results[`Node ${process.version}`] = cells
}

const script = await bundle(
  `import { firstString } from './bench/string.ts'; globalThis.firstString = firstString`
)
for (const entry of BROWSERS) {
  const [name] = entry
  const browser = await launch(entry)
  const cells: Partial<Record<Cell, FirstString[]>> = {}
  for (let i = 0; i < count; i++) {
    for (const { kind, warmup } of shuffle([...jobs])) {
      const page = await open(browser, script)
      const timing = await page.evaluate(
        ({ kind, warmup, source }) => {
          globalThis.gc?.()
          return globalThis.firstString(kind, source, () => performance.now(), warmup)
        },
        { kind, warmup, source }
      )
      ;(cells[`${kind} ${warmup}`] ??= []).push(timing)
      await page.context().close()
    }
    process.stderr.write(`\r${name} ${i + 1}/${count}`)
  }
  process.stderr.write('\n')
  results[`${name} ${browser.version()}`] = cells
  await browser.close()
}

writeFileSync(new URL('intl.json', out), JSON.stringify(results))

const ms = (value: number) => (value < 0.1 ? value.toFixed(3) : value.toFixed(2))
const median = (values: number[]) => ms(quantile(values, 0.5))
console.log(`${count} cold samples each, median milliseconds.\n`)
for (const [env, cells] of Object.entries(results)) {
  console.log(`${env}\n`)
  const head = ['first string', ...WARMUPS.map((warmup) => `warm-up: ${warmup}`)]
  console.log(`| ${head.join(' | ')} |\n| ${head.map(() => '---').join(' | ')} |`)
  for (const kind of KINDS) {
    const row = WARMUPS.map((warmup) => median(cells[`${kind} ${warmup}`]!.map((t) => t.first)))
    console.log(`| ${kind} | ${row.join(' | ')} |`)
  }
  // The warm-up costs the same whichever string follows it.
  const cost = WARMUPS.map((warmup) =>
    median(KINDS.flatMap((kind) => cells[`${kind} ${warmup}`]!.map((t) => t.warmup)))
  )
  console.log(`| *the warm-up itself* | ${cost.join(' | ')} |\n`)
}
