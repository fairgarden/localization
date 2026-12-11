import { componentName } from './names.ts'
import type { CompiledLocale } from './types.ts'

type Render = (id: string, displayName: string) => (props: Record<string, unknown>) => unknown

/**
 * A section's messages as components, from its source locale's ids:
 * `Locale.FundsDue` for `funds-due`, `Locale.Search.Placeholder` for its
 * attribute. A message with only attributes is an object holding them.
 * `render` makes each component, on the server or the client.
 */
export function buildMessages(source: CompiledLocale, name: string, render: Render): Record<string, unknown> {
  const messages: Record<string, unknown> = {}
  for (const [id, message] of Object.entries(source)) {
    if (id.startsWith('-')) continue
    const key = componentName(id)
    const component: Record<string, unknown> =
      message.value === false ? {} : (render(id, `${name}.${key}`) as unknown as Record<string, unknown>)
    for (const attribute of message.attributes ?? []) {
      const attributeKey = componentName(attribute)
      component[attributeKey] = render(`${id}.${attribute}`, `${name}.${key}.${attributeKey}`)
    }
    messages[key] = component
  }
  return messages
}
