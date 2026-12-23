import { assets, hash, readText, validName, validVersion, type Bundle } from './bundle'
import type { Change } from '../setup/recovery'

export const manifest = '.i18n-studio/skills-manifest.json'
const roots = { codex: '.agents/skills', claude: '.claude/skills', copilot: '.github/skills' }
type Target = keyof typeof roots
type Ownership = { path: string; skill: string; targets: Target[]; sha256: string }
type Manifest = { schemaVersion: 1; bundleVersion: string; files: Ownership[] }

export function targets(input: readonly string[]): Target[] {
  for (const item of input)
    if (!Object.hasOwn(roots, item)) throw Error('Unsupported agent: ' + item)
  return [...new Set(input)].sort() as Target[]
}

export function validPath(path: string) {
  return Object.values(roots).some((base) => {
    if (!path.startsWith(base + '/')) return false
    const [name, ...parts] = path.slice(base.length + 1).split('/')
    return validName(name) && assets.includes(parts.join('/'))
  })
}
export function validateChanges(files: Change[]) {
  if (
    !Array.isArray(files) ||
    !files.length ||
    new Set(files.map((f) => f.path)).size !== files.length ||
    files.some(
      (f) =>
        typeof f.path !== 'string' ||
        (f.path !== manifest && !validPath(f.path)) ||
        f.encoding !== undefined ||
        f.from === f.to ||
        [f.from, f.to].some((v) => v !== undefined && typeof v !== 'string'),
    )
  )
    throw Error('Invalid skill recovery record.')
}

export function readManifest(raw: string | undefined): Manifest | undefined {
  if (raw === undefined) return
  const value = JSON.parse(raw)
  const invalid = 'Invalid skills manifest.'
  if (
    value?.schemaVersion !== 1 ||
    !validVersion(value.bundleVersion) ||
    !Array.isArray(value.files) ||
    !value.files.length
  )
    throw Error(invalid)
  const paths = new Set<string>()
  for (const f of value.files) {
    if (
      !validName(f?.skill) ||
      typeof f.path !== 'string' ||
      !validPath(f.path) ||
      f.path.split('/')[2] !== f.skill ||
      !Array.isArray(f.targets) ||
      !f.targets.length ||
      targets(f.targets).length !== f.targets.length ||
      typeof f.sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(f.sha256) ||
      paths.has(f.path)
    )
      throw Error(invalid)
    for (const agent of targets(f.targets)) {
      if (agent !== 'copilot' && !f.path.startsWith(roots[agent] + '/')) throw Error(invalid)
      if (f.path.endsWith('openai.yaml') && agent !== 'codex') throw Error(invalid)
    }
    paths.add(f.path)
  }
  return value
}

export function inventory(root: string, bundle: Bundle) {
  const raw = readText(root, manifest)
  const installed = readManifest(raw)
  const issues: string[] = []
  const sources = new Map<string, string>()
  for (const file of installed?.files ?? []) {
    const content = readText(root, file.path)
    if (content === undefined) issues.push('Missing: ' + file.path)
    else if (hash(content) !== file.sha256) issues.push('Locally modified: ' + file.path)
    else sources.set(file.path, content)
  }
  const owners = targets(installed?.files.flatMap((f) => f.targets) ?? [])
  const expected = layout(bundle, owners, installed)
  for (const file of installed?.files ?? []) {
    const match = expected.files.find((candidate) => candidate.path === file.path)
    if (
      !match ||
      match.targets.join() !== targets(file.targets).join() ||
      !installed?.files.some(
        (other) => other.skill === file.skill && other.path.endsWith('/SKILL.md'),
      )
    )
      throw Error('Invalid skills manifest.')
  }
  const outdated =
    installed &&
    (installed.bundleVersion !== bundle.version ||
      expected.files.length !== installed.files.length ||
      installed.files.some((file) => file.sha256 !== hash(expected.contents.get(file.path)!)))
  return { raw, installed, issues, sources, owners, outdated }
}

export function layout(bundle: Bundle, owners: Target[], previous?: Manifest) {
  const shared = previous?.files.find((f) => f.targets.includes('copilot'))?.path.split('/')[0]
  const copilot = owners.includes('codex')
    ? roots.codex
    : owners.includes('claude')
      ? roots.claude
      : shared
        ? shared + '/skills'
        : roots.copilot
  const entries = new Map<string, Ownership>()
  const contents = new Map<string, string>()
  for (const target of owners) {
    const base = target === 'copilot' ? copilot : roots[target]
    for (const [file, content] of Object.entries(bundle.files)) {
      if (target !== 'codex' && file.endsWith('openai.yaml')) continue
      const path = base + '/' + file
      const owned: Ownership = entries.get(path) ?? {
        path,
        skill: file.split('/')[0]!,
        targets: [],
        sha256: hash(content),
      }
      owned.targets.push(target)
      entries.set(path, owned)
      contents.set(path, content)
    }
  }
  const files = [...entries.values()].sort((a, b) => (a.path < b.path ? -1 : 1))
  const next: Manifest = { schemaVersion: 1, bundleVersion: bundle.version, files }
  return { files, contents, raw: files.length ? JSON.stringify(next, null, 2) + '\n' : undefined }
}

export function discoveryConflicts(root: string, bundle: Bundle, sources: Map<string, string>) {
  const issues: string[] = []
  for (const relative of Object.keys(bundle.files)) {
    if (!relative.endsWith('/SKILL.md')) continue
    for (const base of Object.values(roots)) {
      const path = base + '/' + relative
      if (!sources.has(path) && readText(root, path) !== undefined)
        issues.push('Unowned skill file: ' + path)
    }
  }
  return issues
}
