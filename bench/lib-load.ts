import type { FluentResource } from '@fluent/bundle'

/**
 * Turn `compileResource`'s JSON back into a resource for
 * `FluentBundle.addResource`, which reads nothing but its body. It never
 * touches the FluentResource class, so a bundler can leave the Fluent parser
 * out of the page.
 */
export const loadResource = (json: string): FluentResource => {
  const body = JSON.parse(json) as FluentResource['body']
  // The runtime parser gives attributes no prototype, so a reference to an
  // attribute named like an Object.prototype member finds nothing. Keep that.
  // A loop, not Object.assign, which costs Firefox ten times as much cold.
  for (const entry of body) {
    const attributes = Object.create(null) as typeof entry.attributes
    for (const name in entry.attributes) attributes[name] = entry.attributes[name]
    entry.attributes = attributes
  }
  return { body }
}
