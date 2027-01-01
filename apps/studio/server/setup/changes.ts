import { nativeCatalog } from './nativeCatalog'
import { reactLoaders } from '../integrations/loaders'
import { reactPlan, ReactReviewError } from './reactPlan'
import { reactRequirements } from '../../src/features/setup-wizard/reactRequirements'
import { setupAgents } from './agents'
import { mediaDiscovery } from '../media/discovery'
import { workspaceSettings } from '../workspaces'
import { fileReviews } from '../refactoring/reviews'
import { scanSession, type ScanOptions } from './scanSession'
import { resolveProject } from '../project'
import { studioSettings } from '../../src/features/setup-wizard/livePreview'
import { defaultLaunch, type Launch } from '../../src/features/setup-wizard/launch'
import { scriptChange, scriptSource } from './devScript'
import { applyCustomFiles } from './customFiles'
import { installationInfo, maintenancePlan } from './maintenance'
import { existingCatalogs, currentSelection, type CatalogSelection } from './existing'
import { prepareMigration, migrationReason, type MigrationReview } from './urlMigration'
import { verifyViewPages } from '../../src/features/setup-wizard/viewRoutes'
import { nextFramework } from './routes'
import { alreadyRestored, verifyIntegration } from './verification'
import { runPackageTool } from './packageTool'
import { recoveryStore, type Change } from './recovery'
import { randomUUID } from 'node:crypto'
import { lstatSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  commit,
  reverse,
  verifyDestinations,
  cleanup,
  matches,
  RecoveryConflict,
} from './fileChanges'
import { installDependency, packageSnapshot } from './install'
import { isDeepStrictEqual } from 'node:util'
import { analyzeProject, analyzeStack } from './analyze'
import {
  canApply,
  canCreateOnly,
  integrationPlan,
} from '../../src/features/setup-wizard/integrationPlan'
import { validatedPolicy } from './policy'
import { configuredCatalogs, generatedInstallation } from './configuredCatalogs'

export function setupChanges(
  directory: string,
  stateDirectory?: string,
  run = runPackageTool,
  bundleRoot = resolve(import.meta.dirname, '../../skills'),
) {
  const root = resolve(directory)
  const native = nativeCatalog(root)
  const agents = setupAgents(root, bundleRoot)
  const original = lstatSync(root)
  function checkRoot() {
    const current = lstatSync(root)
    if (!current.isDirectory() || original.ino !== current.ino || original.dev !== current.dev)
      throw Error('Project directory changed')
  }
  let connection: CatalogSelection | undefined
  const reviews = fileReviews(root, stateDirectory)
  let discovery: { id: string; session: ReturnType<typeof mediaDiscovery> } | undefined
  const runScan = scanSession()
  let scan: Awaited<ReturnType<typeof import('./copyReview').scanCopy>> | undefined
  function activeScan() {
    checkRoot()
    store.check()
    if (
      installing ||
      store.current ||
      !scan?.project ||
      !isDeepStrictEqual(scan.project, configuredCatalogs(root, report))
    )
      throw Error('Scan expired')
    return scan
  }
  let maintenance: { id: string; plan: ReturnType<typeof maintenancePlan> } | undefined
  let migration: { id: string; plan: ReturnType<typeof prepareMigration> } | undefined
  let react:
    | {
        id: string
        input: unknown
        inventory: Awaited<ReturnType<typeof reactRoutes>>
        plan: ReturnType<typeof reactPlan>
      }
    | undefined
  async function reactRoutes(signal?: AbortSignal) {
    const revision = reviewId
    function check() {
      checkRoot()
      store.check()
      if (
        installing ||
        store.current ||
        reviewId !== revision ||
        !isDeepStrictEqual(report, analyzeProject(root))
      )
        throw Error('Project changed')
    }
    check()
    const adapter = await reactLoaders.framework()
    const result = await adapter.scanRoutes(root, signal)
    check()
    return result
  }
  let reviewId = randomUUID()
  let installing = false
  let report = analyzeProject(root)
  let manifest = scriptSource(root)
  let snapshot = packageSnapshot(root, report)
  function recheck() {
    react = undefined
    agents.reset()
    maintenance = undefined
    connection = undefined
    migration = undefined
    scan = undefined
    const next = analyzeProject(root)
    manifest = scriptSource(root)
    snapshot = packageSnapshot(root, next)
    report = next
    reviewId = randomUUID()
  }
  const store = recoveryStore(root, stateDirectory)
  function applyFiles(changes: Change[], dirs: string[], launch?: Launch, manual = false) {
    reviews.ensureReady()
    if (launch?.script) {
      const update = scriptChange(manifest, launch.appPort)
      if (!matches(root, update)) throw Error('Package changed during review')
      changes = [...changes, update]
    }
    store.begin(reverse(changes), dirs, manual)
    commit(root, changes)
    store.phase('applied')
  }
  function finish() {
    recheck()
    store.clear()
  }
  return {
    get configured() {
      if (installing || (store.current && store.current.phase !== 'applied')) return null
      try {
        checkRoot()
        store.check()
        return configuredCatalogs(root, report)
      } catch {
        return null
      }
    },
    preview(input: unknown) {
      checkRoot()
      store.check()
      const generated =
        !installing &&
        (!store.current || store.current.phase === 'applied') &&
        generatedInstallation(root, report)
      if (
        !generated ||
        generated.missing.length ||
        !generated.project.livePreview ||
        !isDeepStrictEqual(input, generated.project.launch ?? defaultLaunch)
      )
        throw Error('Review live preview settings')
      return resolveProject(root, studioSettings(generated.project.directory, generated.policy))
    },
    get connectionStatus() {
      const project = this.configured
      return {
        ...(project?.launch ? { launch: project.launch } : {}),
        configured: !!project,
        livePreview: !!project?.livePreview,
      }
    },
    resource(input: unknown) {
      checkRoot()
      store.check()
      if (installing || store.current) throw Error('Resolve previous changes first')
      return native.resource(input)
    },
    existing() {
      checkRoot()
      store.check()
      if (installing || store.current) throw Error('Resolve previous changes first')
      if (report.i18next || analyzeStack(root).i18next)
        return { installation: null, catalogs: [], skipped: [], i18next: native.preview() }
      const installation = installationInfo(root, report)
      return {
        installation,
        ...(installation ? { catalogs: [], skipped: [] } : existingCatalogs(root)),
      }
    },
    maintenance(input: unknown) {
      maintenance = undefined
      checkRoot()
      store.check()
      if (installing || store.current || !isDeepStrictEqual(report, analyzeProject(root)))
        throw Error('Review unavailable')
      const plan = maintenancePlan(root, report, input)
      const id = randomUUID()
      maintenance = { id, plan }
      return {
        id,
        files: plan.files,
        readiness: 'readiness' in plan ? plan.readiness?.report : undefined,
      }
    },
    connect(input: unknown) {
      const selection = this.existing().catalogs.find((row) => isDeepStrictEqual(input, row))
      if (!selection || this.configured) throw Error('Catalog selection changed')
      connection = selection
    },
    get editor() {
      const generated = this.configured
      if (generated || !connection || installing || store.current) return generated
      try {
        checkRoot()
        store.check()
        return !analyzeStack(root).i18next && currentSelection(root, connection) ? connection : null
      } catch {
        return null
      }
    },
    get verification() {
      const record = store.current
      if (record?.phase !== 'applied') return null
      try {
        checkRoot()
        store.check()
      } catch {
        return null
      }
      return verifyIntegration(root, record.changes, record.version === 1 && record.manual)
    },
    get report() {
      return {
        ...report,
        scriptAvailable:
          !!manifest && matches(root, { path: 'package.json', from: manifest, to: undefined }),
      }
    },
    get applied() {
      return !installing && !!store.current
    },
    get packageRecovery() {
      return store.current?.version === 2 && !installing
    },
    get interrupted() {
      return !!store.current && store.current.phase !== 'applied'
    },
    get revision() {
      return store.current?.id ?? reviewId
    },
    get paths() {
      return installing ? [] : (store.current?.changes.map((change) => change.path) ?? [])
    },
    async install(input: unknown) {
      reviews.ensureReady()
      if (installing || !snapshot || !isDeepStrictEqual(input, { confirm: true }))
        throw Error('Installation unavailable')
      const expected = snapshot
      function check() {
        checkRoot()
        store.check()
        if (
          store.current ||
          !isDeepStrictEqual(report, analyzeProject(root)) ||
          !isDeepStrictEqual(expected, packageSnapshot(root, report))
        )
          throw Error('Dependency review expired')
      }
      check()
      installing = true
      try {
        await installDependency(root, expected, run, check, checkRoot, store)
        recheck()
      } finally {
        installing = false
      }
    },
    async media(input: unknown) {
      checkRoot()
      store.check()
      const generated = this.configured && generatedInstallation(root, report)
      if (!generated || installing || store.current)
        throw Error('Keep setup before importing media.')
      const { directory, locales } = generated.project
      const links = generated.policy.lifecycle?.fallbacks ?? {}
      const id = JSON.stringify([this.revision, directory, locales, links])
      if (discovery?.id !== id)
        discovery = {
          id,
          session: mediaDiscovery(root, resolve(root, directory), locales, links, reviews),
        }
      return discovery.session.handle(input)
    },
    workspaces(input: unknown) {
      checkRoot()
      if (installing || store.current) throw Error('Finish setup recovery first.')
      return workspaceSettings(root, input)
    },
    async scan(options: ScanOptions = {}) {
      scan = undefined
      const revision = this.revision
      const project = this.configured
      const check = () => {
        checkRoot()
        store.check()
        if (
          installing ||
          store.current ||
          this.revision !== revision ||
          !isDeepStrictEqual(project, this.configured)
        )
          throw Error('Scan unavailable')
      }
      check()
      scan = await runScan(
        options,
        async (index, signal) => {
          const { scanCopy } = await import('./copyReview')
          return scanCopy(root, project, index, signal, options.progress, reviews)
        },
        check,
      )
      return scan.report
    },
    excludeCopy(input: unknown) {
      checkRoot()
      store.check()
      if (installing || store.current || !scan) throw Error('Scan expired')
      scan.exclude(input)
      scan = undefined
    },
    async fileReview(input: unknown) {
      checkRoot()
      store.check()
      if (installing || store.current) throw Error('Resolve setup first')
      const result = await reviews.query(input)
      if (result && 'changed' in result) scan = undefined
      return result
    },
    reviewCopy(input: unknown) {
      return activeScan().review(input)
    },
    applyCopy(input: unknown) {
      activeScan().apply(input)
      scan = undefined
    },
    agents(input: unknown) {
      checkRoot()
      store.check()
      if (installing || store.current) throw Error('Finish setup recovery first.')
      return agents.inspect(input)
    },
    reactRoutes,
    async reactReview(input: unknown) {
      react = undefined
      const issue = reactRequirements(report)
      if (issue) throw new ReactReviewError(issue)
      const inventory = await reactRoutes()
      const plan = reactPlan(root, report, inventory, input)
      const id = randomUUID()
      react = { id, input, inventory, plan }
      return { id, files: plan.changes }
    },
    routes() {
      checkRoot()
      store.check()
      if (installing || store.current) throw Error('Route preview unavailable')
      return nextFramework.scanRoutes(root)
    },
    refresh() {
      if (installing) throw Error('Installation in progress')
      checkRoot()
      store.check()
      if (store.current) throw Error('Resolve previous changes before refreshing')
      recheck()
    },
    migration(input: unknown): MigrationReview {
      migration = undefined
      try {
        checkRoot()
        store.check()
        if (installing || store.current || !isDeepStrictEqual(report, analyzeProject(root)))
          throw Error('Project changed')
        const plan = prepareMigration(root, report, input)
        const id = randomUUID()
        migration = { id, plan }
        return { id, moves: plan.moves, files: plan.files }
      } catch (error) {
        return { reason: migrationReason(error), moves: [], files: [] }
      }
    },
    apply(payload: unknown) {
      if (installing) throw Error('Installation in progress')
      checkRoot()
      if (store.current || !isDeepStrictEqual(report, analyzeProject(root)))
        throw Error('Project changed')
      let setup = payload
      let extra: Change[] = []
      if (payload && typeof payload === 'object' && 'skills' in payload) {
        if (!('setup' in payload) || Object.keys(payload).length !== 2)
          throw Error('Invalid setup review')
        setup = payload.setup
        extra = agents.confirmed(payload.skills)
      }
      const input = setup
      function combined(changes: Change[], dirs: string[], launch?: Launch, manual = false) {
        const all = [...changes, ...extra]
        const directories = [...new Set([...dirs, ...verifyDestinations(root, extra)])].sort()
        if (Buffer.byteLength(JSON.stringify({ changes: all, dirs: directories })) > 950000)
          throw Error('Setup exceeds recovery size limit.')
        applyFiles(all, directories, launch, manual)
      }
      if (input && typeof input === 'object' && 'react' in input) {
        const reviewed = react
        if (!reviewed || !isDeepStrictEqual(input, { react: reviewed.id }))
          throw Error('Review React setup first')
        const plan = reactPlan(root, report, reviewed.inventory, reviewed.input)
        if (!isDeepStrictEqual(plan, reviewed.plan)) throw Error('React files changed')
        react = undefined
        return combined(plan.changes, plan.dirs)
      }
      if (input && typeof input === 'object' && 'maintenance' in input) {
        if (input !== payload) throw Error('Invalid maintenance request')
        const reviewed = maintenance
        if (!reviewed || !isDeepStrictEqual(input, { maintenance: reviewed.id }))
          throw Error('Review maintenance first')
        const plan = maintenancePlan(root, report, reviewed.plan.input)
        if (!isDeepStrictEqual(plan, reviewed.plan)) throw Error('Installation changed')
        maintenance = undefined
        return applyFiles(plan.changes, plan.dirs)
      }
      if (input && typeof input === 'object' && 'migration' in input) {
        const reviewed = migration
        if (!reviewed || !isDeepStrictEqual(input, { migration: reviewed.id }))
          throw Error('Review URL changes first')
        const plan = prepareMigration(root, report, reviewed.plan.policy)
        if (!isDeepStrictEqual(plan, reviewed.plan)) throw Error('Migration changed')
        migration = undefined
        return combined(plan.changes, plan.dirs, plan.policy.launch)
      }
      const partial = !!input && typeof input === 'object' && 'createOnly' in input
      if (partial && Object.keys(input).length !== 1) throw Error('Invalid partial setup')
      const policy = validatedPolicy(partial ? input.createOnly : input)
      if (partial && extra.some((file) => file.from !== undefined))
        throw Error('Cannot change existing agent files in create-only mode.')
      if (partial && policy.livePreview) throw Error('Live preview requires full setup')
      if (policy.viewPaths) verifyViewPages(nextFramework.scanRoutes(root), policy.viewPaths)
      const { files } = integrationPlan(report, policy)
      if (!(partial ? canCreateOnly(report, files) : canApply(report, files)))
        throw Error('Manual setup required')
      const selected = partial ? files.filter((file) => file.action === 'Create') : files
      const changes = selected.map((file) => ({
        path: file.path,
        from: file.before,
        to: file.content,
      }))
      if (!partial) applyCustomFiles(root, report, changes, 'plain', policy.livePreview)
      const dirs = verifyDestinations(root, changes)
      combined(changes, dirs, policy.launch, partial)
    },
    restart() {
      checkRoot()
      store.check()
      const record = store.current
      if (
        installing ||
        record?.version !== 1 ||
        record.phase !== 'applied' ||
        !alreadyRestored(root, record.changes)
      )
        throw Error('Project files changed. Run checks again.')
      finish()
    },
    undo() {
      if (installing) throw Error('Installation in progress')
      checkRoot()
      store.check()
      const record = store.current
      if (!record) throw Error('Nothing to undo')
      const pending = record.changes.filter((change) => {
        if (matches(root, change)) return true
        if (record.phase !== 'applied' && matches(root, { ...change, from: change.to }))
          return false
        throw new RecoveryConflict(change.path)
      })
      if (record.version === 1) store.phase('undoing')
      commit(root, pending)
      if (record.version === 1) cleanup(record.dirs.map((dir) => join(root, dir)))
      finish()
    },
    keep() {
      if (installing) throw Error('Installation in progress')
      checkRoot()
      finish()
    },
  }
}
