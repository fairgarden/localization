// createLocale for client components, and for any React app without server
// components. Server components get locale.server.tsx instead, through the
// package's `react-server` export condition; both have the same types.
//
// A section's locales are imported with it, so everything here is
// synchronous: its messages render on the server and hydrate without
// waiting for anything.
import { use, useMemo, type ReactNode } from 'react'
import { LocaleContext, LocaleContextProvider } from './context.tsx'
import * as format from './format.ts'
import { argsOf, direction, formatIn, warnOnce, type Args } from './format.ts'
import { buildMessages } from './messages.ts'
import type {
  CompiledLocale,
  CreateLocale,
  LocaleHtmlProps,
  LocaleProvider,
  LocaleProviderProps,
  Message,
  PropsArgs,
  TextOptions,
} from './types.ts'

export { formattingLocale } from './formatting-locale.ts'
export type * from './types.ts'

type Formatter = (locale: string, args: Args | undefined, timeZone?: string) => string

/** Each message component's formatter, for useText. */
const formatters = new WeakMap<object, Formatter>()

/**
 * A section's messages as components, and its provider. `fg-locale types`
 * writes the call into each `_locales/index.ts`:
 *
 * ```ts
 * import enUS from './en-US.ftl'
 * import fr from './fr.ftl'
 *
 * const locale = createLocale({ 'en-US': enUS, fr }, { section: '[locale]/billing', name: 'LocaleBilling' })
 * export const LocaleBilling = locale.messages
 * export const LocaleBillingProvider = locale.provider
 * ```
 */
export const createLocale: CreateLocale = (files, options = {}) => {
  const locales = files as Record<string, CompiledLocale>
  const tags = Object.keys(files) as (keyof typeof files & string)[]
  const source = options.source ?? tags[0]
  const name = options.name ?? 'Locale'
  const section = options.section ?? ''
  // A function of the request runs on the server, which hands its answer to
  // the providers; a plain zone is the same everywhere.
  const fixedZone = typeof options.timeZone === 'string' ? options.timeZone : undefined
  /** The locale a section shows for a tag: the tag's own, else its source's. */
  const resolve = (tag: string) => {
    if (locales[tag]) return tag
    warnOnce(`${name} has no ${tag}.ftl, so its messages show in ${source} there`)
    return source
  }

  const messages = buildMessages(locales[source], name, (id, displayName) => {
    const formatter: Formatter = (locale, args, timeZone) =>
      formatIn(locales, resolve(locale), source, id, args, {
        useIsolating: options.useIsolating,
        timeZone: timeZone ?? fixedZone,
      })
    function Message(props: Record<string, unknown>) {
      const context = use(LocaleContext)
      if (!context) throw new Error(`<${displayName}> needs a LocaleProvider above it`)
      const text = formatter(context.locale, argsOf(props), context.timeZone)
      return typeof props.children === 'function' ? (props.children as (text: string) => ReactNode)(text) : text
    }
    Message.displayName = displayName
    Message.text = async (props?: Record<string, unknown>, { locale, timeZone }: TextOptions = {}) => {
      if (!locale) {
        throw new Error(
          `${displayName}.text() needs a locale in a client component: pass { locale }, ` +
            `or call useText(${displayName}) as it renders, which follows the provider`
        )
      }
      return formatter(locale, argsOf(props), timeZone)
    }
    formatters.set(Message, formatter)
    return Message
  })

  // A client provider has the section's locales already, so it hands them on
  // as they are, with the formatter: a server string of this section below
  // it formats again at once.
  const Provider = (({ locale, timeZone, children }: LocaleProviderProps<string>) => {
    const resolved = resolve(locale)
    // The same object while the locale is: the context below keeps its
    // value, and the messages under it do not render again with the provider.
    const sections = useMemo(
      () => ({ [section]: { locale: resolved, messages: locales[resolved], useIsolating: options.useIsolating } }),
      [resolved]
    )
    return (
      <LocaleContextProvider locale={locale} timeZone={timeZone} format={format} sections={sections}>
        {children}
      </LocaleContextProvider>
    )
  }) as LocaleProvider<string>

  Provider.Html = ({ locale, timeZone, children, ...html }: LocaleHtmlProps<string>) => (
    <html lang={locale} dir={direction(locale)} {...html}>
      <Provider locale={locale} timeZone={timeZone}>
        {children}
      </Provider>
    </html>
  )

  return { messages: messages as never, provider: Provider, locales: tags, source }
}

/**
 * A message as a string, in a client component, in the locale of the
 * provider above: for what takes no component, an attribute or a toast.
 *
 * ```tsx
 * const placeholder = useText(Locale.Search.Placeholder)
 * return <input placeholder={placeholder} />
 * ```
 *
 * In a server component, `await Locale.Search.Placeholder.text()` instead.
 */
export function useText<Props>(message: Message<Props>, ...[props]: PropsArgs<Props>): string {
  const formatter = formatters.get(message)
  if (!formatter) throw new Error('useText takes a message component: useText(Locale.Search.Placeholder)')
  const context = use(LocaleContext)
  if (!context) throw new Error(`useText(${message.displayName}) needs a LocaleProvider above it`)
  return formatter(context.locale, argsOf(props as Record<string, unknown> | undefined), context.timeZone)
}
