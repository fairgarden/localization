import { LocaleGuides } from '@/app/[locale]/[prefs]/[flags]/(lib)/guides/_locales'

// English needs no gender to say who signed in; French agrees the
// participle. Its message takes $gender, so every caller passes it, in
// every locale: the types require it.
export function Gender() {
  return (
    <ul className="demo-panel">
      <li>
        <LocaleGuides.SignedIn name="Camille" gender="female" />
      </li>
      <li>
        <LocaleGuides.SignedIn name="Louis" gender="male" />
      </li>
      <li>
        <LocaleGuides.SignedIn name="Sam" gender="other" />
      </li>
    </ul>
  )
}
