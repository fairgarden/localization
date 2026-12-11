// One first string, in a process of its own. strings.ts and intl.ts run this
// many times.
import { readFileSync } from 'node:fs'
import { firstString, type Kind, type Warmup } from './string.ts'

const [kind, warmup = 'none'] = process.argv.slice(2) as [Kind, Warmup?]
const source = readFileSync(new URL('fixtures/strings.ftl', import.meta.url), 'utf8')
globalThis.gc?.()
process.stdout.write(JSON.stringify(firstString(kind, source, () => performance.now(), warmup)))
