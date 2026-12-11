import { FluentResource } from '@fluent/bundle'
import {
  Attribute,
  FluentParser,
  FunctionReference,
  Junk,
  Message,
  MessageReference,
  NumberLiteral,
  Pattern,
  Placeable,
  SelectExpression,
  Term,
  TermReference,
  VariableReference,
  type Expression,
} from '@fluent/syntax'
import { componentName } from './names.ts'
import type { CompiledLocale, CompiledMessage, PropInfo } from './types.ts'

/** A `.ftl` file Fluent cannot read, with where each problem is. */
export class FluentSyntaxError extends SyntaxError {
  constructor(
    readonly file: string,
    readonly problems: { line: number; column: number; message: string }[]
  ) {
    super(
      `${file} has Fluent syntax errors:\n` +
        problems.map((p) => `  ${file}:${p.line}:${p.column} ${p.message}`).join('\n')
    )
    this.name = 'FluentSyntaxError'
  }
}

/**
 * Props no message may take as a variable: React keeps `key` and `ref` for
 * itself, so `<Locale.Hello key="…" />` never reaches the message, and
 * `children` is a message's render prop, `{(text) => …}`.
 */
export const RESERVED_VARIABLES = ['key', 'ref', 'children']

/** One message or term, as the type generator and the checks see it. */
export interface EntryInfo {
  /** As written in the file; a term's starts with `-`. */
  id: string
  kind: 'message' | 'term'
  /** Its comment, without the `#`s. */
  comment?: string
  /** The message as written, from its id to its last attribute. */
  source: string
  /** Whether it has a value, rather than only attributes. */
  hasValue: boolean
  /** The variables its value takes. */
  props: Record<string, PropInfo>
  /** The variables each attribute takes; every attribute is here. */
  attributes: Record<string, Record<string, PropInfo>>
  /**
   * The messages and terms its value and attributes reference, by id
   * (`hello`, `-brand`): they must be in the same file, since a reference
   * resolves only within its own.
   */
  references: string[]
}

export interface CompiledFile {
  compiled: CompiledLocale
  entries: EntryInfo[]
}

const PLURAL_CATEGORIES = new Set(['zero', 'one', 'two', 'few', 'many', 'other'])

/** What one use of a variable says about its type. */
type Hint = 'number' | 'date' | { keys: string[] }

interface Reference {
  kind: 'message' | 'term'
  /** Without a term's `-`. */
  id: string
  attribute?: string
  /** Where it is in the source, for a problem's line and column. */
  offset: number
}

interface Usage {
  vars: Map<string, Hint[]>
  refs: Reference[]
}

const hint = (usage: Usage, name: string, value?: Hint) => {
  const hints = usage.vars.get(name) ?? []
  if (value) hints.push(value)
  usage.vars.set(name, hints)
}

function walkPattern(pattern: Pattern | null, usage: Usage) {
  for (const element of pattern?.elements ?? []) {
    if (element instanceof Placeable) walkExpression(element.expression, usage)
  }
}

function walkExpression(expression: Expression | Placeable, usage: Usage) {
  if (expression instanceof Placeable) {
    walkExpression(expression.expression, usage)
  } else if (expression instanceof VariableReference) {
    hint(usage, expression.id.name)
  } else if (expression instanceof FunctionReference) {
    const kind =
      expression.id.name === 'NUMBER' ? 'number' : expression.id.name === 'DATETIME' ? 'date' : undefined
    for (const argument of expression.arguments.positional) {
      if (argument instanceof VariableReference) hint(usage, argument.id.name, kind)
      else walkExpression(argument, usage)
    }
  } else if (expression instanceof MessageReference || expression instanceof TermReference) {
    usage.refs.push({
      kind: expression instanceof TermReference ? 'term' : 'message',
      id: expression.id.name,
      attribute: expression.attribute?.name,
      offset: expression.span?.start ?? 0,
    })
  } else if (expression instanceof SelectExpression) {
    if (expression.selector instanceof VariableReference) {
      const keys = expression.variants.map((variant) =>
        variant.key instanceof NumberLiteral ? undefined : variant.key.name
      )
      const plural = keys.every((key) => key === undefined || PLURAL_CATEGORIES.has(key))
      hint(
        usage,
        expression.selector.id.name,
        plural ? 'number' : { keys: keys.filter((key) => key !== undefined) }
      )
    } else {
      walkExpression(expression.selector, usage)
    }
    for (const variant of expression.variants) walkPattern(variant.value, usage)
  }
  // A term reference's arguments are literals, and a term cannot see the
  // message's variables, so it adds none.
}

const usageOf = (pattern: Pattern | null): Usage => {
  const usage: Usage = { vars: new Map(), refs: [] }
  walkPattern(pattern, usage)
  return usage
}

// A number or a date may come with the options code chooses, as a
// NumberValue (`{ value: 56.78, currency: 'EUR' }`) or a DateValue
// (`{ value: date, timeZone: 'Europe/Paris' }`).
const NUMBER_TYPE = 'number | NumberValue'
const DATE_TYPE = 'Date | DateValue'

const TYPE_NAMES: Record<string, string> = {
  string: 'string',
  number: NUMBER_TYPE,
  date: DATE_TYPE,
  datetime: DATE_TYPE,
}

/**
 * Variables a comment documents, in Fluent's convention:
 *
 * ```ftl
 * # Variables:
 * #   $total (Number) - The amount due, before tax.
 * ```
 */
function documentedVariables(comment: string | undefined) {
  const documented = new Map<string, { type?: string; description?: string }>()
  for (const line of comment?.split('\n') ?? []) {
    const match = /^\s*\$([a-zA-Z][\w-]*)\s*(?:\(([^)]*)\))?\s*(?:[-–—:]\s*)?(.*)$/.exec(line)
    if (!match) continue
    const [, name, typeName, description] = match
    documented.set(name, {
      type: typeName ? TYPE_NAMES[typeName.trim().toLowerCase()] : undefined,
      description: description.trim() || undefined,
    })
  }
  return documented
}

/**
 * What a plain placeable, `{ $x }`, takes: anything Fluent formats, a number
 * or a date with the options code chooses included.
 */
export const UNCONSTRAINED = 'string | number | NumberValue | Date | DateValue'

const typeFromHints = (hints: Hint[]): string => {
  const keys = [...new Set(hints.flatMap((h) => (typeof h === 'object' ? h.keys : [])))]
  const number = hints.includes('number')
  const date = hints.includes('date')
  const parts: string[] = []
  if (keys.length > 0) parts.push(...keys.map((key) => `'${key}'`))
  if (number) parts.push(NUMBER_TYPE)
  // DATETIME() takes a timestamp too.
  if (date) parts.push(number ? DATE_TYPE : `Date | number | DateValue`)
  if (parts.length === 0) return UNCONSTRAINED
  // A select falls back to its default variant for any other string, so the
  // keys are suggestions rather than the only strings allowed.
  if (keys.length > 0) parts.push('(string & {})')
  return parts.join(' | ')
}

/** A 1-based line and column, for an offset into the source. */
const position = (source: string, offset: number) => {
  const before = source.slice(0, offset).split('\n')
  return { line: before.length, column: before[before.length - 1].length + 1 }
}

/**
 * Compile a `.ftl` file: every message and term, with its runtime AST as
 * JSON, and what the types and checks need to know of it. Throws a
 * {@link FluentSyntaxError} for anything Fluent cannot read, which the
 * runtime parser would skip without a word, and for a reference to anything
 * the file does not have, which would show as `{-brnad}`.
 */
export function compileLocale(source: string, file = 'messages.ftl'): CompiledFile {
  const resource = new FluentParser({ withSpans: true }).parse(source)
  const problems = resource.body
    .filter((entry): entry is Junk => entry instanceof Junk)
    .flatMap((junk) =>
      junk.annotations.map((annotation) => ({
        ...position(source, annotation.span?.start ?? junk.span?.start ?? 0),
        message: annotation.message,
      }))
    )
  const problem = (offset: number, message: string) => problems.push({ ...position(source, offset), message })

  const entries = resource.body.filter(
    (entry): entry is Message | Term => entry instanceof Message || entry instanceof Term
  )
  // An id defined twice is a mistake Fluent reports and survives, keeping the
  // first: so the second is the one to point at.
  const messages = new Map<string, Message>()
  const terms = new Map<string, Term>()
  for (const entry of entries) {
    const byId: Map<string, Message | Term> = entry instanceof Term ? terms : messages
    const first = byId.get(entry.id.name)
    if (first) {
      const shown = `${entry instanceof Term ? '-' : ''}${entry.id.name}`
      const { line } = position(source, first.span?.start ?? 0)
      problem(entry.span?.start ?? 0, `"${shown}" is defined twice, first on line ${line}. Fluent keeps the first and drops this one.`)
    } else {
      byId.set(entry.id.name, entry)
    }
  }
  const patternsOf = (entry: Message | Term) => [entry.value, ...entry.attributes.map((a) => a.value)]

  for (const entry of entries) {
    const label = entry instanceof Term ? `Term "-${entry.id.name}"` : `Message "${entry.id.name}"`
    for (const pattern of patternsOf(entry)) {
      const usage = usageOf(pattern)
      if (entry instanceof Message) {
        for (const name of RESERVED_VARIABLES.filter((reserved) => usage.vars.has(reserved))) {
          problem(
            entry.span?.start ?? 0,
            `${label} uses $${name}, a prop the component keeps for itself. Rename it, as $item-${name} for instance.`
          )
        }
      }
      // A reference resolves only within its own file, so one this file
      // cannot resolve is always a mistake.
      for (const ref of usage.refs) {
        const shown = `${ref.kind === 'term' ? '-' : ''}${ref.id}`
        const target = ref.kind === 'term' ? terms.get(ref.id) : messages.get(ref.id)
        if (!target) {
          problem(
            ref.offset,
            `${label} references ${ref.kind} "${shown}", which this file does not have. ` +
              `A reference resolves only within its own file.`
          )
        } else if (ref.attribute !== undefined && !target.attributes.some((a) => a.id.name === ref.attribute)) {
          problem(ref.offset, `${label} references "${shown}.${ref.attribute}", but "${shown}" has no attribute .${ref.attribute}.`)
        } else if (ref.attribute === undefined && target.value === null) {
          problem(
            ref.offset,
            `${label} references "${shown}", which has only attributes: reference one, as { ${shown}.${target.attributes[0].id.name} }.`
          )
        }
      }
    }
  }

  // Each message is a component, `<Locale.FundsDue />`, and each attribute one
  // on it, so two ids that make the same name would be one component.
  const claimed = new Map<string, string>()
  const claim = (name: string, id: string, offset: number) => {
    const other = claimed.get(name)
    if (other === undefined) {
      claimed.set(name, id)
      return
    }
    problem(offset, `"${id}" and "${other}" would both be the component ${name}. Rename one.`)
  }
  for (const entry of messages.values()) {
    const name = componentName(entry.id.name)
    claim(name, entry.id.name, entry.span?.start ?? 0)
    for (const attribute of entry.attributes) {
      claim(
        `${name}.${componentName(attribute.id.name)}`,
        `${entry.id.name}.${attribute.id.name}`,
        attribute.span?.start ?? 0
      )
    }
  }
  if (problems.length > 0) {
    throw new FluentSyntaxError(file, problems.sort((a, b) => a.line - b.line || a.column - b.column))
  }

  // Every variable a pattern takes, through the messages it references: they
  // are formatted with the same arguments.
  const collect = (
    pattern: Pattern | null,
    seen: Set<string>,
    into: Map<string, { hints: Hint[]; docs: ReturnType<typeof documentedVariables> }[]>,
    docs: ReturnType<typeof documentedVariables>
  ) => {
    const usage = usageOf(pattern)
    for (const [name, hints] of usage.vars) {
      into.set(name, [...(into.get(name) ?? []), { hints, docs }])
    }
    for (const ref of usage.refs) {
      if (ref.kind !== 'message') continue
      const key = `${ref.id}.${ref.attribute ?? ''}`
      const target = messages.get(ref.id)
      if (!target || seen.has(key)) continue
      seen.add(key)
      const targetPattern = ref.attribute
        ? (target.attributes.find((a) => a.id.name === ref.attribute)?.value ?? null)
        : target.value
      collect(targetPattern, seen, into, documentedVariables(target.comment?.content))
    }
  }

  /** The props of a message's value, or with `attribute`, of that attribute. */
  const propsOf = (entry: Message, attribute?: Attribute): Record<string, PropInfo> => {
    const found = new Map<string, { hints: Hint[]; docs: ReturnType<typeof documentedVariables> }[]>()
    // Seen: the pattern being walked, so an attribute that references its own
    // message's value, `.title = About { seed-packet }`, still takes its variables.
    const seen = new Set([`${entry.id.name}.${attribute?.id.name ?? ''}`])
    collect(attribute ? attribute.value : entry.value, seen, found, documentedVariables(entry.comment?.content))
    const props: Record<string, PropInfo> = {}
    for (const name of [...found.keys()].sort()) {
      const uses = found.get(name)!
      const doc = uses.map((use) => use.docs.get(name)).find((d) => d !== undefined)
      const inferred = typeFromHints(uses.flatMap((use) => use.hints))
      // A comment's type wins, but a String a select chooses on keeps the
      // select's keys: still any string, and the editor suggests them.
      const keys = inferred.endsWith('(string & {})') && !inferred.includes('number')
      props[name] = {
        type: doc?.type === 'string' && keys ? inferred : (doc?.type ?? inferred),
        required: true,
        ...(doc?.description ? { description: doc.description } : {}),
      }
    }
    return props
  }

  const runtime = new Map(new FluentResource(source).body.map((entry) => [entry.id, entry]))
  const compiled: CompiledLocale = {}
  const infos: EntryInfo[] = []

  for (const entry of entries) {
    const id = entry instanceof Term ? `-${entry.id.name}` : entry.id.name
    const parsed = runtime.get(id)
    if (!parsed) continue
    const message = entry instanceof Message ? entry : undefined
    const attributeNames = entry.attributes.map((attribute) => attribute.id.name)
    // What a page needs: the AST, and for a message, the attribute names it
    // makes components of without parsing it. Types and comments stay here.
    compiled[id] = {
      ast: JSON.stringify({ value: parsed.value, attributes: parsed.attributes }),
      ...(message && attributeNames.length > 0 ? { attributes: attributeNames } : {}),
      ...(message && entry.value === null ? { value: false as const } : {}),
    } satisfies CompiledMessage
    const references = new Set(
      patternsOf(entry).flatMap((pattern) =>
        usageOf(pattern).refs.map((ref) => (ref.kind === 'term' ? `-${ref.id}` : ref.id))
      )
    )
    references.delete(id)
    infos.push({
      id,
      kind: message ? 'message' : 'term',
      comment: entry.comment?.content,
      source: source.slice(entry.id.span?.start ?? 0, entry.span?.end ?? 0).trimEnd(),
      hasValue: entry.value !== null,
      props: message ? propsOf(message) : {},
      attributes: Object.fromEntries(
        entry.attributes.map((attribute) => [attribute.id.name, message ? propsOf(message, attribute) : {}])
      ),
      references: [...references],
    })
  }

  return { compiled, entries: infos }
}
