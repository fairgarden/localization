// Names shared by the runtime and the generators, which must agree on them.

/**
 * A message's or attribute's component name: `funds-due` is `FundsDue`, so
 * that `<Locale.FundsDue />` renders it.
 */
export const componentName = (id: string): string =>
  id
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join('')

/** The folder of a section's route: `[locale]/billing` for `app/[locale]/billing/_locales`. */
export const LOCALES_FOLDER = '_locales'

/**
 * A section's export name, from its route: `Locale` at the root,
 * `LocaleBilling` for `billing/`. Dynamic segments, route groups and slots
 * are left out: they name no part of the app a reader would recognise.
 */
export const sectionExportName = (route: string): string =>
  'Locale' +
  route
    .split('/')
    .filter((segment) => segment && !/^[[(@]/.test(segment))
    .map(componentName)
    .join('')
