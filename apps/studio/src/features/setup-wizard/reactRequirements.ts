import type { ProjectReport } from '../../../server/setup/analyze'

export function reactRequirements(report: ProjectReport) {
  if (report.workspaceRole === 'root') return 'Run init in the application workspace.'
  if (
    !/^([~^])?19(\.|$)/.test(report.react ?? '') ||
    !/^([~^])?19(\.|$)/.test(report.reactDom ?? '') ||
    !/^([~^])?8(\.|$)/.test(report.vite ?? '')
  )
    return 'Automatic setup requires React 19, React DOM 19 and Vite 8 in this app.'
  if (report.studio) return 'Keep your existing Studio configuration. Review your catalogs below.'
  if (report.libraries.some((name) => name !== 'use-intl'))
    return 'Review the existing translation runtime. Connect compatible JSON catalogs below.'
  if (!report.studioDependency)
    return 'Add dev-i18n-studio to this app as a development dependency.'
  if (!report.runtimeUseIntl || !/^([~^])?4(\.\d+){0,2}$/.test(report.useIntl ?? ''))
    return 'Declare use-intl 4 in this app’s dependencies before applying changes.'
  return ''
}
