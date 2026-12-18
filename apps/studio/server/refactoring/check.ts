import { projectFile } from '../setup/fileChanges'
import ts from 'typescript'
import { join, relative, resolve } from 'node:path'
import type { Change } from '../setup/recovery'

function describe(root: string, d: ts.Diagnostic) {
  let prefix = ''
  if (d.file && d.start !== undefined) {
    const { line, character } = d.file.getLineAndCharacterOfPosition(d.start)
    prefix = relative(root, d.file.fileName) + '(' + (line + 1) + ',' + (character + 1) + ') '
  }
  return prefix + 'TS' + d.code + ' ' + ts.flattenDiagnosticMessageText(d.messageText, '\n')
}

export function check(root: string, files: Change[]) {
  const path = join(root, 'tsconfig.json')
  const config = ts.readConfigFile(path, ts.sys.readFile)
  if (config.error) return { total: 1, issues: [describe(root, config.error)] }
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root, { noEmit: true }, path)
  const host = ts.createCompilerHost(parsed.options)
  const overlay = new Map(files.map((f) => [projectFile(root, f.path), f.to]))
  const read = host.readFile
  host.readFile = (file) => (overlay.has(resolve(file)) ? overlay.get(resolve(file)) : read(file))
  const program = ts.createProgram({
    rootNames: parsed.fileNames,
    options: parsed.options,
    host,
    projectReferences: parsed.projectReferences ?? [],
  })
  const problems = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)]
  const omitted = files
    .filter((f) => /\.[jt]sx?$/.test(f.path) && !program.getSourceFile(projectFile(root, f.path)))
    .map((f) => 'Outside the TypeScript project: ' + f.path)
  return {
    total: problems.length + omitted.length,
    issues: [...omitted, ...problems.slice(0, 20).map((d) => describe(root, d))].slice(0, 20),
  }
}
