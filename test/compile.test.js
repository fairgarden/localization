import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compileLocale, FluentSyntaxError } from '../dist/index.js'

const english = readFileSync(new URL('fixtures/en-US.ftl', import.meta.url), 'utf8')

/** What a plain placeable, `{ $x }`, takes: anything Fluent formats. */
const PLAIN = 'string | number | NumberValue | Date | DateValue'

/** What the type generator and the checks know of one entry. */
const entryOf = (source, id) => compileLocale(source).entries.find((entry) => entry.id === id)

test('compiles each message and term to its runtime AST as JSON', () => {
  const { compiled } = compileLocale(english, 'en-US.ftl')
  assert.deepEqual(Object.keys(compiled), [
    '-brand',
    'hello',
    'funds-due',
    'emails',
    'welcome',
    'search',
    'only-english',
  ])
  assert.deepEqual(JSON.parse(compiled['only-english'].ast), { value: 'Only in English', attributes: {} })
  assert.deepEqual(JSON.parse(compiled.search.ast).attributes.placeholder, [
    'Search ',
    { type: 'term', name: 'brand', attr: null, args: [] },
  ])
})

test('a page gets the AST and the attribute names, without types or comments', () => {
  const { compiled } = compileLocale(english)
  assert.deepEqual(Object.keys(compiled.hello), ['ast'])
  assert.deepEqual(compiled.search, {
    ast: compiled.search.ast,
    attributes: ['placeholder', 'aria-label'],
    value: false,
  })
  assert.deepEqual(Object.keys(compiled['-brand']), ['ast'])
  assert.doesNotMatch(JSON.stringify(compiled), /Who is signed in/)
})

test('types each variable from its comment, else from how the message uses it', () => {
  assert.deepEqual(entryOf(english, 'hello').props, {
    name: { type: 'string', required: true, description: 'Who is signed in.' },
  })
  // NUMBER() makes a number, which may bring its own options; a plain
  // placeable takes anything Fluent formats, a currency or a date included.
  assert.deepEqual(entryOf(english, 'funds-due').props, {
    tax: { type: PLAIN, required: true },
    total: { type: 'number | NumberValue', required: true },
  })
  // Plural categories select on a number.
  assert.equal(entryOf(english, 'emails').props.count.type, 'number | NumberValue')
})

test('suggests a string select’s keys, and types dates', () => {
  const source =
    'pronoun = { $gender ->\n    [male] his\n    [female] her\n   *[other] their\n  }\nseen = Seen { DATETIME($when) }\n' +
    '# $at (Date) - When.\nat = At { $at }\n'
  assert.equal(entryOf(source, 'pronoun').props.gender.type, "'male' | 'female' | 'other' | (string & {})")
  assert.equal(entryOf(source, 'seen').props.when.type, 'Date | number | DateValue')
  assert.equal(entryOf(source, 'at').props.at.type, 'Date | DateValue')
})

test('a message takes the variables of the messages it references, with their docs', () => {
  assert.deepEqual(entryOf(english, 'welcome').props, entryOf(english, 'hello').props)
})

test('an attribute that references its own message’s value takes its variables', () => {
  const source = 'seed-packet = A packet of { $kind }\n    .title = About { seed-packet }\n'
  assert.deepEqual(entryOf(source, 'seed-packet').attributes.title, {
    kind: { type: PLAIN, required: true },
  })
})

test('lists every attribute with its own variables, and marks a message with none but those', () => {
  const search = entryOf(english, 'search')
  assert.deepEqual(search.props, {})
  assert.deepEqual(search.attributes, {
    placeholder: {},
    'aria-label': { query: { type: PLAIN, required: true } },
  })
  assert.equal(search.hasValue, false)
  assert.equal(entryOf(english, 'hello').hasValue, true)
})

test('lists what each entry references, which must share its file', () => {
  assert.deepEqual(entryOf(english, 'welcome').references, ['hello', '-brand'])
  assert.deepEqual(entryOf(english, 'search').references, ['-brand'])
  assert.deepEqual(entryOf(english, 'hello').references, [])
  assert.deepEqual(entryOf('-a = { -b }\n-b = B\n', '-a').references, ['-b'])
})

test('refuses a reference to anything the file does not have', () => {
  const problems = (source) => {
    try {
      compileLocale(source, 'en-US.ftl')
    } catch (error) {
      assert.ok(error instanceof FluentSyntaxError)
      return error.problems.map((p) => `${p.line}:${p.column} ${p.message}`)
    }
    assert.fail('compiled')
  }
  assert.deepEqual(problems('-brand = FairGarden\nuses-missing = { -brnad } and { nope }\n'), [
    '2:18 Message "uses-missing" references term "-brnad", which this file does not have. A reference resolves only within its own file.',
    '2:33 Message "uses-missing" references message "nope", which this file does not have. A reference resolves only within its own file.',
  ])
  assert.deepEqual(problems('a = A\n    .x = X\nb = { a.y }\n'), [
    '3:7 Message "b" references "a.y", but "a" has no attribute .y.',
  ])
  assert.deepEqual(problems('a =\n    .x = X\nb = { a }\n'), [
    '3:7 Message "b" references "a", which has only attributes: reference one, as { a.x }.',
  ])
  // In a term, in a selector, in a function's argument.
  assert.match(problems('-t = { -u }\n').join(), /Term "-t" references term "-u"/)
  assert.match(problems('-t = T\n    .g = m\na = { -t.h ->\n   *[m] M\n  }\n').join(), /"-t\.h", but "-t" has no attribute \.h/)
  assert.match(problems('a = { NUMBER(nope) }\n').join(), /references message "nope"/)
})

test('refuses two ids that would be the same component', () => {
  assert.throws(() => compileLocale('funds-due = A\nfunds_due = B\n'), /"funds_due" and "funds-due" would both be the component FundsDue/)
  assert.throws(() => compileLocale('a = A\n    .x-y = 1\n    .xY = 2\n'), /"a\.xY" and "a\.x-y" would both be the component A\.XY/)
})

test('reports syntax errors with their line and column, which the runtime parser skips', () => {
  assert.throws(
    () => compileLocale('ok = fine\n= no id\nalso = fine\n', 'fr.ftl'),
    (error) =>
      error instanceof FluentSyntaxError &&
      error.problems.length === 1 &&
      error.problems[0].line === 2 &&
      error.message.includes('fr.ftl:2:1 Expected an entry start')
  )
})

test('refuses a variable named like a prop the component keeps, and takes any other', () => {
  assert.throws(() => compileLocale('hi = Hi, { $key }\n'), /\$key, a prop the component keeps.*Rename it/)
  assert.throws(() => compileLocale('hi = Hi, { $ref }\n'), /\$ref/)
  assert.throws(() => compileLocale('hi = Hi, { $children }\n'), /\$children/)
  assert.doesNotThrow(() => compileLocale('hi = Hi, { $name }\n'))
  // A term cannot see variables, so it cannot clash.
  assert.doesNotThrow(() => compileLocale('-t = { $key }\nhi = { -t }\n'))
})

test('a String a select chooses on keeps its keys', () => {
  const entry = entryOf(
    '# Variables:\n#   $gender (String) - Who.\nsigned-in = { $gender ->\n    [female] Connectée\n   *[other] Connecté\n  }\n',
    'signed-in'
  )
  assert.deepEqual(entry.props.gender, {
    type: "'female' | 'other' | (string & {})",
    required: true,
    description: 'Who.',
  })
})

test('refuses an id defined twice, which Fluent would take only the first of', () => {
  assert.throws(
    () => compileLocale('hello = First\nhello = Second\n-brand = A\n-brand = B\n', 'en-US.ftl'),
    (error) =>
      error instanceof FluentSyntaxError &&
      error.problems.map((p) => `${p.line}:${p.column} ${p.message}`).join('\n') ===
        '2:1 "hello" is defined twice, first on line 1. Fluent keeps the first and drops this one.\n' +
          '4:1 "-brand" is defined twice, first on line 3. Fluent keeps the first and drops this one.'
  )
  // A message and a term may share a name: `-brand` is not `brand`.
  assert.doesNotThrow(() => compileLocale('brand = B\n-brand = A\n'))
})
