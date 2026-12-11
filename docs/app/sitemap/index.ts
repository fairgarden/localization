import { createSitemap } from '@fairgarden/docs/createSitemap'
import Overview from '../[locale]/[prefs]/[flags]/(lib)/overview/page.mdx'
import Guides from '../[locale]/[prefs]/[flags]/(lib)/guides/page.mdx'

// Sections in navigation order: the section indexes the docs engine keeps.
export const sitemap = createSitemap(import.meta.url, { Overview, Guides })
