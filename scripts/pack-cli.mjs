import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: { yarn: { type: 'boolean' } } })
const source = resolve('packages/cli')
const temporary = mkdtempSync(join(tmpdir(), 'studio-package-'))
try {
  const stage = join(temporary, 'package')
  const manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'))
  delete manifest.devDependencies
  delete manifest.scripts
  for (const path of [...manifest.files, 'README.md']) {
    cpSync(join(source, path), join(stage, path), { recursive: true })
  }
  cpSync('LICENSE', join(stage, 'LICENSE'))
  writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n')
  const [{ filename, integrity }] = JSON.parse(
    execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', temporary], {
      cwd: stage,
      encoding: 'utf8',
    }),
  )
  const archive = join(temporary, filename)
  execFileSync(process.execPath, ['tests/cli/consumer.mjs', archive], { stdio: 'inherit' })
  if (values.yarn) {
    execFileSync(process.execPath, ['tests/cli/consumer.mjs', archive, '--yarn'], {
      stdio: 'inherit',
    })
  }
  mkdirSync('dist', { recursive: true })
  const output = resolve('dist', filename)
  cpSync(archive, output)
  console.log(output, integrity)
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
