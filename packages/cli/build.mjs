import { cpSync, rmSync } from 'node:fs'
if (!process.argv.includes('--integration')) {
  rmSync('dist/studio', { recursive: true, force: true })
  cpSync('../../apps/studio/dist', 'dist/studio', {
    recursive: true,
    filter: (source) => !source.endsWith('/server'),
  })
  rmSync('dist/server', { recursive: true, force: true })
  cpSync('../../apps/studio/dist/server', 'dist/server', { recursive: true })
}
cpSync('src/inspection.css', 'dist/inspection.css')
