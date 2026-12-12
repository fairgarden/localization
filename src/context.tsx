'use client'

import { createContext, use, useMemo, type ReactNode } from 'react'
import type { Args } from './format.ts'
import type { CompiledLocale } from './types.ts'

type Format = typeof import('./format.ts')

/** A section's messages in one locale, as its provider sends them. */
export interface SectionMessages {
  /** Their locale: the provider's, or the section's source, if it lacks that. */
  locale: string
  messages: CompiledLocale
  /** The section's own option, whichever provider is above its messages. */
  useIsolating?: boolean | 'rtl'
}

export interface LocaleContextValue {
  locale: string
  /** The time zone client components format dates in, unless a value names its own. */
  timeZone?: string
  /**
   * Sections' messages in this locale, by section: what a provider for a
   * section in another locale sends, so that section's server strings
   * format again here.
   */
  sections?: Record<string, SectionMessages>
  /**
   * The formatter, when a client provider above has it already: a server
   * string then formats again without waiting for it to load.
   */
  format?: Format
}

export const LocaleContext = createContext<LocaleContextValue | null>(null)

let formatting: Promise<Format> | undefined

/**
 * Fluent, loaded the first time a server string has to format again. Once
 * loaded, the promise says so in the fields React's `use` reads, so it
 * renders without suspending again.
 */
const loadFormat = (): Promise<Format> => {
  if (!formatting) {
    const promise = import('./format.ts')
    const tracked = promise as Promise<Format> & { status?: string; value?: Format }
    promise.then((format) => {
      tracked.status = 'fulfilled'
      tracked.value = format
    })
    formatting = promise
  }
  return formatting
}

/**
 * The context below a `LocaleProvider`, whether a server component rendered
 * it or a client one. Providers for the same locale add up their sections'
 * messages; one for another locale starts afresh. The time zone and the
 * formatter carry on down.
 */
export function LocaleContextProvider({
  children,
  locale,
  timeZone,
  sections,
  format,
}: LocaleContextValue & { children?: ReactNode }) {
  const parent = use(LocaleContext)
  const inherited = parent?.locale === locale ? parent.sections : undefined
  const formatter = format ?? parent?.format
  // A section switched to another locale formats its server strings again:
  // start loading Fluent now, not when the first of them renders.
  if (sections && !formatter) void loadFormat()
  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      timeZone: timeZone ?? parent?.timeZone,
      sections: sections && inherited ? { ...inherited, ...sections } : (sections ?? inherited),
      format: formatter,
    }),
    [locale, timeZone, parent?.timeZone, sections, inherited, formatter]
  )
  return <LocaleContext value={value}>{children}</LocaleContext>
}

const warned = new Set<string>()

/**
 * A string a server component's message formatted in the page's locale. It
 * renders as is, and only below a provider that switched its section to
 * another locale does it format again, loading Fluent then: a page that
 * switches nothing ships neither Fluent nor messages for its server strings.
 */
export function LocaleText({
  locale,
  text,
  section,
  id,
  args,
}: {
  /** The page's locale, which the server formatted the string for. */
  locale: string
  text: string
  section: string
  id: string
  args?: Args
}) {
  const context = use(LocaleContext)
  if (!context || context.locale === locale) return text
  const switched = context.sections?.[section]
  if (!switched) {
    const warning = `"${id}" stays in ${locale}: wrap it in its own section's provider to show it in ${context.locale}`
    if (process.env.NODE_ENV !== 'production' && !warned.has(warning)) {
      warned.add(warning)
      console.warn(`[@fairgarden/localization] ${warning}`)
    }
    return text
  }
  const { formatMessage, getBundle, report } = context.format ?? use(loadFormat())
  const bundle = getBundle(switched.locale, switched.messages, {
    useIsolating: switched.useIsolating,
    timeZone: context.timeZone,
  })
  const result = formatMessage(bundle, id, args)
  if (result.text === undefined) {
    report(switched.locale, id, `missing; showing the ${locale} text`)
    return text
  }
  if (result.errors.length > 0) report(switched.locale, id, result.errors)
  return result.text
}
