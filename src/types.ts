import type { ComponentPropsWithoutRef, ReactNode } from 'react'

/** A variable a message takes, from its comment or from how the message uses it. */
export interface PropInfo {
  /**
   * Its TypeScript type: `string`, `number`, `Date`, `Date | number`,
   * `string | number`, or a union of the select keys it chooses between.
   */
  type: string
  /**
   * Always true. Fluent formats a missing variable as `{$name}` and reports
   * an error, so a message needs every variable it names.
   */
  required: true
  /** What its comment says of it: `# $total (Number) - The amount due`. */
  description?: string
}

/**
 * One message or term of a compiled `.ftl` file, as a page gets it: what it
 * needs to format the message, and no more. Its types and comments are in
 * the compiler's `EntryInfo`, for the type generator and the checks.
 */
export interface CompiledMessage {
  /**
   * The message's runtime AST, `@fluent/bundle`'s, as JSON: parsed the first
   * time the message is formatted, so a page pays only for what it shows.
   */
  ast: string
  /** A message's attributes, which the runtime makes components of without parsing it. */
  attributes?: string[]
  /** False for a message with only attributes. */
  value?: false
}

/** What the loader makes of a `.ftl` file: its messages and terms by id. */
export type CompiledLocale = Record<string, CompiledMessage>

/**
 * A compiled locale typed with its messages as components, as the generated
 * `<locale>.ftl.d.ts` declares its default export.
 */
export type LocaleMessages<Messages> = CompiledLocale & { readonly '~messages'?: Messages }

/**
 * A number with the options code chooses, which a translation cannot: its
 * currency, its unit. `{ value: 56.78, style: 'currency', currency: 'EUR' }`,
 * or with only `currency`, which implies the style. A translation's own
 * `NUMBER()` options apply on top. A plain object, so a server component's
 * message can hand it to the client.
 */
export interface NumberValue extends Intl.NumberFormatOptions {
  value: number
}

/**
 * A date with the options code chooses, which a translation cannot: its time
 * zone. `{ value: date, timeZone: 'Europe/Paris' }`. A translation's own
 * `DATETIME()` options apply on top. A timestamp is a date only with a date
 * option, as `timeZone`; a `Date` always is.
 */
export interface DateValue extends Intl.DateTimeFormatOptions {
  value: Date | number
}

/** How `.text()` formats a message, where there is no page or provider to say. */
export interface TextOptions {
  /**
   * The locale to format in. On the server, the page's, from the root
   * layout's param, unless given: give it in a server action or route
   * handler, which have no page. On the client, required: in a component,
   * `useText` follows the provider instead.
   */
  locale?: string
  /**
   * The time zone a date without one formats in. Default: on the server, the
   * app's `timeZone` for this request, unless a `locale` is given, which
   * says there is no page; on the client, none, the runtime's.
   */
  timeZone?: string
}

/**
 * A message's props, optional when it takes no variables: then nothing but an
 * empty object, so `.text({ locale: 'fr' })` is an error, not a variable
 * nobody uses. (The component's own props stay `Record<never, never>`, which
 * lets React's `key` through.)
 */
export type PropsArgs<Props> = {} extends Props ? [props?: Record<string, never>] : [props: Props]

/**
 * One message as a component: `<Locale.FundsDue total={56.78} tax={3.45} />`.
 * Given a function as children, it renders what that makes of its string:
 * `<Locale.Search.Placeholder>{(text) => <input placeholder={text} />}</Locale.Search.Placeholder>`.
 */
export interface Message<Props> {
  (props: Props & { children?: (text: string) => ReactNode }): ReactNode
  /**
   * The message as a string, for what takes no component: metadata, an
   * attribute, a toast. In a server component, in the page's locale:
   * `title: await LocaleBilling.Title.text()`. In a client component, call
   * `useText(LocaleBilling.Title)`, which follows the provider.
   */
  text(...args: [...PropsArgs<Props>, options?: TextOptions]): Promise<string>
  displayName?: string
}
/**
 * What a page's request says, for the app's `localization.ts` to decide by
 * on the server. A root param keeps the page static; a cookie or a header
 * renders it for each request.
 */
export interface PageRequest {
  /**
   * A root param: a dynamic segment at or above the root layout, as
   * `next/root-params` reads it. With `@fairgarden/indicators`, `prefs` and
   * `flags` are, and its `decode` reads them: a preference's cookie or a
   * flag's header, turned into the path so the page stays prerendered.
   */
  param(name: string): Promise<string | undefined>
  /** A cookie. Reading one renders the page for each request. */
  cookie(name: string): Promise<string | undefined>
  /** A header. Reading one renders the page for each request. */
  header(name: string): Promise<string | undefined>
}

/**
 * The app's options, for every section: the default export of the app's
 * `localization.ts`, beside its `app/` folder, which each section's
 * generated `index.ts` passes to `createLocale`.
 *
 * Its functions run only on the server, but each section imports the file,
 * client components' included: import nothing server-only into it, and read
 * the request through the `PageRequest` they are given.
 *
 * ```ts
 * // localization.ts
 * import type { LocalizationConfig } from '@fairgarden/localization'
 *
 * export default {
 *   timeZone: async (request) => (await request.cookie('tz')) ?? 'UTC',
 * } satisfies LocalizationConfig
 * ```
 */
export interface LocalizationConfig {
  /**
   * The time zone dates format in, unless a value names its own: a zone, or
   * a function of the page's request that finds one. Server components'
   * messages use it, and the root provider hands it to the client components
   * below, so the server's render and the browser's agree.
   *
   * Without it a date formats in the runtime's zone: the server's in server
   * components, and in client components the server's as it renders and the
   * browser's as it hydrates, which differ.
   */
  timeZone?: string | ((request: PageRequest) => string | undefined | Promise<string | undefined>)
  /**
   * The root layout's param that holds the locale, read by a message in a
   * server component. Default: `locale`, for `app/[locale]/layout.tsx`.
   */
  param?: string
  /** How a server component finds the page's locale, in place of `param`. */
  locale?: (request: PageRequest) => string | undefined | Promise<string | undefined>
  /**
   * Fluent's bidi isolation marks around placeables (U+2068, U+2069), which
   * keep a right-to-left name from scrambling a left-to-right sentence.
   * `'rtl'` puts them in right-to-left locales alone, whose sentences hold
   * emails, names and numbers that run the other way: the marks are
   * invisible, and go along when someone copies text out of a sentence.
   * Default: true.
   */
  useIsolating?: boolean | 'rtl'
}

export interface LocaleOptions<Tag extends string> extends LocalizationConfig {
  /**
   * The locale the others are translated from. A message missing from a
   * locale falls back to it, as does every message of a section without the
   * locale at all. Default: the first locale given.
   */
  source?: Tag
  /**
   * The section's folder in the app, `[locale]/billing`: what a provider
   * switching a section to another locale sends its messages under.
   */
  section?: string
  /** What the section is exported as, `LocaleBilling`: for errors and React DevTools. */
  name?: string
}

/** The message components a compiled locale was generated with. */
export type MessagesOf<File> = File extends LocaleMessages<infer Messages> ? Messages : never

export interface LocaleProviderProps<Tag extends string> {
  /**
   * The locale below this provider: the page's, or a section's own. A
   * section without it shows its source locale's messages.
   */
  locale: Tag | (string & {})
  /**
   * The time zone client components below format dates in, unless a value
   * names its own. Default: the parent provider's; for a provider a server
   * component renders, the app's `timeZone` for this request. Server
   * components' messages cannot read a provider: they use the app's.
   */
  timeZone?: string
  children?: ReactNode
}

export type LocaleHtmlProps<Tag extends string> = LocaleProviderProps<Tag> &
  Omit<ComponentPropsWithoutRef<'html'>, 'lang' | 'children'>

export interface LocaleProvider<Tag extends string> {
  /**
   * Sets the locale below it. Client components follow any provider; a
   * server component's messages follow their own section's provider, which
   * sends that section's messages with the page.
   */
  (props: LocaleProviderProps<Tag>): ReactNode
  /** The provider as `<html>`, with its `lang` and `dir`. */
  Html: (props: LocaleHtmlProps<Tag>) => ReactNode
}

export interface Localization<Messages, Tag extends string> {
  /** The section's messages as components: `<Locale.FundsDue total={56.78} />`. */
  messages: Messages
  provider: LocaleProvider<Tag>
  /** The locales, in the order given. */
  locales: readonly Tag[]
  /** The locale the others are translated from. */
  source: Tag
}

export type CreateLocale = <const Files extends Record<string, LocaleMessages<unknown>>>(
  locales: Files,
  options?: LocaleOptions<keyof Files & string>
) => Localization<MessagesOf<Files[keyof Files]>, keyof Files & string>
