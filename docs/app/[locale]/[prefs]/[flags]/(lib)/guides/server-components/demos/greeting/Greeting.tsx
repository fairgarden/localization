import { LocaleGuides } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'

// A server component: each message formats on the server, in the page's
// locale, and none of the section's messages are sent to the browser.
export function Greeting() {
  return (
    <div className="demo-panel">
      <p>
        <LocaleGuides.Greeting name="Dana" />
      </p>
      <p>
        <LocaleGuides.SeedCount count={12} />
      </p>
      <p>
        <LocaleGuides.RenderedOn day={new Date(Date.UTC(2026, 11, 10, 12))} />
      </p>
    </div>
  )
}
