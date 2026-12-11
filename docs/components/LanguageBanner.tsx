'use client'

import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { useText } from '@fairgarden/localization/locale'
import { Link, useLocale, usePref } from '@/lib/link'
import { usePagePath } from '@/lib/page-path'
import { Locale, LocaleProvider } from '@/app/[locale]/[prefs]/[flags]/_locales'

type SiteLocale = 'en-US' | 'fr'

/**
 * Offers the page in the browser's language, in that language: the root
 * layout shows it on a page in another locale, until the reader chooses.
 * Either button is a choice, kept in the locale cookie: switching follows a
 * link into the other locale, which writes it, and staying writes the
 * page's. From then on, the reader's pages follow the cookie.
 */
export function LanguageBanner({ suggested }: { suggested: SiteLocale }) {
  return (
    <LocaleProvider locale={suggested}>
      <Offer suggested={suggested} />
    </LocaleProvider>
  )
}

function Offer({ suggested }: { suggested: SiteLocale }) {
  const page = useLocale()
  const path = usePagePath()
  const [, choose] = usePref('chosen')
  return (
    <div lang={suggested} className="language-banner">
      <Alert
        status="info"
        statusLabel={useText(Locale.LanguageBannerStatus)}
        title={<Locale.LanguageBannerTitle />}
        action={
          <span className="language-banner-actions">
            <Link href={path} locale={suggested} hrefLang={suggested}>
              <Locale.LanguageBannerSwitch />
            </Link>
            <Button variant="outline" size="md" onClick={() => choose(page)}>
              <Locale.LanguageBannerStay language={page} />
            </Button>
          </span>
        }
      >
        <Locale.LanguageBannerMessage />
      </Alert>
    </div>
  )
}
