// A small app to run the CLI on: a section at the root, one in billing/, and
// pages using their messages, in test/tmp/<name>/.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const fixtures = fileURLToPath(new URL('fixtures/', import.meta.url))

export const BILLING_EN = `# What is owed.
# Variables:
#   $total (Number) - The amount due, before tax.
funds-due = You owe { NUMBER($total, minimumFractionDigits: 2) } plus { $tax } tax.

invoice-count =
    { $count ->
        [one] One invoice
       *[other] { $count } invoices
    }
`

export const BILLING_FR = `funds-due = Vous devez { NUMBER($total, minimumFractionDigits: 2) } plus { $tax } de taxe.
invoice-count =
    { $count ->
        [one] Une facture
       *[other] { $count } factures
    }
`

const FILES = {
  'tsconfig.json': JSON.stringify({
    compilerOptions: {
      strict: true,
      noEmit: true,
      jsx: 'react-jsx',
      module: 'esnext',
      moduleResolution: 'bundler',
      target: 'es2022',
      lib: ['es2023', 'dom'],
      types: [],
      skipLibCheck: true,
    },
    include: ['**/*.ts', '**/*.tsx'],
  }),
  'app/[locale]/_locales/.keep': '',
  'app/[locale]/billing/_locales/en-US.ftl': BILLING_EN,
  'app/[locale]/billing/_locales/fr.ftl': BILLING_FR,
  'app/[locale]/layout.tsx': `import { LocaleProvider } from './_locales'

export default function Layout({ children }: { children: React.ReactNode }) {
  return <LocaleProvider.Html locale="en-US"><body>{children}</body></LocaleProvider.Html>
}
`,
  'app/[locale]/page.tsx': `import { Locale } from './_locales'

export default function Page() {
  return <p><Locale.Hello name="Dana" /> <Locale.Search.Placeholder /></p>
}
`,
  'app/[locale]/billing/page.tsx': `import { Locale } from '../_locales'
import { LocaleBilling } from './_locales'
import { Shared } from '../../../components/Shared'

export default function Page() {
  return <p><LocaleBilling.FundsDue total={56.78} tax={3.45} /> <Locale.Emails count={2} /> <Shared /></p>
}
`,
  'app/[locale]/account/page.tsx': `import { Locale } from '../_locales'
import { Shared } from '../../../components/Shared'

export default function Page() {
  return <p><Locale.Welcome name="Dana" /> <Shared /></p>
}
`,
  'components/Shared.tsx': `import { LocaleBilling } from '../app/[locale]/billing/_locales'

export function Shared() {
  return <LocaleBilling.InvoiceCount count={3} />
}
`,
}

/** The app, fresh, at test/tmp/<name>/; returns its folder. */
export function makeApp(name) {
  const root = fileURLToPath(new URL(`tmp/${name}/`, import.meta.url))
  rmSync(root, { recursive: true, force: true })
  for (const [file, contents] of Object.entries(FILES)) {
    mkdirSync(`${root}${file}`.replace(/\/[^/]*$/, ''), { recursive: true })
    writeFileSync(`${root}${file}`, contents)
  }
  rmSync(`${root}app/[locale]/_locales/.keep`)
  cpSync(fixtures, `${root}app/[locale]/_locales`, { recursive: true })
  return root
}
