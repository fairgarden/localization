import { createIndicators } from '@fairgarden/indicators'

/**
 * The locale, the reader's preferences and what the request says go into the
 * path: `app/[locale]/[prefs]/[flags]/`, where the root layout sits, so each
 * is a root param a server component can read. English is the default and
 * stays out of the URL; French is under `/fr`. French has translated pages of
 * its own, in `(lib)/(translated)/fr/`: `/fr` is served the French home page
 * there, and every other page the shared, English one.
 *
 * The time zone dates format in comes from here, through localization.ts:
 * the reader's choice, a cookie, else where the request comes from, the
 * header Vercel sets from its IP address. Either way the server knows it,
 * so the server's render and the browser's agree.
 *
 * The browser's language is a hint: at the site root the proxy goes by it,
 * and on any other page it only offers the page in that language, in a
 * banner (components/LanguageBanner.tsx). Taking the offer, or turning it
 * down, is a choice, kept in the locale cookie: from then on every page the
 * reader opens follows it.
 *
 * Imported by next.config.ts, proxy.ts and localization.ts as well as the
 * routes, so nothing here may need a request.
 */
export const indicators = createIndicators({
  segments: ['locale', 'prefs', 'flags'],
  locales: ['en-US', 'fr'],
  defaultLocale: 'en-US',
  pagesTranslated: ['fr'],
  // A page opened in another locale than the one the reader chose redirects
  // to the chosen one's.
  followLocaleCookie: true,
  prefs: {
    // Not prerendered: a page in a chosen zone renders on its first request,
    // and is kept from then on.
    tz: { values: ['utc', 'new-york', 'paris', 'tokyo'], prerender: false },
    // The locale the reader chose, from the cookie indicators keeps it in:
    // once there is one, the banner has nothing to offer.
    chosen: { cookie: 'locale', values: ['en-US', 'fr'], prerender: false },
  },
  flags: {
    tz: {
      header: 'x-vercel-ip-timezone',
      values: {
        'new-york': 'America/(New_York|Toronto|Detroit)',
        paris: 'Europe/(Paris|Brussels|Luxembourg)',
        tokyo: 'Asia/Tokyo',
      },
      prerender: false,
    },
    // The browser's first language, of those the site has. Every browser
    // sends one, so both are prerendered.
    lang: {
      header: 'accept-language',
      values: {
        'en-US': 'en(?:-[A-Za-z0-9]+)*(?:[,;].*)?',
        fr: 'fr(?:-[A-Za-z0-9]+)*(?:[,;].*)?',
      },
    },
  },
})

/** Each `tz` the pref or the flag may name, as the time zone it is. */
export const TIME_ZONES = {
  utc: 'UTC',
  'new-york': 'America/New_York',
  paris: 'Europe/Paris',
  tokyo: 'Asia/Tokyo',
} as const
