import { LocaleGuides } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'
import { ClientTime } from './ClientTime'
import { PLANTED } from './planted'
import { ZonePicker } from './ZonePicker'

// A server component and a client component format the same instant. The
// time zone is the app's, from localization.ts: the reader's choice, a
// cookie, else where the request comes from, Vercel's x-vercel-ip-timezone
// header. Indicators puts both into the path, so the server knows the zone,
// formats in it, and hands it to the client components, which agree.
export function RequestZone() {
  return (
    <div className="demo-panel">
      <ZonePicker />
      <dl aria-live="polite">
        <dt>
          <LocaleGuides.ZoneInServer />
        </dt>
        <dd>
          <LocaleGuides.PlantedAt at={PLANTED} />
        </dd>
        <dt>
          <LocaleGuides.ZoneInClient />
        </dt>
        <dd>
          <ClientTime />
        </dd>
      </dl>
    </div>
  )
}
