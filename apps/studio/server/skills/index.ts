import { parseArgs } from 'node:util'
import { loadBundle } from './bundle'
import { skillManager } from './manager'

export function skillsCommand(root: string, bundleRoot: string, args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { target: { type: 'string' }, apply: { type: 'string' } },
  })
  const [action] = positionals
  const bundle = loadBundle(bundleRoot)
  const usage =
    'Usage: dev-i18n-studio skills init --target codex,claude,copilot | update | remove [--target NAME] | undo | recover | doctor | export. Confirm a preview with --apply REVISION.'
  if (positionals.length !== 1) throw Error(usage)
  const manager = skillManager(root, bundle)
  function output(data: unknown, code = 0) {
    process.stdout.write(JSON.stringify(data, null, 2) + '\n')
    return code
  }
  if (action === 'export' || action === 'doctor') {
    if (Object.keys(values).length) throw Error(usage)
    if (action === 'export') return output(bundle)
    const health = manager.doctor()
    return output(health, health.issues.length ? 1 : 0)
  }
  if (
    action !== 'init' &&
    action !== 'update' &&
    action !== 'remove' &&
    action !== 'undo' &&
    action !== 'recover'
  )
    throw Error(usage)
  const request = { action, targets: values.target?.split(',') ?? [] } as const
  return output(
    values.apply === undefined ? manager.preview(request) : manager.apply(request, values.apply),
  )
}
