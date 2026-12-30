// Without an import, so that a client component that only formats a number
// doesn't load Fluent for it.

/**
 * Locales `Intl` has no data for, and whose it has that they go by: CLDR's
 * own parents. Asked for one it lacks, `Intl` formats in the runtime's
 * locale, which is the server's on the server and the reader's in the
 * browser: the two would disagree, and neither is the page's.
 */
const FORMATTED_AS: Record<string, string> = { ht: 'fr-HT' }

/**
 * The locale a tag's numbers, dates and plurals format in. Messages use it by
 * themselves. Give it to `Intl` where your own code formats something:
 *
 * ```ts
 * new Intl.NumberFormat(formattingLocale(locale)).format(12)
 * ```
 *
 * Arabic in general, and in a country `Intl` has no Arabic of (`ar-US`), says
 * its digits here: 0 to 9. Left to itself, Safari writes ١٢ where a server,
 * Chrome and Firefox write 12. `ar-EG` and `ar-u-nu-arab` write ١٢ in all of
 * them, and stay as they are.
 */
export const formattingLocale = (locale: string): string => {
  const other = FORMATTED_AS[locale.split('-')[0].toLowerCase()]
  if (other) return other
  try {
    const known = new Intl.NumberFormat(locale).resolvedOptions().locale
    return known === 'ar' || known === 'ar-001' ? new Intl.Locale(locale, { numberingSystem: 'latn' }).toString() : locale
  } catch {
    // A tag `Intl` can't read, such as `es_MX`: messages without a number don't need one.
    return locale
  }
}
