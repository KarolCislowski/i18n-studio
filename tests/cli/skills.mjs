import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

export function verifySkills(dir, installed) {
  const home = mkdtempSync(join(tmpdir(), 'studio-skills-'))
  const entry = join(dir, '.agents/skills/i18n-studio-audit/SKILL.md')
  const manifest = join(dir, '.i18n-studio/skills-manifest.json')
  const run = (args, code = 0) => {
    const result = spawnSync(join(dir, 'node_modules/.bin/dev-i18n-studio'), ['skills', ...args], {
      cwd: dir,
      env: { ...process.env, HOME: home, USERPROFILE: home },
      encoding: 'utf8',
    })
    assert.equal(result.status, code, result.stderr + result.stdout)
    return result.stdout
  }
  const apply = (args) => {
    const preview = JSON.parse(run(args))
    assert.ok(preview.revision)
    run([...args, '--apply', preview.revision])
  }
  try {
    assert.ok(!existsSync(entry) && !existsSync(manifest))
    const exported = JSON.parse(run(['export']))
    const source = readFileSync(join(installed, 'skills/i18n-studio-audit/SKILL.md'), 'utf8')
    assert.equal(exported.files['i18n-studio-audit/SKILL.md'], source)
    const args = ['init', '--target', 'codex']
    const plan = JSON.parse(run(args))
    assert.ok(!existsSync(entry) && !existsSync(manifest))
    run([...args, '--apply', 'outdated'], 2)
    assert.ok(!existsSync(entry))
    run([...args, '--apply', plan.revision])
    const index = JSON.parse(readFileSync(join(installed, 'skills/bundle.json'), 'utf8'))
    assert.equal(exported.version, index.version)
    assert.equal(Object.keys(index.skills).length, 8)
    for (const [name, files] of Object.entries(index.skills)) {
      for (const file of files) {
        const relative = name + '/' + file
        const content = readFileSync(join(installed, 'skills', relative), 'utf8')
        assert.equal(exported.files[relative], content)
        assert.equal(readFileSync(join(dir, '.agents/skills', relative), 'utf8'), content)
      }
    }
    run(['doctor'])
    assert.equal(JSON.parse(run(['update'])).changes.length, 0)
    writeFileSync(entry, 'Local edits')
    run(['doctor'], 1)
    run(['remove'], 2)
    assert.equal(readFileSync(entry, 'utf8'), 'Local edits')
    writeFileSync(entry, source)
    apply(['remove'])
    assert.ok(!existsSync(entry) && !existsSync(manifest))
    apply(['undo'])
    assert.equal(readFileSync(entry, 'utf8'), source)
    apply(['remove'])
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}
