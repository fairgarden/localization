// createLocale for server components, which the package's `react-server`
// export condition gives them in place of locale.tsx. React has no context on
// the server, so a server message formats in the page's locale, the root
// layout's param, and its string's last step is LocaleText, a client
// component that formats again only below a provider that switched its
// section to another locale. The section's locales stay on the server.
import { cache, type ReactNode } from 'react'
import { LocaleContextProvider, LocaleText } from './context.tsx'
import { argsOf, direction, formatIn, warnOnce } from './format.ts'
import { buildMessages } from './messages.ts'
import type {
  CompiledLocale,
  CreateLocale,
  LocaleHtmlProps,
  LocaleProvider,
  LocaleProviderProps,
  Message,
  PageRequest,
  PropsArgs,
  TextOptions,
} from './types.ts'

export { formattingLocale } from './formatting-locale.ts'
export type * from './types.ts'

/** The page's request, as the app's `localization.ts` reads it. */
const pageRequest: PageRequest = {
  async param(name) {
    const params: Record<string, unknown> = await import('next/root-params')
    const read = params[name]
    return typeof read === 'function' ? ((await read()) as string | undefined) : undefined
  },
  async cookie(name) {
    const { cookies } = await import('next/headers')
    return (await cookies()).get(name)?.value
  },
  async header(name) {
    const { headers } = await import('next/headers')
    return (await headers()).get(name) ?? undefined
  },
}

export const createLocale: CreateLocale = (files, options = {}) => {
  const locales = files as Record<string, CompiledLocale>
  const tags = Object.keys(files) as (keyof typeof files & string)[]
  const source = options.source ?? tags[0]
  const name = options.name ?? 'Locale'
  const section = options.section ?? ''
  const param = options.param ?? 'locale'
  /** The locale a section shows for a tag: the tag's own, else its source's. */
  const resolve = (tag: string) => {
    if (locales[tag]) return tag
    warnOnce(`${name} has no ${tag}.ftl, so its messages show in ${source} there`)
    return source
  }

  /** The page's locale: the root layout's param, or the app's `locale`. */
  const pageLocale = async (): Promise<string> => {
    const tag = options.locale
      ? await options.locale(pageRequest)
      : await (async () => {
          const params: Record<string, unknown> = await import('next/root-params')
          const read = params[param]
          if (typeof read !== 'function') {
            throw new Error(
              `${name} in a server component reads the root layout's [${param}] param, and this route's root layout has none. ` +
                `Put the root layout in app/[${param}]/, or pass .text() a { locale }.`
            )
          }
          return (await read()) as string | undefined
        })()
    if (!tag) throw new Error(`No locale for this page: the [${param}] param is empty`)
    return tag
  }

  /** The app's time zone for this request, found once per render. */
  const pageTimeZone = cache(async (): Promise<string | undefined> =>
    typeof options.timeZone === 'function' ? await options.timeZone(pageRequest) : options.timeZone
  )

  const messages = buildMessages(locales[source], name, (id, displayName) => {
    async function Message(props: Record<string, unknown>) {
      const [page, timeZone] = await Promise.all([pageLocale(), pageTimeZone()])
      const args = argsOf(props)
      const text = formatIn(locales, resolve(page), source, id, args, { useIsolating: options.useIsolating, timeZone })
      // A render prop runs here, on the server, so what it makes stays in the
      // page's locale under a provider that switches the section.
      if (typeof props.children === 'function') return (props.children as (text: string) => ReactNode)(text)
      return <LocaleText locale={page} text={text} section={section} id={id} args={args} />
    }
    Message.displayName = displayName
    // Given a locale, there is no page to read anything else from either.
    Message.text = async (props?: Record<string, unknown>, { locale, timeZone }: TextOptions = {}) =>
      formatIn(locales, resolve(locale ?? (await pageLocale())), source, id, argsOf(props), {
        useIsolating: options.useIsolating,
        timeZone:
          timeZone ?? (locale === undefined ? await pageTimeZone() : typeof options.timeZone === 'string' ? options.timeZone : undefined),
      })
    return Message
  })

  const Provider = (async ({ locale, timeZone, children }: LocaleProviderProps<string>) => {
    // Switching a section to another locale sends the section's messages in
    // it with the page, so its server strings below format again: its
    // source's, if it lacks that locale.
    const page = await pageLocale().catch(() => undefined)
    const resolved = resolve(locale)
    // The client components below format dates in the zone this request's
    // server components do.
    const zone = timeZone ?? (await pageTimeZone())
    const sections =
      page !== undefined && page !== locale
        ? { [section]: { locale: resolved, messages: locales[resolved], useIsolating: options.useIsolating } }
        : undefined
    return (
      <LocaleContextProvider locale={locale} timeZone={zone} sections={sections}>
        {children}
      </LocaleContextProvider>
    )
  }) as unknown as LocaleProvider<string>

  Provider.Html = ({ locale, timeZone, children, ...html }: LocaleHtmlProps<string>) => (
    <html lang={locale} dir={direction(locale)} {...html}>
      <Provider locale={locale} timeZone={timeZone}>
        {children}
      </Provider>
    </html>
  )

  return { messages: messages as never, provider: Provider, locales: tags, source }
}

/** Client components only: a server component awaits the message's `.text()`. */
export function useText<Props>(message: Message<Props>, ...[]: PropsArgs<Props>): string {
  const shown = message?.displayName ?? 'Locale.Message'
  throw new Error(
    `useText(${shown}) reads the provider above it, which a server component cannot: await ${shown}.text() instead`
  )
}
