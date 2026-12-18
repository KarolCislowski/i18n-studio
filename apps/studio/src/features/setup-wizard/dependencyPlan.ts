import type { ProjectReport } from '../../../server/setup/analyze'

const tools = new Map([
  ['Yarn', { command: 'yarn add', lock: 'yarn.lock' }],
  ['npm', { command: 'npm install', lock: 'package-lock.json' }],
  ['pnpm', { command: 'pnpm add', lock: 'pnpm-lock.yaml' }],
  ['Bun', { command: 'bun add', lock: 'bun.lock' }],
])
const workspaceNotes = {
  standalone: '',
  root: 'This directory is a workspace root. Confirm which package owns the app before installing.',
  member:
    'Add next-intl to this app in the workspace. Review the shared lockfile at the workspace root.',
  unmatched:
    'The app is outside the declared workspace patterns. Check package ownership before installing.',
  unknown: 'Confirm workspace membership and the shared lockfile location before installing.',
}

export function dependencyPlan(project: ProjectReport) {
  const { manager, managerVersion, lockfiles, intl, runtimeIntl } = project
  const tool = tools.get(manager)
  const notes: string[] = []
  const action = runtimeIntl ? 'Keep' : intl ? 'Move' : 'Add'
  if (action === 'Keep')
    notes.push('next-intl is already declared. Only configuration changes are proposed.')
  else {
    if (action === 'Move')
      notes.push(
        'Move next-intl from devDependencies to dependencies and keep the declared version.',
      )
    if (project.workspace) notes.push(workspaceNotes[project.workspaceRole])
    if (project.conflictingManagers || lockfiles.length > 1)
      notes.push(
        'Package manager or lockfile conflict. Reconcile the declarations and lockfiles before installing.',
      )
    if (project.irregularLock)
      notes.push(
        'A lockfile path is a link or a special file. Check its location before installing.',
      )
    if (project.pnp)
      notes.push('Check Yarn Plug’n’Play compatibility with Next.js before installation.')
    if (!tool || project.unsupportedManager)
      notes.push('Confirm the package manager before installing next-intl.')
  }
  const member =
    project.workspaceRole === 'member' &&
    action === 'Add' &&
    !project.conflictingManagers &&
    !project.irregularLock &&
    !project.unsupportedManager &&
    lockfiles.length <= 1
  const command = tool && (member || !notes.length) ? tool.command + ' next-intl@^4' : null
  const locks = lockfiles.map((item) => ({
    ...item,
    action: runtimeIntl ? 'Keep' : command && !member ? 'Update' : 'Review',
  }))
  if (command && tool && !member && !locks.length)
    locks.push({ path: tool.lock, scope: 'App', action: 'Create' })
  return {
    notes,
    command,
    dependency: {
      action,
      canInstall:
        !!command &&
        !project.workspace &&
        project.installSupported &&
        (manager === 'pnpm' || manager === 'Yarn' || manager === 'npm'),
      version: intl ?? '^4',
      managerName: manager,
      manager: [manager, managerVersion].filter(Boolean).join(' '),
      lockfiles: locks,
      workspace: project.workspaceRole,
    },
  }
}
