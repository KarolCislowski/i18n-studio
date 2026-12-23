import { resolve } from 'node:path'
import { newIssues, readBaseline } from './baseline'
import type { Report, scanText } from './report'

export function auditOptions(root: string, args: string[]) {
  if (!args.length) return { trusted: false }
  const [trust, flag, file] = args
  if (trust === '--trusted-config') {
    if (args.length === 1) return { trusted: true }
    if (args.length === 3 && flag === '--baseline' && file?.trim() && !file.startsWith('-'))
      return { trusted: true, baseline: readBaseline(resolve(root, file)) }
  }
  throw Error('Usage: dev-i18n-studio audit [--trusted-config [--baseline FILE]]')
}

type SourceScan = Awaited<ReturnType<typeof scanText>>

export function auditResult(scan: SourceScan | Report, baseline?: ReturnType<typeof readBaseline>) {
  const report = 'issues' in scan ? { ...scan, scope: 'project' } : sourceReport(scan)
  const fresh =
    baseline && report.complete ? new Set(newIssues(report.issues, baseline)) : undefined
  const issues = report.issues.map((issue) => ({
    ...issue,
    status: !fresh ? 'unclassified' : fresh.has(issue) ? 'new' : 'known',
  }))
  const count = fresh?.size ?? issues.length
  return {
    output: { ...report, issues },
    exitCode: !report.complete ? 2 : count ? 1 : 0,
  }
}

function sourceReport({ hardcoded, ...stats }: SourceScan) {
  return {
    version: 1,
    scope: 'sources',
    complete: stats.skippedText === 0,
    ...stats,
    issues: hardcoded,
  }
}
