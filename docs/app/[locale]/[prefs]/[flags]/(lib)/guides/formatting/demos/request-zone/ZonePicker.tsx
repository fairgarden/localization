'use client'

import { LocaleGuides } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'
import { usePref } from '@/lib/link'

const ZONES = [
  ['utc', 'UTC'],
  ['new-york', 'New York'],
  ['paris', 'Paris'],
  ['tokyo', 'Tokyo'],
] as const

// The reader's choice: indicators' `tz` preference. Setting it writes its
// cookie and renders the page again, now in the path for that zone.
export function ZonePicker() {
  const [zone, setZone] = usePref('tz')
  return (
    <label>
      <LocaleGuides.FormattingTimeZone />{' '}
      <select
        value={zone ?? ''}
        onChange={(event) => setZone((event.target.value || undefined) as typeof zone)}
      >
        <LocaleGuides.ZoneAuto>{(text) => <option value="">{text}</option>}</LocaleGuides.ZoneAuto>
        {ZONES.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}
