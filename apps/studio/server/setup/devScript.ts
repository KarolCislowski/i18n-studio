import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  devCommand,
  validPort,
  defaultLaunch,
  type Launch,
} from '../../src/features/setup-wizard/launch'
import type { Change } from './recovery'

const key = 'dev:i18n'
const hooks = ['pre' + key, 'post' + key]
function manifest(root: string) {
  const path = join(root, 'package.json')
  const stat = lstatSync(path)
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 400000) throw Error('Unsupported manifest')
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(path))
}

function insertScript(source: string, port: number) {
  const pkg = JSON.parse(source)
  const scripts = pkg.scripts
  if (
    scripts !== undefined &&
    (!scripts ||
      typeof scripts !== 'object' ||
      Array.isArray(scripts) ||
      [key, ...hooks].some((name) => Object.hasOwn(scripts, name)))
  )
    throw Error('Existing package script')
  const command = devCommand(port)
  const indent = source.match(/\n([ \t]+)"/)?.[1] ?? ''
  const line = indent ? (source.includes('\r\n') ? '\r\n' : '\n') : ''
  const entry = JSON.stringify(key) + (indent ? ': ' : ':') + JSON.stringify(command)
  const member = scripts
    ? entry
    : '"scripts": {' + line + indent.repeat(2) + entry + line + indent + '}'
  const header = scripts ? /"scripts"\s*:\s*\{/ : /^\s*\{/
  const updated = source.replace(
    header,
    (start) =>
      start +
      line +
      indent.repeat(scripts ? 2 : 1) +
      member +
      (Object.keys(scripts ?? pkg).length ? ',' : line + (scripts ? indent : '')),
  )
  if (!isDeepStrictEqual(JSON.parse(updated), { ...pkg, scripts: { ...scripts, [key]: command } }))
    throw Error('Cannot safely insert script')
  return updated
}

export function scriptSource(root: string) {
  try {
    const source = manifest(root)
    insertScript(source, defaultLaunch.appPort)
    return source
  } catch {
    return undefined
  }
}

function installedScript(root: string, port: number) {
  try {
    const { scripts } = JSON.parse(manifest(root))
    return (
      scripts?.[key] === devCommand(port) && !hooks.some((name) => Object.hasOwn(scripts, name))
    )
  } catch {
    return false
  }
}

export function scriptChange(source: string | undefined, port: number): Change {
  if (!source) throw Error('Cannot add dev:i18n')
  return { path: 'package.json', from: source, to: insertScript(source, port) }
}

export function validScriptUndo(change: Change) {
  if (typeof change.to !== 'string' || typeof change.from !== 'string') return false
  try {
    const command = JSON.parse(change.from).scripts[key]
    const port = Number(command.split(' ').at(-1))
    return validPort(port) && insertScript(change.to, port) === change.from
  } catch {
    return false
  }
}

export function verifiedLaunch(root: string, launch: Launch): Launch {
  if (!launch.script || installedScript(root, launch.appPort)) return launch
  return { appPort: launch.appPort, studioPort: launch.studioPort }
}
