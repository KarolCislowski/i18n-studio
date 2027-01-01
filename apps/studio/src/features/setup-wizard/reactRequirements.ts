import type { ProjectReport } from '../../../server/setup/analyze'

export function reactRequirements(report: ProjectReport) {
  if (report.workspaceRole === 'root') return 'Run init in the application workspace.'
  if (
    !/^([~^])?19(\.|$)/.test(report.react ?? '') ||
    !/^([~^])?19(\.|$)/.test(report.reactDom ?? '') ||
    !/^([~^])?8(\.|$)/.test(report.vite ?? '')
  )
    return 'Automatic setup requires React 19, React DOM 19 and Vite 8 in this app.'
  switch (report.i18next) {
    case 'mixed':
      return 'Multiple translation runtimes detected. Check which runtime this app uses before editing.'
    case 'paired':
      if (report.studio)
        return 'Keep your existing Studio configuration. Review your catalogs below.'
      if (!report.studioDependency)
        return 'Detected react-i18next with i18next. Add dev-i18n-studio to this app as a development dependency.'
      return (
        report.nativeSetup?.issue ??
        (report.nativeSetup ? '' : 'Choose a React + Vite application for i18next setup.')
      )
    case 'missing-core':
      return 'Missing i18next in this app’s package.json. Check where the i18next instance is configured.'
    case 'missing-binding':
      return 'Missing react-i18next in this app’s package.json. Check whether the app uses i18next directly.'
    case 'development-only':
      return 'Check that both i18next and react-i18next are in dependencies for this app.'
    case 'next':
      return 'Detected next-i18next. Check the application framework before continuing.'
  }
  if (report.studio) return 'Keep your existing Studio configuration. Review your catalogs below.'
  if (report.libraries.some((name) => name !== 'use-intl'))
    return 'Review the existing translation runtime. Connect compatible JSON catalogs below.'
  if (!report.studioDependency)
    return 'Add dev-i18n-studio to this app as a development dependency.'
  if (!report.runtimeUseIntl || !/^([~^])?4(\.\d+){0,2}$/.test(report.useIntl ?? ''))
    return 'Declare use-intl 4 in this app’s dependencies before applying changes.'
  return ''
}
