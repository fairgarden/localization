// The bundler loader for `.ftl` files, run by webpack and Turbopack through
// loader.cjs. It emits the compiled locale as JSON, which the bundler makes a
// JS object in the chunk of whatever imports it: a section's index. Both
// bundlers' rules are in next.ts.
import { realpathSync } from 'node:fs'
import path from 'node:path'
import { compileLocale } from './compile.ts'
import { compileSection, sectionTypes, writeIfChanged } from './files.ts'

export interface LoaderOptions {
  /** The source locale, whose file the types come from. */
  source?: string
  /** Keep each file's `.ftl.d.ts` up to date as it compiles. */
  types?: boolean
}

/** The part of a webpack loader context this uses; Turbopack gives the same. */
export interface LoaderContext {
  resourcePath: string
  getOptions?: () => LoaderOptions
}

export default function ftlLoader(this: LoaderContext, source: string): string {
  const options = this.getOptions?.() ?? {}
  const compiled = compileLocale(source, path.relative(process.cwd(), this.resourcePath))
  if (options.types) {
    // As a file is edited in development, its section's types follow: a
    // translation that starts taking `$gender` adds it to every caller's props.
    // The file itself, not a link to it: a monolith's dev tree links each
    // file of a mounted app, and the types belong beside the original.
    const real = realpathSync(this.resourcePath)
    const dir = path.dirname(real)
    const tag = path.basename(real, '.ftl')
    const locales = compileSection(dir, new Map([[tag, compiled]]))
    const entries = new Map([...locales].map(([locale, file]) => [locale, file.entries]))
    for (const [file, contents] of sectionTypes(dir, entries, options.source ?? 'en-US')) writeIfChanged(file, contents)
  }
  return JSON.stringify(compiled.compiled)
}
