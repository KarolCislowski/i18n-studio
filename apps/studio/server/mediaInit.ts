import { requireEditRuntime } from './integrations/editRuntime'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { mediaFiles } from '../src/features/media'
import { mediaUpgrade } from './media/upgrade'
import { loadProject } from './project'

export async function mediaInit(root: string, args: string[]) {
  const [action, flag, revision] = args
  if (
    !(action === 'init' && args.length === 1) &&
    !(
      (action === 'upgrade' || action === 'undo' || action === 'recover') &&
      (args.length === 1 || (args.length === 3 && flag === '--apply' && revision))
    )
  )
    throw Error('Usage: dev-i18n-studio media init | media upgrade|undo|recover [--apply REVISION]')
  const project = await loadProject(root)
  const directory = join(project.directory, 'media')
  if (action !== 'init') {
    const manager = mediaUpgrade(root, relative(root, directory).split(sep).join('/'))
    const result = revision ? manager.apply(action, revision) : manager.preview(action)
    process.stdout.write(JSON.stringify(result, null, 2) + '\n')
    return
  }
  const files = mediaFiles(project.client.fallbacks, requireEditRuntime(root))
  try {
    mkdirSync(directory)
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST')
      throw Error(relative(root, directory) + ' already exists. No files were changed.')
    throw error
  }
  for (const [name, content] of Object.entries(files))
    writeFileSync(join(directory, name), content, { flag: 'wx' })
  console.log('Created ' + relative(root, directory) + '. Add your media to manifest.json.')
}
