'use client'

import { useParams, usePathname } from 'next/navigation'
import { indicators } from './indicators'

/**
 * The page's public path, without its locale. Prerendered, a page's pathname
 * is the internal one the rewrites produce (`/en-US/-/-/overview`); in the
 * browser it is the public one (`/overview`, `/fr/overview`). Both come out
 * the same, so the server HTML and hydration agree.
 */
export function usePagePath(): string {
  const pathname = usePathname()
  const { locale, prefs, flags } = useParams<{ locale: string; prefs: string; flags: string }>()
  const internal = `/${locale}/${prefs}/${flags}`
  if (pathname === internal || pathname.startsWith(`${internal}/`)) {
    return pathname.slice(internal.length) || '/'
  }
  return indicators.splitLocale(pathname).pathname
}
