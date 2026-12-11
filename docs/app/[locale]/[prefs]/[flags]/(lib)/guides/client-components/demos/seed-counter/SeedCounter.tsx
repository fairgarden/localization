'use client'

import { useState } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { useText } from '@fairgarden/localization/locale'
import { LocaleGuides } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'

// A client component: the section's messages come in its chunk, so they
// render on the server, hydrate at once, and format again as state changes.
// useText gives one as a string, for the button's title.
export function SeedCounter() {
  const [count, setCount] = useState(0)
  const title = useText(LocaleGuides.PlantSeed.Title, { count })
  return (
    <div className="demo-panel">
      <p aria-live="polite">
        <LocaleGuides.SeedCount count={count} />
      </p>
      <div>
        <Button title={title} onClick={() => setCount((seeds) => seeds + 1)}>
          <LocaleGuides.PlantSeed />
        </Button>
      </div>
    </div>
  )
}
