'use client'

import { useState } from 'react'
import { LocaleGuides, LocaleGuidesProvider } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'

const LANGUAGES = [
  ['en-US', 'English'],
  ['fr', 'Français'],
] as const
const GENDERS = [
  ['female', <LocaleGuides.GenderFemale key="female" />],
  ['male', <LocaleGuides.GenderMale key="male" />],
  ['other', <LocaleGuides.GenderOther key="other" />],
] as const

type Language = (typeof LANGUAGES)[number][0]
type Gender = (typeof GENDERS)[number][0]

// The controls speak the page's language; what they change renders in the
// language chosen, below a provider whose locale is state. Everything here
// formats in the browser, from the messages in this component's chunk.
export function Explorer() {
  const [count, setCount] = useState(1)
  const [gender, setGender] = useState<Gender>('female')
  const [language, setLanguage] = useState<Language>('fr')
  return (
    <div className="demo-panel demo-explorer">
      <fieldset>
        <legend>
          <LocaleGuides.ExplorerLanguage />
        </legend>
        {LANGUAGES.map(([value, label]) => (
          <label key={value} lang={value}>
            <input
              type="radio"
              name="language"
              checked={language === value}
              onChange={() => setLanguage(value)}
            />{' '}
            {label}
          </label>
        ))}
      </fieldset>
      <label>
        <LocaleGuides.ExplorerCount />{' '}
        <input
          type="range"
          min={0}
          max={20}
          value={count}
          onChange={(event) => setCount(Number(event.target.value))}
        />{' '}
        <output>{count}</output>
      </label>
      <fieldset>
        <legend>
          <LocaleGuides.ExplorerGender />
        </legend>
        {GENDERS.map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="gender" checked={gender === value} onChange={() => setGender(value)} />{' '}
            {label}
          </label>
        ))}
      </fieldset>
      <LocaleGuidesProvider locale={language}>
        <section lang={language} className="demo-switched" aria-live="polite">
          <p>
            <LocaleGuides.SeedCount count={count} />
          </p>
          <p>
            <LocaleGuides.SignedIn name="Camille" gender={gender} />
          </p>
        </section>
      </LocaleGuidesProvider>
    </div>
  )
}
