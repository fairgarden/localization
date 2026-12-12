import type { MDXComponents } from 'mdx/types'
import { createMdxComponents } from '@fairgarden/design/utils/docs/createMdxComponents'
import { ExternalSite } from './components/DocsWords'
import { DocsLink } from './lib/docs-link'

/**
 * The design system's MDX map. Links in the pages are written root-relative,
 * `/overview` and the like; rendering them through the site's own `Link`
 * gives them the locale of the page they are on, and `DocsLink` mends the
 * ones the docs engine writes from file paths. `pre` is required: the docs
 * pipeline replaces every fenced code block with `<pre data-precompute=…>`,
 * which only its Code Block can render. Exported so the demo pages, which
 * are TSX, set their text with the same components. The external mark's words
 * are a message, which finds the page's language as it renders.
 */
export const mdxComponents = createMdxComponents({
  Link: DocsLink,
  externalLabel: <ExternalSite />,
})

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return { ...components, ...mdxComponents }
}
