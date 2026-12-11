// How long one translated string takes, by kind of message, in Node,
// Chromium and Firefox: the first a process or page formats, the same one
// again, and the steady cost once optimized.
//
//   node bench/strings.ts [samples]
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { BROWSERS, bundle, launch, open } from './browsers.ts'
import { out } from './fixtures.ts'
import { quantile, shuffle } from './report.ts'
import { KINDS, perString, type FirstString, type Kind } from './string.ts'

declare global {
  // Set by the bundled string.ts.
  var firstString: typeof import('./string.ts').firstString
  var perString: typeof import('./string.ts').perString
}

const count = Number(process.argv[2] ?? 30)
const source = readFileSync(new URL('fixtures/strings.ftl', import.meta.url), 'utf8')
const sample = fileURLToPath(new URL('string-sample.ts', import.meta.url))

interface Result {
  cold: Partial<Record<Kind, FirstString[]>>
  warm: Partial<Record<Kind, number>>
}
const results: Record<string, Result> = {}

// Node
{
  const result: Result = { cold: {}, warm: {} }
  for (let i = 0; i < count; i++) {
    for (const kind of shuffle([...KINDS])) {
      const run = spawnSync(
        process.execPath,
        ['--expose-gc', '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', sample, kind],
        { encoding: 'utf8' }
      )
      if (run.status !== 0) throw new Error(run.stderr)
      ;(result.cold[kind] ??= []).push(JSON.parse(run.stdout) as FirstString)
    }
    process.stderr.write(`\rNode cold ${i + 1}/${count}`)
  }
  process.stderr.write('\n')
  for (const kind of KINDS) result.warm[kind] = perString(kind, source, () => performance.now())
  results[`Node ${process.version}`] = result
}

const script = await bundle(
  `import { firstString, perString } from './bench/string.ts'
   globalThis.firstString = firstString
   globalThis.perString = perString`
)

for (const entry of BROWSERS) {
  const [name] = entry
  const browser = await launch(entry)
  const result: Result = { cold: {}, warm: {} }
  for (let i = 0; i < count; i++) {
    for (const kind of shuffle([...KINDS])) {
      const page = await open(browser, script)
      const timing = await page.evaluate(
        ({ kind, source }) => {
          globalThis.gc?.()
          return globalThis.firstString(kind, source, () => performance.now())
        },
        { kind, source }
      )
      ;(result.cold[kind] ??= []).push(timing)
      await page.context().close()
    }
    process.stderr.write(`\r${name} cold ${i + 1}/${count}`)
  }
  process.stderr.write('\n')
  const page = await open(browser, script)
  for (const kind of KINDS) {
    result.warm[kind] = await page.evaluate(
      ({ kind, source }) => globalThis.perString(kind, source, () => performance.now()),
      { kind, source }
    )
  }
  await page.context().close()
  results[`${name} ${browser.version()}`] = result
  await browser.close()
}

writeFileSync(new URL('strings.json', out), JSON.stringify(results))

const ms = (value: number) => (value < 0.1 ? value.toFixed(3) : value.toFixed(2))
const median = (values: number[]) => quantile(values, 0.5)
const environments = Object.keys(results)
console.log(
  `${count} cold samples each. First and again: median milliseconds. Warm: microseconds per string.\n`
)
const head = ['kind', 'text', ...environments.flatMap((env) => [`${env} first`, 'again', 'warm µs'])]
console.log(`| ${head.join(' | ')} |\n| ${head.map(() => '---').join(' | ')} |`)
for (const kind of KINDS) {
  const text = results[environments[0]].cold[kind]![0].text.replace(/[⁨⁩]/g, '')
  const cells = environments.flatMap((env) => {
    const { cold, warm } = results[env]
    return [
      ms(median(cold[kind]!.map((t) => t.first))),
      ms(median(cold[kind]!.map((t) => t.again))),
      warm[kind]!.toFixed(2),
    ]
  })
  console.log(`| ${kind} | ${text} | ${cells.join(' | ')} |`)
}
