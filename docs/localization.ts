import type { LocalizationConfig } from '@fairgarden/localization'
import { indicators, TIME_ZONES } from './lib/indicators'

/**
 * The site's options for every section, which each `_locales/index.ts`
 * passes to `createLocale`. Every section imports this, client components'
 * included, so it imports nothing server-only: it reads the request through
 * what it is given.
 */
export default {
  /**
   * The reader's choice, else where the request comes from, else UTC: both
   * from the path indicators fills in from a cookie and a header, so every
   * page stays prerendered. Server components format in it, and the root
   * provider hands it to the client components, so the two agree.
   */
  async timeZone(request) {
    const prefs = indicators.prefs.decode(await request.param('prefs'))
    const flags = indicators.flags.decode(await request.param('flags'))
    return TIME_ZONES[prefs?.tz ?? flags?.tz ?? 'utc']
  },
} satisfies LocalizationConfig
