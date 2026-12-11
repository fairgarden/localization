// Cold: each sample in a fresh process (sample.ts), like fluent.js's own perf
// test, so the JIT has not warmed up. Warm: the same work repeated in this
// process until it is optimized, for a server that parses per request.
//
//   node bench/node.ts [samples]
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compile } from './compile.ts'
import { FIXTURES, file, fixtureArgs, out } from './fixtures.ts'
import { measure, MODES, type Timing } from './measure.ts'
import { shuffle, table, type Samples } from './report.ts'

const count = Number(process.argv[2] ?? 40)
const sample = fileURLToPath(new URL('sample.ts', import.meta.url))
compile()

const cold: Samples = {}
for (let i = 0; i < count; i++) {
  for (const fixture of FIXTURES) {
    for (const mode of shuffle([...MODES])) {
      const run = spawnSync(
        process.execPath,
        ['--expose-gc', '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', sample, fixture, mode],
        { encoding: 'utf8' }
      )
      if (run.status !== 0) throw new Error(run.stderr)
      ;(cold[`${fixture} ${mode}`] ??= []).push(JSON.parse(run.stdout) as Timing)
    }
  }
  process.stderr.write(`\rcold ${i + 1}/${count}`)
}
process.stderr.write('\n')

const warm: Samples = {}
for (const fixture of FIXTURES) {
  for (const mode of MODES) {
    const text = readFileSync(file(fixture, mode), 'utf8')
    const run = () => measure(mode, text, fixtureArgs[fixture], () => performance.now())
    for (let i = 0; i < 200; i++) run()
    warm[`${fixture} ${mode}`] = Array.from({ length: 500 }, run)
  }
}

writeFileSync(new URL('node.json', out), JSON.stringify({ node: process.version, cold, warm }))
console.log(`Node ${process.version}, ${count} cold samples each, milliseconds: median (p90)\n`)
console.log(`Cold\n\n${table(cold, FIXTURES)}\n`)
console.log(`Warm\n\n${table(warm, FIXTURES)}`)
