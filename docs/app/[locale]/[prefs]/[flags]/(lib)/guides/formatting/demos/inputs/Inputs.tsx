'use client'

import { useState } from 'react'
import { LocaleGuides, LocaleGuidesProvider } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'

const CURRENCIES = ['EUR', 'USD', 'JPY'] as const
const TIME_ZONES = ['UTC', 'America/Los_Angeles', 'Europe/Paris', 'Asia/Tokyo'] as const

/** When the seeds went in: one instant, a different day in Tokyo. */
const PLANTED = new Date('2026-12-10T23:30:00Z')

// A weight, a price and a time, as each locale writes them. The translation
// chooses the digits; the code chooses the currency, in the value it passes,
// and the time zone, on the provider, which the server's render and the
// browser's then share.
export function Inputs() {
  const [kilograms, setKilograms] = useState('12.46')
  const [price, setPrice] = useState('4.5')
  const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]>('EUR')
  const [timeZone, setTimeZone] = useState<(typeof TIME_ZONES)[number]>('UTC')
  const weight = Number(kilograms)
  const cost = Number(price)
  return (
    <div className="demo-panel">
      <label>
        <LocaleGuides.FormattingWeight />{' '}
        <input
          type="number"
          step="0.01"
          value={kilograms}
          onChange={(event) => setKilograms(event.target.value)}
        />
      </label>
      <label>
        <LocaleGuides.FormattingPrice />{' '}
        <input type="number" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
      </label>
      <label>
        <LocaleGuides.FormattingCurrency />{' '}
        <select value={currency} onChange={(event) => setCurrency(event.target.value as typeof currency)}>
          {CURRENCIES.map((code) => (
            <option key={code}>{code}</option>
          ))}
        </select>
      </label>
      <label>
        <LocaleGuides.FormattingTimeZone />{' '}
        <select value={timeZone} onChange={(event) => setTimeZone(event.target.value as typeof timeZone)}>
          {TIME_ZONES.map((zone) => (
            <option key={zone}>{zone}</option>
          ))}
        </select>
      </label>
      <dl aria-live="polite">
        {(['en-US', 'fr'] as const).map((locale) => (
          <LocaleGuidesProvider key={locale} locale={locale} timeZone={timeZone}>
            <dt>{locale}</dt>
            <dd lang={locale}>{Number.isFinite(weight) && <LocaleGuides.Harvest kilograms={weight} />}</dd>
            <dd lang={locale}>
              {Number.isFinite(cost) && <LocaleGuides.SeedPrice price={{ value: cost, currency }} />}
            </dd>
            <dd lang={locale}>
              <LocaleGuides.PlantedAt at={PLANTED} />
            </dd>
          </LocaleGuidesProvider>
        ))}
      </dl>
    </div>
  )
}
