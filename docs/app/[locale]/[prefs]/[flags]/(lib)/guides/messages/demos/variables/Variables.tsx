import { LocaleGuides } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'

// Each message is a component, its variables its props, typed from the
// source locale: a select's keys, a number, and none for a term. Given a
// function as children, a message hands it its string, for an attribute.
export function Variables() {
  return (
    <dl className="demo-panel">
      <dt>A select on a string</dt>
      <dd>
        <LocaleGuides.WhoseGarden gardener="female" />
      </dd>
      <dt>A number</dt>
      <dd>
        <LocaleGuides.Harvest kilograms={12.46} />
      </dd>
      <dt>A term</dt>
      <dd>
        <LocaleGuides.Tagline />
      </dd>
      <dt>An attribute, as an attribute: hover the packet</dt>
      <dd>
        <LocaleGuides.SeedPacket.Title>
          {(title) => (
            <abbr title={title}>
              <LocaleGuides.SeedPacket />
            </abbr>
          )}
        </LocaleGuides.SeedPacket.Title>
      </dd>
      <dt>Not translated yet</dt>
      <dd>
        <LocaleGuides.NotTranslated />
      </dd>
    </dl>
  )
}
