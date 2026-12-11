import { readdirSync, statSync, watch } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { NextConfig } from 'next'
import { findAppDir, updateApp } from './files.ts'
import { LOCALES_FOLDER } from './names.ts'
import type { LoaderOptions } from './loader.ts'

export interface LocalizationOptions {
  /** The locale the others are translated from, and the types come from. Default: `en-US`. */
  source?: string
  /** The app directory, if not `app/` or `src/app/`. */
  app?: string
  /**
   * Write each section's `index.ts` and `.ftl.d.ts` files as `next dev` and
   * `next build` start, and a file's types as it changes. Default: true.
   */
  generate?: boolean
}

/** A Next.js config as a function of the phase, as next.config may export one. */
export type NextConfigFunction = (
  phase: string,
  context?: ConfigContext
) => NextConfig | Promise<NextConfig>

/**
 * What Next passes a config function, and what `@fairgarden/monolith` adds
 * when it loads a mounted app's: the app's own folders, since the process
 * runs in the monolith's.
 */
export interface ConfigContext {
  defaultConfig?: NextConfig
  mount?: { root: string; appDir: string }
}

/**
 * Where a config lists the plugins a monolith should bring along with the
 * app, so it need not refuse the options they set: the monolith applies
 * each to its own config instead.
 *
 * `@fairgarden/monolith` defines the same symbol and `MonolithPlugin` in its
 * `src/plugins.ts`; the two packages share nothing else, so a change to
 * either must be made to both.
 */
export const MONOLITH_PLUGINS = Symbol.for('@fairgarden/monolith.plugins')

export interface MonolithPlugin {
  name: string
  /** Its options: apps that use it alike share one application. */
  key: string
  /** The options it set that the app's config did not: the monolith carries these. */
  options: string[]
  /** Adds to a config what the plugin added to the app's. */
  apply: (config: NextConfig) => NextConfig
}

/**
 * The phases that write generated files: `next dev` and `next build`
 * (`next typegen` too, which loads the config as a build does). Not
 * `next start`, which may run where nothing can be written.
 */
const FTL = /\.ftl$/

const GENERATING = new Set(['phase-development-server', 'phase-production-build'])

/**
 * The app directories a process has generated the files of, for the
 * processes it starts: a build's workers load the config too, and need not
 * do it again.
 */
const GENERATED = 'FAIRGARDEN_LOCALIZATION_GENERATED'

const generatedFor = () => new Set((process.env[GENERATED] ?? '').split(path.delimiter).filter(Boolean))

/** Bring an app's generated files up to date, and say what will not build. */
const generateFor = (appDir: string, source: string) => {
  // A syntax error is the loader's to report, with the page, as it builds.
  for (const problem of updateApp(appDir, { source }).problems) {
    if (problem.level !== 'error') continue
    const at = problem.line ? `:${problem.line}:${problem.column}` : ''
    console.warn(`[@fairgarden/localization] ${path.relative(process.cwd(), problem.file)}${at}: ${problem.message}`)
  }
}

const watching = new Set<string>()

const isFolder = (file: string) => {
  try {
    const name = path.basename(file)
    return !name.startsWith('.') && name !== 'node_modules' && statSync(file).isDirectory()
  } catch {
    return false
  }
}

/**
 * In `next dev`, write the generated files again as sections, locales and
 * the app's `localization.ts` come and go. The loader keeps a file's types
 * up to date as it changes, but it sees only the `.ftl` files an index
 * already imports: a new `_locales/` folder, a new `de.ftl` or a new
 * `localization.ts` changes no index without this.
 */
const watchApp = (appDir: string, source: string) => {
  if (watching.has(appDir)) return
  watching.add(appDir)
  const warn = (error: unknown) =>
    console.warn(
      `[@fairgarden/localization] Could not update ${path.relative(process.cwd(), appDir)}'s sections ` +
        `(${(error as Error).message}); they update again with the next change.`
    )
  let timer: ReturnType<typeof setTimeout> | undefined
  // In a timer, nothing would catch a throw but the dev server's process: a
  // file an editor renamed away as it saved, or a section deleted as it was
  // read, must not take it down.
  const regenerate = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      try {
        generateFor(appDir, source)
      } catch (error) {
        warn(error)
      }
    }, 100)
    timer.unref()
  }
  // A watcher per folder, not one recursive watcher: on Linux, Node's
  // recursive one keeps the process alive whatever `unref` says.
  const watched = new Set<string>()
  const watchFolder = (dir: string) => {
    if (watched.has(dir)) return
    watched.add(dir)
    const watcher = watch(dir, (_event, name) => {
      if (!name) return
      const full = path.join(dir, name)
      // A new folder may hold a section already, written before its watcher.
      const folder = isFolder(full) && !watched.has(full)
      if (folder) {
        try {
          watchFolder(full)
        } catch {
          // Gone again before it could be read: nothing to watch.
          watched.delete(full)
        }
      }
      if (folder || name.endsWith('.ftl') || name === LOCALES_FOLDER) regenerate()
    })
    watcher.on('error', () => {
      watched.delete(dir)
      watcher.close()
    })
    watcher.unref()
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        watchFolder(path.join(dir, entry.name))
      }
    }
  }
  try {
    watchFolder(appDir)
    watch(path.dirname(appDir), (_event, name) => {
      if (name && /^localization\.(tsx?|m?js)$/.test(name)) regenerate()
    }).unref()
  } catch (error) {
    console.warn(
      `[@fairgarden/localization] Cannot watch ${path.relative(process.cwd(), appDir)} (${(error as Error).message}): ` +
        `after adding a section, a locale or localization.ts, run fg-locale types or restart next dev.`
    )
  }
}

/**
 * Teach Next.js `.ftl` files, with Turbopack and with webpack: imported, one
 * is its compiled messages. And as `next dev` or `next build` starts, bring
 * every `_locales/` folder's generated files up to date.
 *
 * It returns a config function of the phase, so it goes last, around the
 * other plugins:
 *
 * ```ts
 * export default withLocalization(withOtherPlugin(nextConfig))
 * ```
 *
 * Mounted in a monolith, the app comes with it: `@fairgarden/monolith`
 * applies the `.ftl` rule to the monolith's config, and this generates the
 * app's files in the app's own folder.
 */
export function withLocalization(
  nextConfig: NextConfig | NextConfigFunction = {},
  options: LocalizationOptions = {}
): NextConfigFunction {
  const { source = 'en-US', generate = true } = options
  const loader = fileURLToPath(new URL('../loader.cjs', import.meta.url))
  const loaderOptions = { source, types: generate } satisfies LoaderOptions
  const use = [{ loader, options: loaderOptions }]

  /** The `.ftl` rule, for both bundlers, added to a config. */
  const addRules = (config: NextConfig): NextConfig => ({
    ...config,
    turbopack: {
      ...config.turbopack,
      rules: {
        ...config.turbopack?.rules,
        '*.ftl': { loaders: use, as: '*.json' },
      },
    },
    webpack(webpackConfig, webpackContext) {
      const result = config.webpack ? config.webpack(webpackConfig, webpackContext) : webpackConfig
      // Once, though a monolith both carries this plugin and is wrapped in it.
      const rules: Record<string, unknown>[] = result.module.rules
      if (!rules.some((rule) => String(rule?.test) === String(FTL))) rules.push({ test: FTL, type: 'json', use })
      return result
    },
  })

  return async (phase, context) => {
    const config = typeof nextConfig === 'function' ? await nextConfig(phase, context) : nextConfig
    const root = context?.mount?.root ?? process.cwd()
    const appDir = options.app ? path.resolve(root, options.app) : (context?.mount?.appDir ?? findAppDir(root))
    const generated = generatedFor()
    if (generate && appDir && GENERATING.has(phase) && !generated.has(appDir)) {
      process.env[GENERATED] = [...generated, appDir].join(path.delimiter)
      generateFor(appDir, source)
      if (phase === 'phase-development-server') watchApp(appDir, source)
    }

    const plugin: MonolithPlugin = {
      name: '@fairgarden/localization',
      key: JSON.stringify(loaderOptions),
      // What the app set itself is the app's, and a monolith still refuses it.
      options: (['turbopack', 'webpack'] as const).filter((option) => config[option] === undefined),
      apply: addRules,
    }
    const carried = (config as { [MONOLITH_PLUGINS]?: MonolithPlugin[] })[MONOLITH_PLUGINS] ?? []
    return { ...addRules(config), [MONOLITH_PLUGINS]: [...carried, plugin] } as NextConfig
  }
}
