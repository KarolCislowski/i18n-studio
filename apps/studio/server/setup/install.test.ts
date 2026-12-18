import { afterEach, expect, it, vi } from 'vitest'
import {
  readdirSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setupChanges } from './changes'
import { analyzeProject } from './analyze'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
const original = JSON.stringify({
  name: 'fika',
  packageManager: 'pnpm@12.18.0',
  dependencies: { next: '^16' },
})
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'studio-deps-'))
  roots.push(root, root + '-state')
  mkdirSync(join(root, 'app'))
  writeFileSync(join(root, 'package.json'), original)
  writeFileSync(join(root, 'tsconfig.json'), '{}')
  return root
}
const read = (cwd: string, name = 'package.json') => readFileSync(join(cwd, name), 'utf8')
function prepare(cwd: string) {
  const manifest = JSON.parse(read(cwd))
  manifest.dependencies['next-intl'] = '^4.17.2'
  writeFileSync(join(cwd, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(cwd, 'pnpm-lock.yaml'), 'updated')
}
const confirmation = { confirm: true }
it('stages next-intl with scripts disabled and refreshes the report after a frozen install', async () => {
  const root = fixture()
  const run = vi.fn(async (cwd: string, args: string[]) => {
    expect(args).toContain('--ignore-scripts')
    expect(args).toContain('--ignore-pnpmfile')
    if (args[0] === 'add') {
      expect(cwd).not.toBe(root)
      expect(args).toContain('next-intl@^4')
      expect(args).toContain('--lockfile-only')
      prepare(cwd)
    } else {
      expect(cwd).toBe(root)
      expect(args).toContain('--frozen-lockfile')
      expect(read(cwd, 'pnpm-lock.yaml')).toBe('updated')
      mkdirSync(join(root, 'node_modules/next-intl'), { recursive: true })
      writeFileSync(
        join(root, 'node_modules/next-intl/package.json'),
        JSON.stringify({ name: 'next-intl', version: '4.17.2' }),
      )
    }
  })
  const wizard = setupChanges(root, root + '-state', run)
  const before = wizard.revision
  await wizard.install(confirmation)
  expect(run).toHaveBeenCalledTimes(2)
  expect(wizard.revision).not.toBe(before)
  expect(wizard.report.intl).toBe('^4.17.2')
  expect(wizard.applied).toBe(false)
  await expect(wizard.install(confirmation)).rejects.toThrow()
})
it.each([true, false])(
  'restores a failed install with an existing lockfile set to %s',
  async (existing) => {
    const root = fixture()
    const lock = join(root, 'pnpm-lock.yaml')
    if (existing) writeFileSync(lock, 'old lock\r\n')
    const wizard = setupChanges(root, root + '-state', async (cwd) => {
      if (cwd === root) throw Error('install failed')
      prepare(cwd)
    })
    await expect(wizard.install(confirmation)).rejects.toThrow()
    expect(read(root)).toBe(original)
    if (existing) expect(read(root, 'pnpm-lock.yaml')).toBe('old lock\r\n')
    else expect(existsSync(lock)).toBe(false)
  },
)
it('preserves a concurrent edit on failure', async () => {
  const root = fixture()
  const wizard = setupChanges(root, root + '-state', async (cwd) => {
    if (cwd === root) {
      writeFileSync(join(root, 'package.json'), 'edited')
      throw Error('failed')
    }
    prepare(cwd)
  })
  await expect(wizard.install(confirmation)).rejects.toThrow()
  expect(read(root)).toBe('edited')
})
it('requires explicit confirmation and rejects caller-supplied commands and stale files', async () => {
  const root = fixture()
  const run = vi.fn()
  const wizard = setupChanges(root, root + '-state', run)
  for (const input of [{}, { confirm: false }, { confirm: true, command: 'other' }])
    await expect(wizard.install(input)).rejects.toThrow()
  writeFileSync(join(root, 'package.json'), original + '\n')
  await expect(wizard.install(confirmation)).rejects.toThrow()
  expect(run).not.toHaveBeenCalled()
})
it('blocks workspaces, conflicting lockfiles and unsupported managers', async () => {
  for (const marker of ['pnpm-workspace.yaml', 'yarn.lock', '.npmrc']) {
    const root = fixture()
    writeFileSync(join(root, marker), '')
    const run = vi.fn()
    await expect(setupChanges(root, root + '-state', run).install(confirmation)).rejects.toThrow()
    expect(run).not.toHaveBeenCalled()
  }
})
it('detects an edited lockfile during resolution and serializes requests', async () => {
  const root = fixture()
  const lock = join(root, 'pnpm-lock.yaml')
  writeFileSync(lock, 'start')
  const wizard = setupChanges(root, root + '-state', async (cwd) => {
    prepare(cwd)
    writeFileSync(lock, 'changed')
  })
  const first = wizard.install(confirmation)
  expect(() => wizard.refresh()).toThrow()
  await expect(wizard.install(confirmation)).rejects.toThrow()
  await expect(first).rejects.toThrow()
  expect(read(root)).toBe(original)
  expect(read(root, 'pnpm-lock.yaml')).toBe('changed')
})

it('restores both package files if pnpm exits successfully without installing the dependency', async () => {
  const root = fixture()
  const wizard = setupChanges(root, root + '-state', async (cwd) => {
    if (cwd !== root) prepare(cwd)
  })
  await expect(wizard.install(confirmation)).rejects.toMatchObject({ reason: 'restored' })
  expect(read(root)).toBe(original)
  expect(existsSync(join(root, 'pnpm-lock.yaml'))).toBe(false)
})

it('rejects unrelated manifest edits in the staged result', async () => {
  const root = fixture()
  const wizard = setupChanges(root, root + '-state', async (cwd) => {
    prepare(cwd)
    writeFileSync(join(cwd, 'package.json'), read(cwd).replace('fika', 'unrelated'))
  })
  await expect(wizard.install(confirmation)).rejects.toMatchObject({ reason: 'resolve' })
  expect(read(root)).toBe(original)
})

it.each([true, false])(
  'recovers package files after restart with existing lockfile set to %s',
  async (existing) => {
    const root = fixture()
    const dir = root + '-state'
    if (existing) writeFileSync(join(root, 'pnpm-lock.yaml'), 'original lock\r\n')
    const wizard = setupChanges(root, dir, async (cwd) => {
      if (cwd !== root) return prepare(cwd)
      writeFileSync(join(root, 'pnpm-lock.yaml'), 'user edit')
      throw Error('failed')
    })
    await expect(wizard.install(confirmation)).rejects.toMatchObject({ reason: 'conflict' })
    const restarted = setupChanges(root, dir)
    expect(restarted.packageRecovery).toBe(true)
    expect(restarted.paths).toEqual(['pnpm-lock.yaml', 'package.json'])
    expect(() => restarted.undo()).toThrow()
    expect(read(root, 'pnpm-lock.yaml')).toBe('user edit')
    expect(read(root)).toContain('next-intl')
    writeFileSync(join(root, 'pnpm-lock.yaml'), 'updated')
    restarted.undo()
    expect(read(root)).toBe(original)
    if (existing) expect(read(root, 'pnpm-lock.yaml')).toBe('original lock\r\n')
    else expect(existsSync(join(root, 'pnpm-lock.yaml'))).toBe(false)
    expect(setupChanges(root, dir).applied).toBe(false)
  },
)
it('can keep a partial installation without overwriting user edits', async () => {
  const root = fixture()
  const dir = root + '-state'
  const wizard = setupChanges(root, dir, async (cwd) => {
    if (cwd !== root) return prepare(cwd)
    writeFileSync(join(root, 'package.json'), original + ' ')
    throw Error('failure')
  })
  await expect(wizard.install(confirmation)).rejects.toThrow()
  const next = setupChanges(root, dir)
  expect(next.packageRecovery).toBe(true)
  next.keep()
  expect(read(root)).toBe(original + ' ')
  expect(setupChanges(root, dir).applied).toBe(false)
})
it('prevents another CLI from restoring an active installation and clears the record on rollback', async () => {
  const root = fixture()
  const dir = root + '-state'
  let blocked = false
  const wizard = setupChanges(root, dir, async (cwd) => {
    if (cwd !== root) return prepare(cwd)
    try {
      setupChanges(root, dir)
    } catch {
      blocked = true
    }
    throw Error('failure')
  })
  await expect(wizard.install(confirmation)).rejects.toMatchObject({ reason: 'restored' })
  expect(blocked).toBe(true)
  expect(setupChanges(root, dir).applied).toBe(false)
})

it('rejects a recovery record that substitutes another package script or path', async () => {
  const root = fixture()
  const dir = root + '-state'
  const wizard = setupChanges(root, dir, async (cwd) => {
    if (cwd !== root) return prepare(cwd)
    writeFileSync(join(root, 'pnpm-lock.yaml'), 'edited')
    throw Error('failed')
  })
  await expect(wizard.install(confirmation)).rejects.toThrow()
  const path = join(dir, readdirSync(dir)[0]!)
  const record = JSON.parse(readFileSync(path, 'utf8'))
  record.changes[1].to = JSON.stringify({ ...JSON.parse(original), scripts: { test: 'other' } })
  writeFileSync(path, JSON.stringify(record))
  expect(() => setupChanges(root, dir)).toThrow()
  record.changes[1].to = original
  record.changes[0].path = '../pnpm-lock.yaml'
  writeFileSync(path, JSON.stringify(record))
  expect(() => setupChanges(root, dir)).toThrow()
})
it('can recover when only the manifest changed and a lockfile was never written', async () => {
  const root = fixture()
  const dir = root + '-state'
  const wizard = setupChanges(root, dir, async (cwd) => {
    if (cwd !== root) return prepare(cwd)
    rmSync(join(root, 'pnpm-lock.yaml'))
    throw Error('failed')
  })
  await expect(wizard.install(confirmation)).rejects.toThrow()
  const next = setupChanges(root, dir)
  next.undo()
  expect(read(root)).toBe(original)
  expect(existsSync(join(root, 'pnpm-lock.yaml'))).toBe(false)
})

function yarnFixture(version: string) {
  const root = fixture()
  writeFileSync(join(root, 'package.json'), original.replace('pnpm@12.18.0', 'yarn@' + version))
  if (version.startsWith('4.'))
    writeFileSync(join(root, '.yarnrc.yml'), 'nodeLinker: node-modules\n')
  return root
}

it.each(['1.22.22', '4.18.0'])(
  'stages and installs with Yarn %s and recovers yarn.lock after a conflict',
  async (version) => {
    const root = yarnFixture(version)
    const manifest = read(root)
    const state = root + '-state'
    const lock = join(root, 'yarn.lock')
    const classic = version.startsWith('1.')
    writeFileSync(lock, classic ? '# yarn lockfile v1\n' : '__metadata:\n  version: 8\n')
    const before = read(root, 'yarn.lock')
    const wizard = setupChanges(root, state, async (cwd, args, tool) => {
      expect(tool.binary).toBe('yarn')
      if (cwd !== root) {
        expect(args).toContain(classic ? '--ignore-scripts' : '--mode=update-lockfile')
        expect(read(cwd, 'yarn.lock')).toBe(before)
        const pkg = JSON.parse(read(cwd))
        pkg.dependencies['next-intl'] = '^4'
        writeFileSync(join(cwd, 'package.json'), JSON.stringify(pkg))
        writeFileSync(join(cwd, 'yarn.lock'), 'resolved')
      } else {
        expect(args).toContain(classic ? '--frozen-lockfile' : '--immutable')
        expect(args).toContain(classic ? '--ignore-scripts' : '--mode=skip-build')
        writeFileSync(lock, 'user edit')
        throw Error('failed')
      }
    })
    await expect(wizard.install(confirmation)).rejects.toMatchObject({ reason: 'conflict' })
    const recovery = setupChanges(root, state)
    expect(recovery.paths).toEqual(['yarn.lock', 'package.json'])
    expect(() => recovery.undo()).toThrow()
    writeFileSync(lock, 'resolved')
    recovery.undo()
    expect(read(root)).toBe(manifest)
    expect(read(root, 'yarn.lock')).toBe(before)
  },
)

it.each(['.pnp.cjs', '.yarnrc', '.yarnrc.yml', 'pnpm-lock.yaml', 'yarn.lock'])(
  'keeps Yarn 4 manual for incompatible %s',
  async (name) => {
    const root = yarnFixture('4.18.0')
    writeFileSync(
      join(root, name),
      name === 'yarn.lock' ? '# yarn lockfile v1\n' : 'nodeLinker: pnp',
    )
    const run = vi.fn()
    await expect(setupChanges(root, root + '-state', run).install(confirmation)).rejects.toThrow()
    expect(run).not.toHaveBeenCalled()
  },
)

function npmFixture(manager?: string) {
  const root = fixture()
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ ...JSON.parse(original), packageManager: manager }),
  )
  return root
}
const npmLock = JSON.stringify({
  lockfileVersion: 3,
  packages: { '': { dependencies: { next: '^16' } } },
})
function stageNpm(cwd: string) {
  const pkg = JSON.parse(read(cwd))
  pkg.dependencies['next-intl'] = '^4.17.2'
  writeFileSync(join(cwd, 'package.json'), JSON.stringify(pkg))
  writeFileSync(
    join(cwd, 'package-lock.json'),
    JSON.stringify({
      lockfileVersion: 3,
      packages: {
        '': { dependencies: pkg.dependencies },
        'node_modules/next-intl': { version: '4.17.2' },
      },
    }),
  )
}

it.each(['npm@10.9.4', 'npm@11.20.0', undefined])(
  'installs using npm with declaration %s and checks the resolved version',
  async (manager) => {
    const root = npmFixture(manager)
    if (!manager) writeFileSync(join(root, 'package-lock.json'), npmLock)
    const wizard = setupChanges(root, root + '-state', async (cwd, args, tool) => {
      expect(tool.binary).toBe('npm')
      expect(args).toEqual(
        expect.arrayContaining(['install', '--ignore-scripts', '--workspaces=false']),
      )
      if (cwd !== root) {
        expect(args).toEqual(expect.arrayContaining(['next-intl@^4', '--package-lock-only']))
        if (!manager) expect(read(cwd, 'package-lock.json')).toBe(npmLock)
        return stageNpm(cwd)
      }
      expect(args).toContain('--no-save')
      mkdirSync(join(root, 'node_modules/next-intl'), { recursive: true })
      writeFileSync(
        join(root, 'node_modules/next-intl/package.json'),
        '{"name":"next-intl","version":"4.17.2"}',
      )
    })
    await wizard.install(confirmation)
    expect(wizard.report.intl).toBe('^4.17.2')
    expect(wizard.applied).toBe(false)
  },
)

it('recovers the original npm lock after a restart without overwriting later edits', async () => {
  const root = npmFixture()
  const before = read(root)
  const lock = join(root, 'package-lock.json')
  writeFileSync(lock, npmLock)
  let resolved = ''
  const wizard = setupChanges(root, root + '-state', async (cwd) => {
    if (cwd !== root) return stageNpm(cwd)
    resolved = read(root, 'package-lock.json')
    writeFileSync(lock, 'user edit')
    throw Error('failed')
  })
  await expect(wizard.install(confirmation)).rejects.toMatchObject({ reason: 'conflict' })
  const recovery = setupChanges(root, root + '-state')
  expect(recovery.paths).toEqual(['package-lock.json', 'package.json'])
  expect(() => recovery.undo()).toThrow()
  writeFileSync(lock, resolved)
  recovery.undo()
  expect(read(root)).toBe(before)
  expect(read(root, 'package-lock.json')).toBe(npmLock)
})

it('restores npm files when the installed version differs from the lockfile', async () => {
  const root = npmFixture('npm@11.20.0')
  const before = read(root)
  const wizard = setupChanges(root, root + '-state', async (cwd) => {
    if (cwd !== root) return stageNpm(cwd)
    mkdirSync(join(root, 'node_modules/next-intl'), { recursive: true })
    writeFileSync(
      join(root, 'node_modules/next-intl/package.json'),
      '{"name":"next-intl","version":"4.0.0"}',
    )
  })
  await expect(wizard.install(confirmation)).rejects.toMatchObject({ reason: 'restored' })
  expect(read(root)).toBe(before)
  expect(existsSync(join(root, 'package-lock.json'))).toBe(false)
})

it.each([
  ['npm-shrinkwrap.json', npmLock],
  ['package-lock.json', '{'],
  ['package-lock.json', '{"lockfileVersion":2}'],
  ['yarn.lock', ''],
  ['.npmrc', ''],
])('leaves incompatible npm projects manual for %s', async (name, content) => {
  const root = npmFixture('npm@11.20.0')
  writeFileSync(join(root, name), content)
  const run = vi.fn()
  await expect(setupChanges(root, root + '-state', run).install(confirmation)).rejects.toThrow()
  expect(run).not.toHaveBeenCalled()
})

it('rejects a staged npm resolution outside the proposed dependency range before writing', async () => {
  const root = npmFixture('npm@11.20.0')
  const before = read(root)
  const run = vi.fn(async (cwd: string) => {
    if (cwd === root) throw Error('Unexpected install')
    stageNpm(cwd)
    const lock = JSON.parse(read(cwd, 'package-lock.json'))
    lock.packages['node_modules/next-intl'].version = '4.0.0'
    writeFileSync(join(cwd, 'package-lock.json'), JSON.stringify(lock))
  })
  await expect(
    setupChanges(root, root + '-state', run).install(confirmation),
  ).rejects.toMatchObject({ reason: 'resolve' })
  expect(run).toHaveBeenCalledTimes(1)
  expect(read(root)).toBe(before)
  expect(existsSync(join(root, 'package-lock.json'))).toBe(false)
})

it.each(['4.9.9', '4.17.99', '4.18.0-rc.1', '4.22.0-rc.1', '5.0.0'])(
  'keeps Yarn %s manual without invoking the installer',
  async (version) => {
    const root = yarnFixture(version)
    const run = vi.fn()
    expect(analyzeProject(root).installSupported).toBe(false)
    await expect(setupChanges(root, root + '-state', run).install(confirmation)).rejects.toThrow()
    expect(run).not.toHaveBeenCalled()
  },
)

it.each(['4.18.0', '4.18.1+sha512.abc123', '4.19.0', '4.100.0'])(
  'accepts stable Yarn %s for automatic installation',
  (version) => {
    expect(analyzeProject(yarnFixture(version)).installSupported).toBe(true)
  },
)
