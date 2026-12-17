import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { preProcessFile } from 'typescript'

export function contract(root) {
  const { name, type, bin, engines, exports, types, peerDependencies, peerDependenciesMeta } =
    JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const manifest = {
    name,
    type,
    bin,
    engines,
    exports,
    types,
    peerDependencies,
    peerDependenciesMeta,
  }
  const declarations = new Map()
  function visit(file) {
    if (declarations.has(file)) return
    const source = readFileSync(file, 'utf8').trim()
    declarations.set(file, source)
    for (const { fileName } of preProcessFile(source).importedFiles) {
      if (fileName.startsWith('.'))
        visit(resolve(dirname(file), fileName.replace(/\.js$/, '.d.ts')))
    }
  }
  for (const path of Object.values(exports))
    if (path.endsWith('.js')) visit(resolve(root, path.replace(/\.js$/, '.d.ts')))
  return (
    [
      JSON.stringify(manifest, null, 2),
      ...[...declarations.keys()]
        .sort()
        .map((file) => relative(root, file).replaceAll('\\', '/') + '\n' + declarations.get(file)),
    ].join('\n\n') + '\n'
  )
}

export function verifyContract(root) {
  assert.equal(
    contract(root),
    readFileSync(new URL('./public-api.txt', import.meta.url), 'utf8'),
    'Public package contract changed',
  )
}
