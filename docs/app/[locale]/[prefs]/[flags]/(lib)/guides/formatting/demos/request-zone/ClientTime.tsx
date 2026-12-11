'use client'

import { LocaleGuides } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'
import { PLANTED } from './planted'

// A client component: it formats on the server as the page renders and again
// in the browser as it hydrates, both in the zone the root provider has.
export function ClientTime() {
  return <LocaleGuides.PlantedAt at={PLANTED} />
}
