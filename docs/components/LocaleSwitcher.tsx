'use client'

import { Link, useLocale } from '@/lib/link'
import { usePagePath } from '@/lib/page-path'
import { Locale } from '@/app/[locale]/[prefs]/[flags]/_locales'

/**
 * This page in the other locale. A client component showing a message: the
 * root section's messages come in its chunk, so it renders on the server and
 * hydrates without waiting for anything.
 *
 * The page's path is the same, prerendered or in the browser, so the server
 * HTML and hydration agree.
 */
export function LocaleSwitcher() {
  const other = useLocale() === 'fr' ? 'en-US' : 'fr'
  const pathname = usePagePath()
  return (
    <Link href={pathname} locale={other} hrefLang={other}>
      <Locale.OtherLocale />
    </Link>
  )
}
