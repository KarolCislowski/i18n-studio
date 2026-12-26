import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { loaders } from '../integrations/loaders'
import { loadProject } from '../project'
import { scanExclusions } from '../setup/scanExclusions'
import { metadataStore } from '../metadata'
import { batchJournal } from '../refactoring/journal'
import { newIssues, readBaseline, writeBaseline } from './baseline'
import { auditOptions, auditResult } from './audit'
import type { Issue } from './report'

function issueCount(count: number) {
  return count + (count === 1 ? ' issue' : ' issues')
}

function describe(issue: Issue) {
  if (issue.code === 'hardcoded')
    return (
      issue.path +
      ':' +
      issue.line +
      ':' +
      issue.column +
      ' hardcoded ' +
      issue.kind +
      ' ' +
      JSON.stringify(issue.text)
    )
  return (
    issue.locale +
    ' ' +
    issue.key +
    ' ' +
    issue.code +
    (issue.code === 'mismatch' ? ' (vs ' + issue.reference + ') ' + issue.problem : '')
  )
}
async function catalogs(root: string) {
  if (!existsSync(join(root, 'i18n-studio.config.ts')))
    throw Error('Missing i18n-studio.config.ts. Run dev-i18n-studio init first.')
  const project = await loadProject(root)
  const locales = Object.keys(project.client.languages)
  const storage = await loaders.storage()
  const rows = storage.open(project.directory, locales, project.featureCatalogs).list()
  return { locales, rows, directory: project.directory }
}
export async function healthCommand(root: string, args: string[]) {
  const [command, ...options] = args
  const audit = command === 'audit' ? auditOptions(root, options) : undefined
  const [flag, file = ''] = options
  const baseline =
    command === 'check' &&
    options.length === 2 &&
    (flag === '--baseline' || flag === '--write-baseline') &&
    file.trim() &&
    !file.startsWith('-')
      ? resolve(root, file)
      : undefined
  if (
    command === 'report'
      ? options.length !== 2 || flag !== '--format' || file !== 'json'
      : !audit && options.length && !baseline
  )
    throw Error(
      'Usage: dev-i18n-studio check [--baseline FILE | --write-baseline FILE] | scan | doctor | report --format json',
    )
  const project = command === 'scan' || audit?.trusted === false ? undefined : await catalogs(root)
  try {
    await import('typescript')
  } catch {
    throw Error('Install TypeScript as a development dependency to scan project sources.')
  }
  scanExclusions(root)
  metadataStore(root).exclusions()
  if (command === 'doctor' || audit?.trusted) batchJournal(root).ensureReady()
  if (command === 'doctor' && project) {
    console.log(
      'Studio configuration OK · ' +
        project.locales.length +
        ' languages · ' +
        project.rows.length +
        ' keys',
    )
    console.log('TypeScript, catalogs, exclusions and batch recovery OK.')
    return 0
  }
  const { readReport, scanText } = await import('./report')
  if (audit) {
    const scan = project
      ? await readReport(root, project.locales, project.rows, project.directory)
      : await scanText(root)
    const result = auditResult(scan, audit.baseline)
    process.stdout.write(JSON.stringify(result.output) + '\n')
    return result.exitCode
  }
  if (!project) {
    const report = await scanText(root)
    for (const item of report.hardcoded) console.log(describe(item))
    console.log(
      report.scanned +
        ' files scanned · ' +
        report.hardcoded.length +
        ' occurrences · ' +
        report.repeated.length +
        ' repeated phrases · ' +
        report.excluded +
        ' excluded · ' +
        report.skippedText +
        ' skipped',
    )
    return 0
  }
  const report = await readReport(root, project.locales, project.rows, project.directory)
  if (command === 'report') {
    process.stdout.write(JSON.stringify(report) + '\n')
    return 0
  }
  if (!report.complete)
    throw Error('Incomplete source scan. Check skipped entries with report --format json.')
  if (baseline && flag === '--write-baseline') {
    writeBaseline(baseline, report.issues)
    console.log('Saved baseline with ' + issueCount(report.issues.length) + '.')
    return 0
  }
  const issues = baseline ? newIssues(report.issues, readBaseline(baseline)) : report.issues
  for (const issue of issues) console.log(describe(issue))
  console.log(
    baseline
      ? issues.length + ' new · ' + (report.issues.length - issues.length) + ' known'
      : issueCount(issues.length),
  )
  return issues.length ? 1 : 0
}
