# @fairgarden/localization

<!-- fg:version -->

Version **0.1.0-alpha.0**

<!-- /fg:version -->

Fluent translations for React, built for Next.js. Messages are compiled at
build time, typed from the source locale, and formatted on the server
whenever a server component shows them. Client components work in any
React 19 app; server components read the page's locale from Next.js's root
params.

```ftl
# app/[locale]/billing/_locales/en-US.ftl
# Variables:
#   $total (Number) - The amount due, before tax.
#   $tax (Number) - The tax on it.
funds-due = You owe { $total } plus { $tax } tax.
```

```tsx
import { LocaleBilling } from './_locales'

export default function Page() {
  // The code picks the currency; the translation, how the number reads.
  return <LocaleBilling.FundsDue total={{ value: 56.78, currency: 'EUR' }} tax={{ value: 3.45, currency: 'EUR' }} />
}
```

## Setting it up

```ts
// next.config.ts
import { withLocalization } from '@fairgarden/localization/next'

// Last, around any other plugins: it returns a config function of the phase.
export default withLocalization(nextConfig)
```

Put each part of the app's messages beside it, in a `_locales/` folder with
one `.ftl` per locale. The plugin, as `next dev` and `next build` start, and
`fg-locale types` write each folder's `index.ts`, which exports its messages
as components (`Locale` at the root, `LocaleBilling` for `billing/`), and a
`.ftl.d.ts` per file that types them. Commit both: a fresh clone then
type-checks before anything has run, and CI checks them with
`fg-locale types --check`.

The root layout sits in `app/[locale]/`, so server components can read the
page's locale with `next/root-params`:

```tsx
import { LocaleProvider } from './_locales'

export default async function Layout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params
  return (
    <LocaleProvider.Html locale={locale}>
      <body>{children}</body>
    </LocaleProvider.Html>
  )
}
```

The app's options go in `localization.ts`, beside `app/`, which every
section's index passes to `createLocale`. A time zone found from the request
formats server components' dates, and the root provider hands it to client
components, so the server's render and the browser's agree. With
`@fairgarden/indicators`, a preference's cookie and a flag's header are root
params, and the pages stay prerendered:

```ts
// localization.ts
export default {
  async timeZone(request) {
    const prefs = indicators.prefs.decode(await request.param('prefs'))
    const flags = indicators.flags.decode(await request.param('flags'))
    return TIME_ZONES[prefs?.tz ?? flags?.tz ?? 'utc']
  },
} satisfies LocalizationConfig
```

## Strings

Where an element won't do:

- a render prop, in any component:
  `<Locale.Search.Placeholder>{(text) => <input placeholder={text} />}</Locale.Search.Placeholder>`;
- `await Locale.Title.text()` in a server component or `generateMetadata`,
  in the page's locale, or `.text(props, { locale })` in a server action;
- `useText(Locale.Search.Placeholder)` in a client component, in the
  provider's locale.

## The CLI

- `fg-locale types [--strict] [--check]` writes the generated files and
  reports what translations lack; `--strict` fails CI until every locale has
  every message, and `--check` until the committed files are up to date.
- `fg-locale lint [--min-split <bytes>] [--strict]` reports messages kept wider
  than the pages that use them, and messages nothing uses.

## In a monolith

Mounted in `@fairgarden/monolith`, an app needs nothing more:
`withLocalization` lists itself on the config it returns, and the monolith
applies it to its own config once instead of refusing the options it set.
The monolith passes an app's config its own folders, so each app's generated
files are written in its own `app/`, the same as when it runs alone. The
monolith keeps no layout above the apps' root layouts, so `[locale]` stays a
root param.

## Here

- `src/`: the library; `pnpm test` builds it and runs the tests against `dist/`.
- `docs/`: the documentation site, which runs the library in English and
  French (`pnpm dev` there, port 3034; `pnpm test:e2e` for its Playwright
  tests).
- `bench/`: the measurements behind compiling at build time
  ([results](bench/Readme.md)).

<!-- fg:releasing -->

## Releasing

This module releases on its own. `0.1.0-alpha.0` is what main is working towards,
not what is published — the version here is always the next one. Its release
notes are the top section of `CHANGELOG.md`, where every pull request adds a
line linking itself.

1. **Publish it.** Run the *Publish* workflow from the Actions tab, picking the
   dist tag. It refuses if that version is already on npm. Once it is out, open
   pull requests are held — their changelog check fails — so nothing is noted
   under a version that has already shipped.
2. **Start the next version.** `pnpm next-version` opens a pull request moving
   main to `0.1.0-alpha.1` and starting its section of the
   changelog, or `pnpm next-version --id rc` to change identifier. Merging it
   lifts the hold. A prerelease gets no maintenance branch; there is no
   released line behind it yet.

A held pull request goes on once it is brought up to date with main and its
line is moved into the new version's section.

Every push to main publishes `@fairgarden/localization@canary`. A canary is not a release and
carries no promise; it is there so main can be tried without a checkout.

<!-- /fg:releasing -->
