import type { Metadata } from 'next'
import '@fairgarden/design/utils/global.css'
import '@fairgarden/design/utils/fonts'
import { ClientProvider } from '@fairgarden/design/utils/ClientProvider'
import { indicators } from '@/lib/indicators'
import { LanguageBanner } from '@/components/LanguageBanner'
import { Locale, LocaleProvider } from './_locales'
import './globals.css'

// A message as a string, in the page's locale: .text() reads the root param
// as the page's server components do.
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: '@fairgarden/localization',
    description: await Locale.SiteDescription.text(),
  }
}

// Each page, in English and in French.
export const generateStaticParams = indicators.generateStaticParams

/**
 * The root layout, below `[locale]/[prefs]/[flags]`: root params every server
 * component's messages read through `next/root-params`, the locale and,
 * through localization.ts, the time zone. `LocaleProvider.Html` is the
 * page's `<html>`, with its `lang` and `dir`, and the locale and zone the
 * client components below follow.
 *
 * The browser's language, from the `lang` flag, is offered on a page in
 * another, until the reader has chosen one: then the `chosen` pref has it.
 */
export default indicators.layout(({ children, locale, prefs, flags }) => {
  const offer = prefs.chosen === undefined && flags.lang !== undefined && flags.lang !== locale ? flags.lang : undefined
  return (
    <LocaleProvider.Html locale={locale} data-scroll-behavior="smooth">
      <body>
        <ClientProvider locale={locale}>
          {offer && <LanguageBanner suggested={offer} />}
          {children}
        </ClientProvider>
      </body>
    </LocaleProvider.Html>
  )
})
