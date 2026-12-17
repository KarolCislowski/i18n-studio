import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, writeFileSync } from 'node:fs'
import type { Issue } from './report'

function fingerprint(issue: Issue) {
  const identity =
    issue.code === 'hardcoded'
      ? [issue.code, issue.path, issue.component, issue.kind, issue.role, issue.text]
      : issue.code === 'mismatch'
        ? [issue.code, issue.locale, issue.key, issue.reference, issue.problem]
        : [issue.code, issue.locale, issue.key]
  return createHash('sha256').update(JSON.stringify(identity)).digest('hex')
}
type Baseline = { version: 1; fingerprints: string[] }
export function capture(issues: Issue[]): Baseline {
  return { version: 1, fingerprints: issues.map(fingerprint).sort() }
}
export function newIssues(issues: Issue[], baseline: Baseline) {
  const remaining = new Map<string, number>()
  for (const id of baseline.fingerprints) remaining.set(id, (remaining.get(id) ?? 0) + 1)
  return issues.filter((issue) => {
    const id = fingerprint(issue)
    const count = remaining.get(id)
    if (!count) return true
    remaining.set(id, count - 1)
    return false
  })
}

export function readBaseline(path: string): Baseline {
  try {
    if (lstatSync(path).isFile()) {
      const data = JSON.parse(readFileSync(path, 'utf8'))
      if (
        data?.version === 1 &&
        Array.isArray(data.fingerprints) &&
        data.fingerprints.every(
          (id: unknown) => typeof id === 'string' && /^[a-f0-9]{64}$/.test(id),
        )
      )
        return data
    }
  } catch {
    throw Error('Cannot read baseline JSON from ' + path)
  }
  throw Error('Invalid baseline. Expected version 1 and SHA-256 fingerprints in ' + path)
}
export function writeBaseline(path: string, issues: Issue[]) {
  try {
    writeFileSync(path, JSON.stringify(capture(issues), null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
      flush: true,
    })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw Error('The baseline already exists. Choose a new file.')
    throw error
  }
}
