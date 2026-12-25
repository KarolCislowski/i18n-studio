import { expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, relative, sep } from 'node:path'

it('indexes each bundled skill and its portable entry point exactly once', () => {
  const root = resolve('packages/cli/skills')
  const bundle = JSON.parse(readFileSync(resolve(root, 'bundle.json'), 'utf8'))
  expect(bundle.schemaVersion).toBe(1)
  expect(bundle.version).toBe('1.2.0')
  expect(bundle.version).toMatch(/^\d+\.\d+\.\d+$/)
  const folders = readdirSync(root, { withFileTypes: true })
    .filter((item) => item.isDirectory())
    .map((item) => item.name)
  expect(Object.keys(bundle.skills).sort()).toEqual(folders.sort())
  expect(bundle.skills['i18n-studio-audit']).toContain('SKILL.md')
  for (const name of folders) {
    const files = readdirSync(resolve(root, name), { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => relative(resolve(root, name), resolve(f.parentPath, f.name)).split(sep).join('/'))
    expect([...bundle.skills[name]].sort()).toEqual(files.sort())
    const source = readFileSync(resolve(root, name, 'SKILL.md'), 'utf8')
    expect(source.split('---')[1]?.split('\n')).toContain('name: ' + name)
  }
})

it('includes the skills directory in the npm distribution without lifecycle hooks', () => {
  const pkg = JSON.parse(readFileSync('packages/cli/package.json', 'utf8'))
  expect(pkg.files).toContain('skills')
  for (const hook of ['preinstall', 'install', 'postinstall'])
    expect(pkg.scripts[hook]).toBeUndefined()
})

it('exports the eight workflow entry points with matching Codex invocations', () => {
  const root = resolve('packages/cli/skills')
  const index = JSON.parse(readFileSync(resolve(root, 'bundle.json'), 'utf8'))
  const names = [
    'audit',
    'setup',
    'migrate',
    'translate',
    'refactor',
    'languages',
    'media',
    'review',
  ].map((task) => 'i18n-studio-' + task)
  expect(Object.keys(index.skills).sort()).toEqual(names.sort())
  for (const name of names) {
    expect(index.skills[name]).toEqual(['SKILL.md', 'agents/openai.yaml'])
    const metadata = readFileSync(resolve(root, name, 'agents/openai.yaml'), 'utf8')
    expect(metadata.split('default_prompt:')[1]).toContain('$' + name + ' ')
  }
})
