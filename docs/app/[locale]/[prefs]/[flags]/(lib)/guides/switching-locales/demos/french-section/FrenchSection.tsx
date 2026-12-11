import { LocaleGuides, LocaleGuidesProvider } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'
import { SeedCounter } from '../../../client-components/demos/seed-counter/SeedCounter'

// A part of the page in French, whatever the page's locale. The section's
// provider sends its French messages with the page: its server strings
// format again in French, and client components below follow it too.
export function FrenchSection() {
  return (
    <div className="demo-panel">
      <p>
        <LocaleGuides.Greeting name="Dana" />
      </p>
      <section lang="fr" className="demo-switched">
        <LocaleGuidesProvider locale="fr">
          <p>
            <LocaleGuides.Greeting name="Dana" />
          </p>
          <SeedCounter />
        </LocaleGuidesProvider>
      </section>
    </div>
  )
}
