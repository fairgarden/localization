#!/usr/bin/env node
// fg-locale: an app's sections, their generated files and their messages.
import path from 'node:path'
import { parseArgs } from 'node:util'
import { checkTranslations, findAppDir, updateApp, type Problem } from './files.ts'
import { lintApp } from './lint.ts'

const USAGE = `Usage: fg-locale <command> [project] [options]

Commands:
  types   Write each _locales/ folder's index.ts, and a .ftl.d.ts beside each
          .ftl: the source locale's types every message as a component with
          the variables it takes. Then report what the translations lack.
  lint    Report messages kept wider than the pages that use them, whose
          chunk then loads where nothing shows them, and messages nothing uses.

project is the folder with app/ (or src/app/) and tsconfig.json (default: .).

Options:
  --source <tag>     The locale the others are translated from (default: en-US)
  --app <dir>        The app directory, if not app/ or src/app/, from the project
  --strict           types: fail while a translation lacks a message (CI)
                     lint: fail on anything it reports
  --check            types: write nothing; fail if a generated file is out of date (CI)
  --min-split <n>    lint: the bytes of source FTL worth a new _locales/ (default: 2048)
  --help             This
`

const run = (argv: string[]): number => {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      source: { type: 'string', default: 'en-US' },
      app: { type: 'string' },
      strict: { type: 'boolean', default: false },
      check: { type: 'boolean', default: false },
      'min-split': { type: 'string', default: '2048' },
      help: { type: 'boolean', default: false },
    },
  })
  const [command, project = '.'] = positionals
  if (values.help || (command !== 'types' && command !== 'lint')) {
    process.stdout.write(USAGE)
    return values.help ? 0 : 1
  }

  const minSplit = Number(values['min-split'])
  if (!/^\d+$/.test(values['min-split']) || !Number.isSafeInteger(minSplit)) {
    process.stderr.write(`--min-split takes a number of bytes, as 2048, not "${values['min-split']}"\n`)
    return 1
  }
  const root = path.resolve(project)
  // Like app/, --app is the project's.
  const appDir = values.app ? path.resolve(root, values.app) : findAppDir(root)
  if (!appDir) {
    process.stderr.write(`No app/ or src/app/ in ${root}: pass --app\n`)
    return 1
  }
  const source = values.source
  const relative = (file: string) => path.relative(process.cwd(), file)
  const print = (problems: Problem[]) => {
    for (const problem of problems) {
      const at = problem.line ? `:${problem.line}:${problem.column}` : ''
      process.stderr.write(`${problem.level}: ${relative(problem.file)}${at}: ${problem.message}\n`)
    }
  }

  // Both commands need the sections compiled, and lint needs their types.
  const app = updateApp(appDir, { source, check: command === 'types' && values.check })

  if (command === 'lint') {
    print(app.problems)
    if (app.problems.some((p) => p.level === 'error')) return 1
    const problems = lintApp({ root, appDir, sections: app.sections, source, minSplit })
    print(problems)
    if (problems.length === 0) process.stdout.write(`${app.sections.length} sections, every message where it is used\n`)
    return values.strict && problems.length > 0 ? 1 : 0
  }

  const problems = [...app.problems, ...checkTranslations(app.sections, { source, strict: values.strict })]
  for (const file of app.changed) {
    process.stdout.write(values.check ? `out of date: ${relative(file)}\n` : `wrote ${relative(file)}\n`)
  }
  for (const file of app.removed) {
    process.stdout.write(values.check ? `left over: ${relative(file)}\n` : `removed ${relative(file)}\n`)
  }
  print(problems)
  const outdated = app.changed.length + app.removed.length > 0
  const failed = problems.some((p) => p.level === 'error') || (values.check && outdated)
  if (!failed && !outdated) {
    process.stdout.write(`${app.sections.length} sections, generated files up to date\n`)
  }
  return failed ? 1 : 0
}

process.exitCode = run(process.argv.slice(2))
