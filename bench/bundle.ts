// What @fluent/bundle costs a page when it parses Fluent, and when it only
// loads compiled JSON and the bundler can drop the parser.
//
//   node bench/bundle.ts
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const root = fileURLToPath(new URL('..', import.meta.url))

const entries = {
  'parses Fluent': `
    import { FluentBundle, FluentResource } from '@fluent/bundle'
    export const load = (source) => {
      const bundle = new FluentBundle('en-US')
      bundle.addResource(new FluentResource(source))
      return bundle
    }`,
  'loads JSON': `
    import { FluentBundle } from '@fluent/bundle'
    import { loadResource } from './bench/lib-load.ts'
    export const load = (json) => {
      const bundle = new FluentBundle('en-US')
      bundle.addResource(loadResource(json))
      return bundle
    }`,
}

const rows: Record<string, Record<string, number | boolean>> = {}
for (const [name, contents] of Object.entries(entries)) {
  const result = await build({
    stdin: { contents, resolveDir: root, loader: 'ts', sourcefile: 'entry.ts' },
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    write: false,
  })
  const code = result.outputFiles[0].contents
  rows[name] = {
    raw: code.length,
    gzip: gzipSync(code, { level: 9 }).length,
    brotli: brotliCompressSync(code, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    }).length,
    'has the parser': Buffer.from(code).includes('Expected message value or attributes'),
  }
}
console.table(rows)
