import type ts from 'typescript'

export function sourceProgram(ts: typeof import('typescript'), file: ts.SourceFile) {
  const options: ts.CompilerOptions = {
    noLib: true,
    allowJs: true,
    noResolve: true,
    types: [],
    jsx: ts.JsxEmit.Preserve,
  }
  const host = ts.createCompilerHost(options)
  host.getSourceFile = (name) => (name === file.fileName ? file : undefined)
  return ts.createProgram([file.fileName], options, host)
}
