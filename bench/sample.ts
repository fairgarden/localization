// One cold measurement, in a process of its own so nothing has been compiled
// or optimized yet: what a server or a page pays the first time it loads a
// resource. node.ts runs this many times.
import { readFileSync } from 'node:fs'
import { file, fixtureArgs, type Fixture } from './fixtures.ts'
import { measure, type Mode } from './measure.ts'

const [fixture, mode] = process.argv.slice(2) as [Fixture, Mode]
const text = readFileSync(file(fixture, mode), 'utf8')
// Start from an empty nursery, so a collection counted below is one this work
// caused, not one loading the modules left due. node.ts passes --expose-gc.
globalThis.gc?.()
process.stdout.write(
  JSON.stringify(measure(mode, text, fixtureArgs[fixture], () => performance.now()))
)
