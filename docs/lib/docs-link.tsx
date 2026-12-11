'use client'

import type { ComponentProps } from 'react'
import { Link } from './link'

/** The indicators' folders at the front of a path, as the docs engine writes them. */
const LOCALE_FOLDER = /^\/(?:\[locale\]|%5Blocale%5D)\/(?:\[prefs\]|%5Bprefs%5D)\/(?:\[flags\]|%5Bflags%5D)(?=\/|$)/

/**
 * The site's `Link`, for MDX. The docs engine writes a section index's links
 * from file paths, `/[locale]/[prefs]/[flags]/guides/messages`, so those
 * folders come off first, as the sidebar's do (a stopgap until the engine can take a base
 * path). Then `Link` gives the path the locale of the page it is on.
 */
export function DocsLink({ href, ...props }: ComponentProps<typeof Link>) {
  const path = typeof href === 'string' ? href.replace(LOCALE_FOLDER, '') || '/' : href
  return <Link href={path} {...props} />
}
