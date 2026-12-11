'use client'

import { LanguageBanner } from '@/components/LanguageBanner'
import { useLocale } from '@/lib/link'

// The site's own banner, offering the page's other locale, as a browser in
// that language sees it at the top of every page. Its buttons are real: the
// choice is kept, and the site follows it.
export function BannerPreview() {
  const other = useLocale() === 'fr' ? 'en-US' : 'fr'
  return (
    <div className="demo-panel">
      <LanguageBanner suggested={other} />
    </div>
  )
}
