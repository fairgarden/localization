// The app's sections on disk: each `_locales/` folder, its generated files
// and its translations' gaps. For the CLI, the loader and the Next.js plugin;
// never bundled for a page.
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { compileLocale, FluentSyntaxError, type CompiledFile, type EntryInfo } from './compile.ts'
import { generateReexport, generateTypes } from './dts.ts'
import { LOCALES_FOLDER, sectionExportName } from './names.ts'

export interface Problem {
  level: 'error' | 'warning'
  file: string
  line?: number
  column?: number
  message: string
}

/** Write a file only when its contents change, so watchers stay quiet. */
export const writeIfChanged = (file: string, contents: string): boolean => {
  if (existsSync(file) && readFileSync(file, 'utf8') === contents) return false
  writeFileSync(file, contents)
  return true
}

/**
 * A section's type files, by path, from its locales' compiled entries: the
 * source locale's, which types every message with the variables any locale
 * uses, and each translation's, which re-exports it. None without the source.
 */
export const sectionTypes = (dir: string, locales: Map<string, EntryInfo[]>, source: string): Map<string, string> => {
  const files = new Map<string, string>()
  const sourceEntries = locales.get(source)
  if (!sourceEntries) return files
  const translations = [...locales].filter(([tag]) => tag !== source)
  files.set(path.join(dir, `${source}.ftl.d.ts`), generateTypes(sourceEntries, `${source}.ftl`, translations))
  for (const [tag] of translations) {
    files.set(path.join(dir, `${tag}.ftl.d.ts`), generateReexport(`${tag}.ftl`, `${source}.ftl`))
  }
  return files
}

/**
 * Compile a section's `.ftl` files from disk, all but those given: a loader
 * has the one it is compiling. A file that fails to compile is left out.
 */
export const compileSection = (dir: string, given = new Map<string, CompiledFile>()): Map<string, CompiledFile> => {
  // In the files' order, the one given in its place: the types say which
  // locales use a variable, and would otherwise change with whichever file
  // compiled last.
  const locales = new Map<string, CompiledFile>()
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.ftl')).sort()) {
    const tag = name.slice(0, -'.ftl'.length)
    const compiled = given.get(tag)
    if (compiled) {
      locales.set(tag, compiled)
      continue
    }
    try {
      locales.set(tag, compileLocale(readFileSync(path.join(dir, name), 'utf8'), path.join(dir, name)))
    } catch (error) {
      if (!(error instanceof FluentSyntaxError)) throw error
    }
  }
  return locales
}

/** One `_locales/` folder: the messages of the part of the app around it. */
export interface Section {
  /** The `_locales/` folder. */
  dir: string
  /** The folder it belongs to, from the app directory: `[locale]/billing`. */
  route: string
  /** What its index exports: `LocaleBilling`, and `LocaleBillingProvider`. */
  exportName: string
}

const SKIP = new Set(['node_modules'])

/** Every `_locales/` folder under the app directory, shallowest first. */
export function findSections(appDir: string): Section[] {
  const sections: Section[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || SKIP.has(entry.name)) continue
      const full = path.join(dir, entry.name)
      if (entry.name === LOCALES_FOLDER) {
        const route = path.relative(appDir, dir).split(path.sep).join('/')
        sections.push({ dir: full, route, exportName: sectionExportName(route) })
      } else {
        walk(full)
      }
    }
  }
  walk(appDir)
  const depth = (section: Section) => (section.route ? section.route.split('/').length : 0)
  return sections.sort((a, b) => depth(a) - depth(b) || a.route.localeCompare(b.route))
}

const RESERVED = new Set(['do', 'if', 'in', 'for', 'let', 'new', 'try', 'var', 'case', 'else', 'enum', 'null', 'this', 'true', 'void', 'with'])

/** A locale's import name in an index: `enUS` for `en-US`. */
const importName = (tag: string) => {
  const [first, ...rest] = tag.split(/[^A-Za-z0-9]+/)
  const name = first.toLowerCase() + rest.join('')
  return RESERVED.has(name) || /^\d/.test(name) ? `locale_${name}` : name
}

/** The part of the app a section covers, as a reader would name it: `billing/`. */
const sectionLabel = (section: Section) => {
  const where = section.route
    .split('/')
    .filter((segment) => segment && !/^[[(@]/.test(segment))
    .join('/')
  return where ? `${where}/` : 'the app'
}

const CONFIG_FILES = ['localization.ts', 'localization.tsx', 'localization.js', 'localization.mjs']

/**
 * The app's `localization.ts`, if it has one: beside its `app/` folder, at
 * the project's root or in `src/`, as Next's own `instrumentation.ts` is.
 */
export const findConfig = (appDir: string): string | undefined =>
  CONFIG_FILES.map((file) => path.join(path.dirname(appDir), file)).find((file) => existsSync(file))

/** A path to import: POSIX, without its extension. */
const importPath = (from: string, file: string) =>
  path.relative(from, file).split(path.sep).join('/').replace(/\.(tsx?|m?js)$/, '')

/** A comment, or a comma before a closing bracket, after any string, so one inside a string is left alone. */
const COMMENT = /("(?:\\.|[^"\\])*")|\/\/.*|\/\*[^]*?\*\//g
const TRAILING_COMMA = /("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g

interface Tsconfig {
  compilerOptions?: { baseUrl?: unknown; paths?: Record<string, unknown> }
}

/** A tsconfig.json, which may have comments and trailing commas; nothing from one that can't be read. */
const readTsconfig = (file: string): Tsconfig => {
  const keepStrings = (_: string, string?: string) => string ?? ''
  const json = readFileSync(file, 'utf8').replace(COMMENT, keepStrings).replace(TRAILING_COMMA, keepStrings)
  try {
    return (JSON.parse(json) as Tsconfig | null) ?? {}
  } catch {
    return {}
  }
}

/**
 * The app's root and its own name, where its tsconfig maps that name to the
 * root, `"@acme/app/*": ["./*"]`, as an app that mounts in a monolith does.
 */
const ownName = (from: string): { root: string; name: string } | undefined => {
  let root = from
  while (!existsSync(path.join(root, 'package.json'))) {
    const parent = path.dirname(root)
    if (parent === root) return undefined
    root = parent
  }
  const tsconfig = path.join(root, 'tsconfig.json')
  if (!existsSync(tsconfig)) return undefined
  const { name } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { name?: unknown }
  if (typeof name !== 'string') return undefined
  const { baseUrl, paths } = readTsconfig(tsconfig).compilerOptions ?? {}
  const mapped = paths?.[`${name}/*`]
  const target: unknown = Array.isArray(mapped) ? mapped[0] : undefined
  if (typeof target !== 'string' || !target.endsWith('/*')) return undefined
  // Paths are relative to `baseUrl`, where there is one, so `./*` may not be the root.
  const folder = path.resolve(root, typeof baseUrl === 'string' ? baseUrl : '.', target.slice(0, -1))
  return folder === path.resolve(root) ? { root, name } : undefined
}

/**
 * How an index in `dir` imports the app's `localization.ts`: by the app's own
 * name where it has one, since a monolith may mount a copy of `app/`, which a
 * path out of it would not follow; otherwise by a relative path.
 */
const configSpecifier = (dir: string, config: string) => {
  const own = ownName(path.dirname(config))
  if (own) return `${own.name}/${importPath(own.root, config)}`
  const relative = importPath(dir, config)
  return relative.startsWith('.') ? relative : `./${relative}`
}

/**
 * A section's `index.ts`: its locales imported, and its messages and
 * provider exported. With the app's `localization.ts`, its options too.
 */
export function generateIndex(section: Section, tags: string[], source: string, config?: string): string {
  const imports = tags.map((tag) => `import ${importName(tag)} from './${tag}.ftl'`).join('\n')
  const files = tags.map((tag) => (importName(tag) === tag ? tag : `'${tag}': ${importName(tag)}`))
  const own = `source: '${source}', section: '${section.route}', name: '${section.exportName}'`
  const options = config ? `{ ...config, ${own} }` : `{ ${own} }`
  const label = sectionLabel(section)
  return (
    `// Generated by @fairgarden/localization from the .ftl files beside it; do not edit.\n` +
    `// \`fg-locale types\` and the Next.js plugin keep it up to date.\n` +
    `import { createLocale } from '@fairgarden/localization/locale'\n` +
    (config ? `import config from '${configSpecifier(section.dir, config)}'\n` : '') +
    `${imports}\n\n` +
    `const locale = createLocale({ ${files.join(', ')} }, ${options})\n\n` +
    `/** The messages of ${label} as components. */\n` +
    `export const ${section.exportName} = locale.messages\n` +
    `/**\n` +
    ` * Sets the locale below it. Client components follow any provider; the\n` +
    ` * messages of ${label} in server components follow this one.\n` +
    ` */\n` +
    `export const ${section.exportName}Provider = locale.provider\n`
  )
}

export interface SectionResult {
  section: Section
  /** Each locale's compiled file, by tag; missing for a file that failed. */
  locales: Map<string, CompiledFile>
}

export interface AppResult {
  sections: SectionResult[]
  /** Files written, or with `check`, out of date. */
  changed: string[]
  /** Type files of locales that are gone: removed, or with `check`, still there. */
  removed: string[]
  problems: Problem[]
}

/**
 * Bring every section's generated files up to date: each locale's
 * `.ftl.d.ts` and the section's `index.ts`. With `check`, write nothing and
 * report what is out of date.
 */
export function updateApp(appDir: string, { source, check = false }: { source: string; check?: boolean }): AppResult {
  const result: AppResult = { sections: [], changed: [], removed: [], problems: [] }
  const update = (file: string, contents: string) => {
    const current = existsSync(file) ? readFileSync(file, 'utf8') : undefined
    if (current === contents) return
    result.changed.push(file)
    if (!check) writeFileSync(file, contents)
  }

  const config = findConfig(appDir)
  for (const section of findSections(appDir)) {
    const locales = new Map<string, CompiledFile>()
    const names = readdirSync(section.dir).filter((name) => name.endsWith('.ftl')).sort()
    const tags = names.map((name) => name.slice(0, -'.ftl'.length))
    if (!tags.includes(source)) {
      result.problems.push({
        level: 'error',
        file: path.join(section.dir, `${source}.ftl`),
        message: `Missing: a section's types and fallbacks come from its ${source}.ftl`,
      })
    }
    for (const name of names) {
      const file = path.join(section.dir, name)
      try {
        locales.set(name.slice(0, -'.ftl'.length), compileLocale(readFileSync(file, 'utf8'), file))
      } catch (error) {
        if (!(error instanceof FluentSyntaxError)) throw error
        for (const { line, column, message } of error.problems) {
          result.problems.push({ level: 'error', file, line, column, message })
        }
      }
    }
    // Once every locale is compiled: the source's types take all of theirs.
    const entries = new Map([...locales].map(([tag, compiled]) => [tag, compiled.entries]))
    for (const [file, contents] of sectionTypes(section.dir, entries, source)) update(file, contents)
    if (tags.includes(source)) {
      // The source first: it is the fallback, and the types come from it.
      const ordered = [source, ...tags.filter((tag) => tag !== source)]
      update(path.join(section.dir, 'index.ts'), generateIndex(section, ordered, source, config))
    }
    for (const name of readdirSync(section.dir).filter((n) => n.endsWith('.ftl.d.ts'))) {
      if (names.includes(name.slice(0, -'.d.ts'.length))) continue
      const typesFile = path.join(section.dir, name)
      result.removed.push(typesFile)
      if (!check) unlinkSync(typesFile)
    }
    result.sections.push({ section, locales })
  }
  return result
}

/** Each message and attribute a locale has: `search`, `search.placeholder`. */
const keysOf = ({ entries }: CompiledFile) => {
  const keys = new Set<string>()
  for (const entry of entries) {
    if (entry.kind !== 'message') continue
    if (entry.hasValue) keys.add(entry.id)
    for (const attribute of Object.keys(entry.attributes)) keys.add(`${entry.id}.${attribute}`)
  }
  return keys
}

/**
 * Compare every section's translations with its source locale, and its
 * locales with the app's. What a translation lacks falls back to the source
 * at runtime: a warning, or with `strict`, an error, as is a section without
 * a locale the app has. A message only a translation has is a warning:
 * nothing shows it, unless another of its messages references it. A
 * translation may take a variable its source does not, as French takes
 * `$gender`: the types require it of every caller, so there is nothing to
 * report.
 */
export function checkTranslations(
  sections: SectionResult[],
  { source, strict = false }: { source: string; strict?: boolean }
): Problem[] {
  const problems: Problem[] = []
  const level = strict ? 'error' : 'warning'
  const appTags = [...new Set(sections.flatMap(({ locales }) => [...locales.keys()]))].sort()

  for (const { section, locales } of sections) {
    for (const tag of appTags.filter((t) => !locales.has(t))) {
      problems.push({
        level,
        file: path.join(section.dir, `${tag}.ftl`),
        message: `Missing: the app has ${tag}, so ${section.exportName}'s messages show in ${source} there`,
      })
    }
    const sourceFile = locales.get(source)
    if (!sourceFile) continue
    const expected = keysOf(sourceFile)
    const sourceIds = new Set(sourceFile.entries.map((entry) => entry.id))
    for (const [tag, compiled] of locales) {
      if (tag === source) continue
      const file = path.join(section.dir, `${tag}.ftl`)
      const actual = keysOf(compiled)
      const missing = [...expected].filter((key) => !actual.has(key))
      if (missing.length > 0) {
        problems.push({
          level,
          file,
          message: `${missing.length} message${missing.length === 1 ? '' : 's'} not translated yet: ${missing.join(', ')}`,
        })
      }
      // A message only this translation has, which another of its own
      // references, is shown through that one: a translator's helper.
      const helpers = new Set(
        compiled.entries.flatMap((entry) => entry.references).filter((id) => !sourceIds.has(id))
      )
      for (const key of actual) {
        if (expected.has(key) || helpers.has(key.split('.')[0])) continue
        problems.push({ level: 'warning', file, message: `"${key}" is not in ${source}.ftl, so nothing shows it` })
      }
    }
  }
  return problems
}

/** The app directory beside a project's package.json: `app/`, or `src/app/`. */
export const findAppDir = (root: string): string | undefined =>
  ['app', 'src/app'].map((dir) => path.join(root, dir)).find((dir) => existsSync(dir))
