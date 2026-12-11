// The types the generated `.ftl.d.ts` files and `createLocale` share, and the
// compiler, for tools. Components are in `@fairgarden/localization/locale`,
// the Next.js plugin in `@fairgarden/localization/next`.
export type * from './types.ts'
export type { CompiledFile, EntryInfo } from './compile.ts'
export { compileLocale, FluentSyntaxError, RESERVED_VARIABLES } from './compile.ts'
export { generateReexport, generateTypes } from './dts.ts'
