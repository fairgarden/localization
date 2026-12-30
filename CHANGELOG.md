# Changelog

## 0.1.0-alpha.4

## 0.1.0-alpha.3

- Arabic with no country, or with one that has no Arabic of its own (`ar`, `ar-US`), writes 12 in every browser. Safari wrote ١٢ where the server wrote 12, so React drew the page again. `ar-EG` and `ar-u-nu-arab` still write ١٢ ([#9](https://github.com/fairgarden/localization/pull/9))
- `formattingLocale(locale)`, from `@fairgarden/localization/locale`, is the locale the messages format in, for an app's own calls of `Intl` ([#9](https://github.com/fairgarden/localization/pull/9))

## 0.1.0-alpha.2

## 0.1.0-alpha.1

- `useIsolating: 'rtl'` puts Fluent's isolation marks in right-to-left locales alone, so an app that adds Arabic keeps its English sentences free of them ([#3](https://github.com/fairgarden/localization/pull/3))
- `next dev` writes a section's types in the same order as `fg-locale types`, so `--check` no longer finds them out of date after whichever translation compiled last ([#3](https://github.com/fairgarden/localization/pull/3))
- Haitian Creole formats its numbers, dates and plurals as Haitian French. `Intl` has no data for `ht`, and went by the runtime's own locale, so the server and the browser could disagree ([#3](https://github.com/fairgarden/localization/pull/3))

## 0.1.0-alpha.0

- A section's index imports the app's `localization.ts` by the app's own package name where its `tsconfig.json` maps it, so an app mounted in a monolith from a copy of its `app/` still finds it ([#1](https://github.com/fairgarden/localization/pull/1))
- Build the docs on `@fairgarden/design` 0.1.0-alpha.4, with every word of its components in English and in French ([#1](https://github.com/fairgarden/localization/pull/1))
