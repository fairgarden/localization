import { FluentResource } from '@fluent/bundle'
import {
  Comment,
  FluentParser,
  FluentSerializer,
  GroupComment,
  Junk,
  ResourceComment,
  type Resource,
} from '@fluent/syntax'

/**
 * Parse with the tooling parser and fail on anything it could not read. The
 * runtime parser skips a broken entry without a word, so a build step is the
 * one place a typo can be caught.
 */
const parseStrict = (source: string): Resource => {
  const resource = new FluentParser({ withSpans: true }).parse(source)
  const junk = resource.body.filter((entry): entry is Junk => entry instanceof Junk)
  if (junk.length > 0) {
    const problems = junk.flatMap((entry) =>
      entry.annotations.map((annotation) => `${annotation.code}: ${annotation.message}`)
    )
    throw new SyntaxError(`Fluent syntax errors:\n  ${problems.join('\n  ')}`)
  }
  return resource
}

/**
 * Compile Fluent source to the runtime AST FluentBundle reads, as JSON, for
 * `loadResource` to turn back into a resource without parsing Fluent.
 */
export const compileResource = (source: string): string => {
  parseStrict(source)
  return JSON.stringify(new FluentResource(source).body)
}

/**
 * The same Fluent with its comments left out: what a build step could ship
 * instead of JSON, still parsed at runtime.
 */
export const stripComments = (source: string): string => {
  const resource = parseStrict(source)
  resource.body = resource.body.filter(
    (entry) =>
      !(entry instanceof Comment) &&
      !(entry instanceof GroupComment) &&
      !(entry instanceof ResourceComment)
  )
  for (const entry of resource.body) {
    if ('comment' in entry) entry.comment = null
  }
  return new FluentSerializer().serialize(resource)
}
