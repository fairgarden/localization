// withLocalization: the `.ftl` rule for both bundlers, and the generated
// files written as `next dev` or `next build` starts, never as `next start`.
import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { MONOLITH_PLUGINS, withLocalization } from '../dist/next.js'
import { makeApp } from './app.js'

const context = { defaultConfig: {} }

test('generates the sections’ files in dev and build, once per process tree, and never in start', async () => {
  const app = makeApp('plugin')
  const index = `${app}app/[locale]/billing/_locales/index.ts`
  const config = withLocalization({ reactStrictMode: true }, { app: `${app}app` })
  delete process.env.FAIRGARDEN_LOCALIZATION_GENERATED

  const served = await config('phase-production-server', context)
  assert.equal(existsSync(index), false)
  assert.equal(served.reactStrictMode, true)
  assert.equal(served.turbopack.rules['*.ftl'].as, '*.json')

  await config('phase-production-build', context)
  assert.equal(existsSync(index), true)
  // A build's workers load the config again, with the parent's environment.
  rmSync(index)
  await config('phase-production-build', context)
  assert.equal(existsSync(index), false)
  delete process.env.FAIRGARDEN_LOCALIZATION_GENERATED
  await config('phase-development-server', context)
  assert.equal(existsSync(index), true)
})

test('takes a config function of the phase, and keeps its webpack config', async () => {
  const config = withLocalization(
    (phase) => ({ env: { phase }, webpack: (webpackConfig) => ({ ...webpackConfig, seen: true }) }),
    { generate: false }
  )
  const result = await config('phase-development-server', context)
  assert.equal(result.env.phase, 'phase-development-server')
  const webpack = result.webpack({ module: { rules: [] } }, {})
  assert.equal(webpack.seen, true)
  assert.deepEqual(webpack.module.rules.map((rule) => [String(rule.test), rule.type]), [['/\\.ftl$/', 'json']])
})

test('mounted in a monolith, generates in the app’s own folder, and lists itself for the monolith to carry', async () => {
  const app = makeApp('mounted')
  delete process.env.FAIRGARDEN_LOCALIZATION_GENERATED
  const config = withLocalization({ rewrites: async () => [] })
  // The monolith loads the app's config from its own folder.
  const result = await config('phase-production-build', {
    defaultConfig: {},
    mount: { root: app, appDir: `${app}app` },
  })
  assert.equal(existsSync(`${app}app/[locale]/billing/_locales/index.ts`), true)
  const [plugin] = result[MONOLITH_PLUGINS]
  assert.equal(plugin.name, '@fairgarden/localization')
  assert.deepEqual(plugin.options, ['turbopack', 'webpack'])
  // Applied to the monolith's config, it adds the same rule, and only once.
  const monolith = plugin.apply(plugin.apply({ reactStrictMode: true }))
  assert.equal(monolith.reactStrictMode, true)
  assert.deepEqual(Object.keys(monolith.turbopack.rules), ['*.ftl'])
  const rules = monolith.webpack({ module: { rules: [] } }, {}).module.rules
  assert.equal(rules.length, 1)
  // What the app set itself is not the plugin's to carry.
  const own = await withLocalization({ turbopack: { root: app } }, { generate: false })('phase-production-build', context)
  assert.deepEqual(own[MONOLITH_PLUGINS][0].options, ['webpack'])
})

test('a section’s index passes it the app’s localization.ts', async () => {
  const app = makeApp('configured')
  writeFileSync(`${app}localization.ts`, "export default { timeZone: 'Europe/Paris' }\n")
  delete process.env.FAIRGARDEN_LOCALIZATION_GENERATED
  await withLocalization({}, { app: `${app}app` })('phase-production-build', context)
  const index = readFileSync(`${app}app/[locale]/billing/_locales/index.ts`, 'utf8')
  assert.match(index, /^import config from '\.\.\/\.\.\/\.\.\/\.\.\/localization'$/m)
  assert.match(index, /createLocale\(\{ 'en-US': enUS, fr \}, \{ \.\.\.config, source: 'en-US', section: '\[locale\]\/billing', name: 'LocaleBilling' \}\)/)
})

test('imports localization.ts by the app’s own name where its tsconfig maps it, so a mounted copy of app/ finds it', async () => {
  const app = makeApp('named')
  writeFileSync(`${app}localization.ts`, 'export default {}\n')
  writeFileSync(`${app}package.json`, '{ "name": "@acme/app" }\n')
  const index = () => readFileSync(`${app}app/[locale]/billing/_locales/index.ts`, 'utf8')
  const generate = async () => {
    delete process.env.FAIRGARDEN_LOCALIZATION_GENERATED
    await withLocalization({}, { app: `${app}app` })('phase-production-build', context)
  }
  // A name alone resolves nowhere.
  writeFileSync(`${app}tsconfig.json`, '{ "compilerOptions": { "paths": { "@/*": ["./*"] } } }\n')
  await generate()
  assert.match(index(), /^import config from '\.\.\/\.\.\/\.\.\/\.\.\/localization'$/m)
  writeFileSync(
    `${app}tsconfig.json`,
    '{\n  // Its own name.\n  "compilerOptions": { "paths": { "@acme/app/*": [\n    "./*",\n  ] } },\n}\n'
  )
  await generate()
  assert.match(index(), /^import config from '@acme\/app\/localization'$/m)
  // A mapping that isn't there, or isn't to the root, would resolve nowhere.
  for (const compilerOptions of [
    '{ /* "@acme/app/*": ["./*"] */ "paths": { "@/*": ["./*"] } }',
    '{\n  "paths": {\n    // "@acme/app/*": ["./*"],\n    "@/*": ["./*"]\n  }\n}',
    '{ "baseUrl": "src", "paths": { "@acme/app/*": ["./*"] } }',
    '{ "paths": { "@acme/app/*": ["./lib/*"] } }',
  ]) {
    writeFileSync(`${app}tsconfig.json`, `{ "compilerOptions": ${compilerOptions} }\n`)
    await generate()
    assert.match(index(), /^import config from '\.\.\/\.\.\/\.\.\/\.\.\/localization'$/m, compilerOptions)
  }
  writeFileSync(`${app}tsconfig.json`, '{ "compilerOptions": { "baseUrl": "src", "paths": { "@acme/app/*": ["../*"] } } }\n')
  await generate()
  assert.match(index(), /^import config from '@acme\/app\/localization'$/m)
})

/** Wait for a file, as a watcher writes it. */
const appears = async (file) => {
  for (let tries = 0; tries < 50 && !existsSync(file); tries++) await new Promise((done) => setTimeout(done, 100))
  return existsSync(file)
}

test('in next dev, writes an index again as a section, a locale or localization.ts comes along', async () => {
  const app = makeApp('watched')
  delete process.env.FAIRGARDEN_LOCALIZATION_GENERATED
  await withLocalization({}, { app: `${app}app` })('phase-development-server', context)
  // A new section.
  mkdirSync(`${app}app/[locale]/garden/_locales`, { recursive: true })
  writeFileSync(`${app}app/[locale]/garden/_locales/en-US.ftl`, 'plots = Plots\n')
  assert.equal(await appears(`${app}app/[locale]/garden/_locales/index.ts`), true)
  // A new locale in a section that has an index.
  const billing = `${app}app/[locale]/billing/_locales/index.ts`
  writeFileSync(`${app}app/[locale]/billing/_locales/de.ftl`, 'funds-due = Sie schulden { $total } plus { $tax } Steuer.\n')
  for (let tries = 0; tries < 50 && !readFileSync(billing, 'utf8').includes('./de.ftl'); tries++) {
    await new Promise((done) => setTimeout(done, 100))
  }
  assert.match(readFileSync(billing, 'utf8'), /import de from '\.\/de\.ftl'/)
  // The app's options.
  writeFileSync(`${app}localization.ts`, "export default { timeZone: 'UTC' }\n")
  for (let tries = 0; tries < 50 && !readFileSync(billing, 'utf8').includes('...config'); tries++) {
    await new Promise((done) => setTimeout(done, 100))
  }
  assert.match(readFileSync(billing, 'utf8'), /\{ \.\.\.config, source/)
})

test('in next dev, a section it cannot read is a warning, not a crash', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const app = makeApp('unreadable')
  delete process.env.FAIRGARDEN_LOCALIZATION_GENERATED
  await withLocalization({}, { app: `${app}app` })('phase-development-server', context)
  // Deleted whole as the watcher reads it.
  mkdirSync(`${app}app/[locale]/gone/_locales`, { recursive: true })
  writeFileSync(`${app}app/[locale]/gone/_locales/en-US.ftl`, 'gone = Gone\n')
  rmSync(`${app}app/[locale]/gone`, { recursive: true })
  // A file the server may not read.
  const locked = `${app}app/[locale]/billing/_locales/de.ftl`
  writeFileSync(locked, 'funds-due = { $total } { $tax }\n')
  if (process.getuid?.() === 0) return
  chmodSync(locked, 0)
  for (let tries = 0; tries < 50 && !warn.mock.calls.some((call) => /EACCES/.test(call.arguments[0])); tries++) {
    await new Promise((done) => setTimeout(done, 100))
  }
  chmodSync(locked, 0o644)
  assert.ok(warn.mock.calls.some((call) => /Could not update .*EACCES.*they update again with the next change/.test(call.arguments[0])))
})
