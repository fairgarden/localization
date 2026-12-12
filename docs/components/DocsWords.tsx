'use client'

import {
  CodeBlockWordsProvider,
  type CodeBlockWords,
} from '@fairgarden/design/content/code-block/CodeBlockWords'
import {
  TypesTableWordsProvider,
  type TypesTableWords,
} from '@fairgarden/design/content/types-table/TypesTableWords'
import { ToastProvider } from '@fairgarden/design/feedback/toast'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@/app/[locale]/[prefs]/[flags]/_locales'

const typesTableWords: TypesTableWords = {
  prop: <Locale.TypesProp />,
  dataAttribute: <Locale.TypesDataAttribute />,
  cssVariable: <Locale.TypesCssVariable />,
  property: <Locale.TypesProperty />,
  parameter: <Locale.TypesParameter />,
  type: <Locale.TypesType />,
  description: <Locale.TypesDescription />,
  defaultValue: <Locale.TypesDefault />,
  returns: <Locale.TypesReturns />,
}

/** Those of the code blocks' words that are drawn; the ones for attributes are strings, from `useText`. */
const drawnWords: Omit<CodeBlockWords, 'files' | 'variant' | 'transform'> = {
  switching: (target) => <Locale.CodeSwitching target={target} />,
  more: <Locale.CodeMore />,
  copy: (file) => (file ? <Locale.CodeCopyFile file={file} /> : <Locale.CodeCopy />),
  copyLink: (file) => (file ? <Locale.CodeCopyFileLink file={file} /> : <Locale.CodeCopyLink />),
  viewSource: (file) =>
    file ? <Locale.CodeViewFileSource file={file} /> : <Locale.CodeViewSource />,
  copyMarkdown: <Locale.CodeCopyMarkdown />,
  reset: <Locale.CodeReset />,
  showAll: (lines) =>
    lines == null ? <Locale.CodeShowAll /> : <Locale.CodeShowAllLines lines={lines} />,
  showFewer: <Locale.CodeShowFewer />,
  copied: ({ kind, file }) => {
    if (kind === 'link') return <Locale.CodeCopiedLink />
    if (kind === 'markdown') return <Locale.CodeCopiedMarkdown />
    return file ? <Locale.CodeCopiedFile file={file} /> : <Locale.CodeCopied />
  },
  copyFailed: ({ kind, file }) => {
    if (kind === 'link') return <Locale.CodeCopyFailedLink />
    if (kind === 'markdown') return <Locale.CodeCopyFailedMarkdown />
    return file ? <Locale.CodeCopyFailedFile file={file} /> : <Locale.CodeCopyFailed />
  },
  copyFailedReason: <Locale.CodeCopyFailedReason />,
}

/** What the mark on a link to another site says, for the MDX map. */
export function ExternalSite() {
  return <Locale.ExternalSite />
}

/**
 * The toast bar, and the words of the parts that take them from a provider:
 * the toasts, and the code blocks, demos and API tables, which the docs
 * engine renders where a page can't pass them any. Messages go in as they
 * are; a word for an attribute is a string.
 */
export function DocsWords({ children }: { children: React.ReactNode }) {
  const codeBlockWords: CodeBlockWords = {
    ...drawnWords,
    files: useText(Locale.CodeFiles),
    variant: useText(Locale.CodeVariant),
    transform: useText(Locale.CodeTransform),
  }
  return (
    <ToastProvider
      label={useText(Locale.Notifications)}
      closeLabel={<Locale.Close />}
      statusLabels={{
        info: <Locale.StatusInfo />,
        success: <Locale.StatusSuccess />,
        warning: <Locale.StatusWarning />,
        danger: <Locale.StatusDanger />,
      }}
      queueText={(position, total) => (
        <Locale.NotificationsQueue position={position} total={total} />
      )}
    >
      <CodeBlockWordsProvider words={codeBlockWords}>
        <TypesTableWordsProvider words={typesTableWords}>{children}</TypesTableWordsProvider>
      </CodeBlockWordsProvider>
    </ToastProvider>
  )
}
