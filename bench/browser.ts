// The Node benchmark in Chromium and Firefox. Cold: a fresh browser context
// per sample. Warm: one page doing the same work until it is optimized.
//
//   node bench/browser.ts [samples]
import { readFileSync, writeFileSync } from 'node:fs'
import { BROWSERS, bundle, launch, open } from './browsers.ts'
import { compile } from './compile.ts'
import { FIXTURES, file, fixtureArgs, out, type Fixture } from './fixtures.ts'
import { MODES, type FixtureArgs, type Mode, type Timing } from './measure.ts'
import { shuffle, table, type Samples } from './report.ts'

declare global {
  // Set by the bundled measure.ts.
  var measure: typeof import('./measure.ts').measure
}

const count = Number(process.argv[2] ?? 25)
compile()

const script = await bundle(
  `import { measure } from './bench/measure.ts'; globalThis.measure = measure`
)

const texts = Object.fromEntries(
  FIXTURES.flatMap((fixture) =>
    MODES.map((mode) => [`${fixture} ${mode}`, readFileSync(file(fixture, mode), 'utf8')])
  )
) as Record<`${Fixture} ${Mode}`, string>

interface Job {
  mode: Mode
  text: string
  args: FixtureArgs
}

const results: Record<string, { cold: Samples; warm: Samples; resolution: number }> = {}

for (const entry of BROWSERS) {
  const [name] = entry
  const browser = await launch(entry)

  const cold: Samples = {}
  for (let i = 0; i < count; i++) {
    for (const fixture of FIXTURES) {
      for (const mode of shuffle([...MODES])) {
        const page = await open(browser, script)
        const job: Job = { mode, text: texts[`${fixture} ${mode}`], args: fixtureArgs[fixture] }
        const timing = await page.evaluate(({ mode, text, args }) => {
          globalThis.gc?.()
          return globalThis.measure(mode, text, args, () => performance.now())
        }, job)
        ;(cold[`${fixture} ${mode}`] ??= []).push(timing)
        await page.context().close()
      }
    }
    process.stderr.write(`\r${name} cold ${i + 1}/${count}`)
  }
  process.stderr.write('\n')

  const page = await open(browser, script)
  const resolution = await page.evaluate(() => {
    // The smallest step performance.now() takes.
    let smallest = Infinity
    for (let i = 0; i < 1000; i++) {
      const a = performance.now()
      let b = performance.now()
      while (b === a) b = performance.now()
      smallest = Math.min(smallest, b - a)
    }
    return smallest
  })
  const warm: Samples = {}
  for (const fixture of FIXTURES) {
    for (const mode of MODES) {
      const job: Job = { mode, text: texts[`${fixture} ${mode}`], args: fixtureArgs[fixture] }
      warm[`${fixture} ${mode}`] = await page.evaluate(({ mode, text, args }) => {
        const run = () => globalThis.measure(mode, text, args, () => performance.now())
        for (let i = 0; i < 200; i++) run()
        return Array.from({ length: 300 }, run) as Timing[]
      }, job)
    }
  }
  await page.context().close()

  const version = browser.version()
  await browser.close()
  results[`${name} ${version}`] = { cold, warm, resolution }
}

writeFileSync(new URL('browser.json', out), JSON.stringify(results))
for (const [name, { cold, warm, resolution }] of Object.entries(results)) {
  console.log(
    `${name}, ${count} cold samples each, timer step ${(resolution * 1000).toFixed(1)}µs, milliseconds: median (p90)\n`
  )
  console.log(`Cold\n\n${table(cold, FIXTURES)}\n`)
  console.log(`Warm\n\n${table(warm, FIXTURES)}\n`)
}
