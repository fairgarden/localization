// fg-locale lint: are messages where their chunk loads only for the pages
// that show them? A section's messages ride in the JS of every route that
// imports it, in every locale, so a message belongs in the narrowest
// `_locales/` holding all its uses: but a new section is one more .ftl per
// locale to keep, so one is suggested only for enough messages to matter.
//
// A reference resolves only within its own file, so messages that reference
// one another move together, and a term they reference goes with them.
import { createRequire } from 'node:module'
import path from 'node:path'
import type * as TS from 'typescript'
import type { EntryInfo } from './compile.ts'
import type { Problem, Section, SectionResult } from './files.ts'
import { componentName } from './names.ts'

export interface LintOptions {
  /** The project: where tsconfig.json and the app's TypeScript are. */
  root: string
  appDir: string
  sections: SectionResult[]
  source: string
  /**
   * The least FTL, in bytes of the source locale, worth a new section of its
   * own. Moving messages into a section that exists is always suggested.
   * Default: 2048.
   */
  minSplit?: number
}

/** The files Next.js makes a route of, whose imports a page loads. */
const ROUTE_FILE =
  /^(page|layout|template|default|loading|error|global-error|not-found|forbidden|unauthorized|route)\.[jt]sx?$/

const isWithin = (child: string, parent: string) => child === parent || child.startsWith(parent + path.sep)

const commonAncestor = (dirs: string[]) => {
  const split = dirs.map((dir) => dir.split(path.sep))
  const common: string[] = []
  for (let i = 0; split.every((parts) => i < parts.length && parts[i] === split[0][i]); i++) common.push(split[0][i])
  return common.join(path.sep) || path.sep
}

const quoted = (ids: string[]) => ids.map((id) => `"${id}"`).join(', ')
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

interface SectionInfo {
  section: Section
  /** The folder the section covers: its `_locales/`'s parent. */
  owner: string
  locales: number
  /** Its source locale's messages and terms, in file order, by id. */
  entries: Map<string, EntryInfo>
  /**
   * What each entry references, in any of the section's locales: a
   * translation may reference a message its source does not, and a move
   * that left that behind would break it.
   */
  references: Map<string, Set<string>>
  /** Every id any of its locales has: a term may be a translation's alone. */
  known: Set<string>
  /** Its messages' ids, by component name. */
  components: Map<string, string>
}

/**
 * Messages that must share a file: those used, joined by the references
 * between them, either way.
 */
interface Group {
  ids: string[]
  /** The files that use any of them. */
  users: Set<string>
  /** Bytes of the source locale. */
  size: number
  /** The terms they reference, and those terms' own: each file needs its copy. */
  terms: string[]
  /** "welcome" references "product": why they go together. */
  links: string[]
}

export function lintApp({ root, appDir, sections, source, minSplit = 2048 }: LintOptions): Problem[] {
  const ts: typeof TS = createRequire(path.join(root, 'package.json'))('typescript')
  const configPath = ts.findConfigFile(root, ts.sys.fileExists, 'tsconfig.json')
  if (!configPath) throw new Error(`No tsconfig.json in ${root}: lint reads the app with TypeScript`)
  const { config } = ts.readConfigFile(configPath, ts.sys.readFile)
  const parsed = ts.parseJsonConfigFileContent(config, ts.sys, path.dirname(configPath))
  const program = ts.createProgram(parsed.fileNames, parsed.options)
  const checker = program.getTypeChecker()

  const byIndex = new Map<string, SectionInfo>()
  for (const { section, locales } of sections) {
    const compiled = locales.get(source)
    if (!compiled) continue
    const entries = new Map(compiled.entries.map((entry) => [entry.id, entry]))
    const references = new Map<string, Set<string>>()
    const known = new Set<string>()
    for (const file of locales.values()) {
      for (const entry of file.entries) {
        known.add(entry.id)
        if (!references.has(entry.id)) references.set(entry.id, new Set())
        for (const ref of entry.references) references.get(entry.id)!.add(ref)
      }
    }
    const components = new Map(
      compiled.entries.filter((entry) => entry.kind === 'message').map((entry) => [componentName(entry.id), entry.id])
    )
    byIndex.set(path.join(section.dir, 'index.ts'), {
      section,
      owner: path.dirname(section.dir),
      locales: locales.size,
      entries,
      references,
      known,
      components,
    })
  }

  const files = program
    .getSourceFiles()
    .filter((file) => !file.isDeclarationFile && !file.fileName.split(/[\\/]/).includes('node_modules'))
    .map((file) => ({ file, name: path.resolve(file.fileName) }))

  // Who imports whom, to find the routes that load a file.
  const importers = new Map<string, Set<string>>()
  for (const { file, name } of files) {
    for (const { fileName: specifier } of ts.preProcessFile(file.text, true, true).importedFiles) {
      const resolved = ts.resolveModuleName(specifier, name, parsed.options, ts.sys).resolvedModule
      if (!resolved || resolved.isExternalLibraryImport) continue
      const target = path.resolve(resolved.resolvedFileName)
      if (!importers.has(target)) importers.set(target, new Set())
      importers.get(target)!.add(name)
    }
  }
  const routes = new Map<string, Set<string>>()
  const routesOf = (file: string): Set<string> => {
    const known = routes.get(file)
    if (known) return known
    const found = new Set<string>()
    routes.set(file, found)
    const queue = [file]
    const seen = new Set(queue)
    while (queue.length > 0) {
      const current = queue.shift()!
      if (isWithin(current, appDir) && ROUTE_FILE.test(path.basename(current))) found.add(current)
      for (const importer of importers.get(current) ?? []) {
        if (seen.has(importer)) continue
        seen.add(importer)
        queue.push(importer)
      }
    }
    return found
  }

  // Which files use each message, by section index and id. `Section.Message`
  // uses one, as does destructuring it; any other use of a section, as
  // passing it on, may use any of them.
  const usages = new Map<string, Map<string, Set<string>>>()
  const use = (index: string, id: string, file: string) => {
    if (!usages.has(index)) usages.set(index, new Map())
    const users = usages.get(index)!
    if (!users.has(id)) users.set(id, new Set())
    users.get(id)!.add(file)
  }
  /** The section an identifier names, if any, with its index. */
  const sectionOf = (node: TS.Identifier): [string, SectionInfo] | undefined => {
    let symbol = ts.isShorthandPropertyAssignment(node.parent)
      ? checker.getShorthandAssignmentValueSymbol(node.parent)
      : checker.getSymbolAtLocation(node)
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
    const declaration = symbol?.declarations?.[0]
    if (!declaration) return undefined
    const index = path.resolve(declaration.getSourceFile().fileName)
    const info = byIndex.get(index)
    return info && symbol!.name === info.section.exportName ? [index, info] : undefined
  }
  for (const { file, name } of files) {
    if (byIndex.has(name)) continue
    const visit = (node: TS.Node) => {
      // Any identifier but a property's name, `x.LocaleBilling`.
      if (ts.isIdentifier(node) && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node)) {
        const found = sectionOf(node)
        if (found) {
          const [index, info] = found
          const parent = node.parent
          const named = (key: string) => {
            const id = info.components.get(key)
            if (id) use(index, id, name)
          }
          if (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent) || ts.isImportClause(parent)) {
            // The import itself; re-exports resolve to the section where they are used.
          } else if (ts.isTypeQueryNode(parent) || ts.isQualifiedName(parent)) {
            // A type: nothing loads.
          } else if (ts.isPropertyAccessExpression(parent)) {
            named(parent.name.text)
          } else if (ts.isElementAccessExpression(parent) && ts.isStringLiteralLike(parent.argumentExpression)) {
            named(parent.argumentExpression.text)
          } else if (
            ts.isVariableDeclaration(parent) &&
            parent.initializer === node &&
            ts.isObjectBindingPattern(parent.name) &&
            parent.name.elements.every((element) => !element.dotDotDotToken)
          ) {
            for (const element of parent.name.elements) {
              const key = element.propertyName ?? element.name
              if (ts.isIdentifier(key) || ts.isStringLiteralLike(key)) named(key.text)
            }
          } else {
            for (const id of info.components.values()) use(index, id, name)
          }
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(file)
  }

  const problems: Problem[] = []
  const relative = (file: string) => path.relative(root, file) || '.'
  const allSections = [...byIndex.values()]
  const loadersOf = (users: Set<string>) =>
    [...users].flatMap((user) => {
      const found = [...routesOf(user)]
      return found.length > 0 ? found : [user]
    })

  for (const [index, info] of byIndex) {
    const { section, owner, entries, references, known } = info
    const ftl = path.join(section.dir, `${source}.ftl`)
    const direct = usages.get(index) ?? new Map<string, Set<string>>()
    const messageIds = [...entries.values()].filter((e) => e.kind === 'message').map((e) => e.id)
    const refsOf = (id: string) => [...(references.get(id) ?? [])]
    const isMessage = (id: string) => entries.get(id)?.kind === 'message'

    // Used: by a file, or by a used message that references it.
    const used = new Set<string>()
    const stack = messageIds.filter((id) => direct.has(id))
    while (stack.length > 0) {
      const id = stack.pop()!
      if (used.has(id)) continue
      used.add(id)
      for (const ref of refsOf(id)) if (isMessage(ref) && !used.has(ref)) stack.push(ref)
    }
    for (const id of messageIds) {
      if (!used.has(id)) {
        problems.push({ level: 'warning', file: ftl, message: `"${id}" is used nowhere: ${section.exportName}.${componentName(id)}` })
      }
    }

    // Groups: used messages joined by their references.
    const groupOf = new Map<string, string>()
    const find = (id: string): string => {
      const parent = groupOf.get(id) ?? id
      if (parent === id) return id
      const top = find(parent)
      groupOf.set(id, top)
      return top
    }
    for (const id of used) {
      for (const ref of refsOf(id)) if (used.has(ref)) groupOf.set(find(ref), find(id))
    }
    const members = new Map<string, string[]>()
    for (const id of messageIds.filter((id) => used.has(id))) {
      members.set(find(id), [...(members.get(find(id)) ?? []), id])
    }
    const groups: Group[] = [...members.values()].map((ids) => {
      const terms = new Set<string>()
      const termStack = ids.flatMap(refsOf).filter((ref) => ref.startsWith('-'))
      while (termStack.length > 0) {
        const term = termStack.pop()!
        if (terms.has(term) || !known.has(term)) continue
        terms.add(term)
        termStack.push(...refsOf(term).filter((ref) => ref.startsWith('-')))
      }
      return {
        ids,
        users: new Set(ids.flatMap((id) => [...(direct.get(id) ?? [])])),
        size: ids.reduce((sum, id) => sum + Buffer.byteLength(entries.get(id)!.source), 0),
        terms: [...terms],
        links: ids.flatMap((id) => refsOf(id).filter((ref) => ids.includes(ref)).map((ref) => `"${id}" references "${ref}"`)),
      }
    })

    /** Why some go together, and what else to bring, moving to a section. */
    const along = (moving: Group[], into?: SectionInfo) => {
      const links = moving.flatMap((group) => group.links)
      const terms = [...new Set(moving.flatMap((group) => group.terms))].filter((term) => !into?.known.has(term))
      return (
        (links.length > 0 ? ` ${links.join(', ')}, so they move together.` : '') +
        (terms.length > 0 ? ` Copy ${terms.join(', ')} there too: a term belongs to its file.` : '')
      )
    }

    const candidates: (Group & { target: string })[] = []
    const moves = new Map<SectionInfo, Group[]>()

    for (const group of groups) {
      const target = commonAncestor(loadersOf(group.users).map((file) => path.dirname(file)))
      const them = group.ids.length === 1 ? 'it' : 'them'
      if (!isWithin(target, owner)) {
        const home = allSections
          .filter((other) => isWithin(target, other.owner))
          .sort((a, b) => b.owner.length - a.owner.length)[0]
        problems.push({
          level: 'warning',
          file: ftl,
          message:
            `${quoted(group.ids)} ${group.ids.length === 1 ? 'is' : 'are'} used outside ${relative(owner)}/, in ${[...group.users].map(relative).join(', ')}, ` +
            `so ${section.exportName}'s messages load there too. ` +
            (home
              ? `Move ${them} to ${relative(home.section.dir)}/.${along([group], home)}`
              : `Move ${them} to a _locales/ in ${relative(target)}/.${along([group])}`),
        })
        continue
      }
      if (target === owner) continue
      // Below this section: into the narrowest section that exists there,
      // whatever its size, since that adds no file.
      const into = allSections
        .filter((other) => other !== info && isWithin(other.owner, owner) && isWithin(target, other.owner))
        .sort((a, b) => b.owner.length - a.owner.length)[0]
      if (into) moves.set(into, [...(moves.get(into) ?? []), group])
      else candidates.push({ ...group, target })
    }

    for (const [into, moving] of moves) {
      const ids = moving.flatMap((group) => group.ids)
      problems.push({
        level: 'warning',
        file: ftl,
        message:
          `Only ${relative(into.owner)}/ uses ${quoted(ids)}: move ${ids.length === 1 ? 'it' : 'them'} to ${relative(into.section.dir)}/.` +
          along(moving, into),
      })
    }

    // A new section only for enough messages: deepest folders first, each
    // taking the groups no deeper one took.
    const folders = new Set<string>()
    for (const { target } of candidates) {
      for (let dir = target; dir !== owner && isWithin(dir, owner); dir = path.dirname(dir)) folders.add(dir)
    }
    const taken = new Set<(typeof candidates)[number]>()
    for (const folder of [...folders].sort((a, b) => b.length - a.length)) {
      const moving = candidates.filter((c) => !taken.has(c) && isWithin(c.target, folder))
      const ids = moving.flatMap((group) => group.ids)
      const size = moving.reduce((sum, c) => sum + c.size, 0)
      if (size < minSplit) continue
      for (const c of moving) taken.add(c)
      const them = ids.length === 1 ? 'it' : 'them'
      problems.push({
        level: 'warning',
        file: ftl,
        message:
          `Only ${relative(folder)}/ uses ${plural(ids.length, 'message')}, ${size} bytes of ${source}.ftl in each of ${info.locales} locales: ` +
          `a new ${relative(path.join(folder, '_locales'))}/ for ${them} would keep ${them} off ${section.exportName}'s other pages. ` +
          `${quoted(ids)}.${along(moving)}`,
      })
    }
  }
  return problems
}
