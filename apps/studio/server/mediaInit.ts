import { mkdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { mediaFiles } from '../src/features/media'
import { loadProject } from './project'

export async function mediaInit(root: string, args: string[]) {
  if (args.length !== 1 || args[0] !== 'init') throw Error('Usage: dev-i18n-studio media init')
  const project = await loadProject(root)
  const directory = join(project.directory, 'media')
  const files = mediaFiles(project.client.fallbacks)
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
