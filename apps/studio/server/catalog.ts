import { agentReview } from './agentReview'
import { agentHandler } from './skills/settings'
import { resolve } from 'node:path'
import { mediaDiscovery } from './media/discovery'
import { mediaStorage } from './media/storage'
import { mediaBodyLimit } from '../src/shared/mediaLimits'
import { importSession } from './catalogImport'
import { workspaceSettings } from './workspaces'
import { fileReviews } from './refactoring/reviews'
import { reviewBodyLimit, selectionSize } from './reviewSize'
import { scanSession } from './setup/scanSession'
import { scanResponse } from './setup/scanResponse'
import { richTextIssue } from '@i18n-studio/core'
import { metadataStore, MetadataConflict } from './metadata.ts'
import { createTranslations } from './creation.ts'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { parse } from '@formatjs/icu-messageformat-parser'
import { CatalogError, RevisionConflict, jsonCatalogs } from '@i18n-studio/adapter-json'

async function readBody(request: IncomingMessage, media: boolean): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (media && size > mediaBodyLimit) throw new CatalogError('Media request is too large.')
    if (!media && size > reviewBodyLimit)
      throw new CatalogError('Request exceeds 1 MiB. Select fewer occurrences.')
    chunks.push(chunk)
  }
  let body: unknown
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new CatalogError('Invalid request body.')
  }
  if (media) return body
  if (size > 65536) {
    const review = body as Record<string, unknown> | null
    if (review?.operation === 'catalogImport' || review?.operation === 'agentReview') return body
    if (
      review?.operation !== 'projectText' ||
      review.action !== 'review' ||
      size - selectionSize(review.input) > 65536
    )
      throw new CatalogError('Request exceeds 64 KiB.')
  }
  return body
}

export function catalogApi(
  directory: string,
  origin: string,
  locales: string[],
  root: string,
  richTextTags: Record<string, string[]> = {},
  featureCatalogs: Record<string, string> = {},
  setup?: { isCurrent: () => boolean },
  languageSettings?: ReturnType<typeof import('./languageManager').languageManager>['handle'],
  fallbacks: Readonly<Record<string, string>> = {},
  bundleRoot = resolve(import.meta.dirname, '../../skills'),
) {
  const agents = agentHandler(root, bundleRoot)
  const reviews = fileReviews(root)
  const discovery = mediaDiscovery(root, directory, locales, fallbacks, reviews)
  const proposals = agentReview(root, directory, locales, featureCatalogs, richTextTags, reviews)
  const imports = importSession(root, directory, locales, featureCatalogs, richTextTags, reviews)
  const storage = jsonCatalogs(directory, locales, featureCatalogs)
  const media = mediaStorage(root, directory, locales, reviews, storage.lookup, () =>
    storage.list(),
  )
  let usage: ReturnType<typeof import('./keyUsage/report').usageScanner> | undefined
  let changes: ReturnType<typeof import('./keyUsage/changes').keyChanges> | undefined
  const runScan = scanSession()
  let scan:
    Awaited<ReturnType<typeof import('./setup/scanWithCatalog').scanWithCatalog>> | undefined
  const secret = randomBytes(32)
  const sourceLocale = locales[0]
  const metadata = metadataStore(
    root,
    sourceLocale
      ? { locale: sourceLocale, read: (key) => storage.lookup(sourceLocale, key) }
      : undefined,
  )
  function sign(locale: string, key: string, revision: string, create = false) {
    return createHmac('sha256', secret)
      .update(JSON.stringify([locale, key, revision, create]))
      .digest('hex')
  }

  return async function handle(request: IncomingMessage, response: ServerResponse) {
    function reply(status: number, payload: unknown) {
      response.writeHead(status, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      })
      response.end(JSON.stringify(payload))
    }
    if (request.headers.origin !== origin || request.headers.host !== new URL(origin).host) {
      return reply(403, { error: 'Untrusted Studio origin.' })
    }
    if (request.method !== 'POST' || request.headers['content-type'] !== 'application/json') {
      return reply(400, { error: 'Expected a JSON POST request.' })
    }
    try {
      const isMedia = request.headers['x-studio-media'] === '1'
      const body = await readBody(request, isMedia)
      if (isMedia) {
        if (
          setup ||
          !body ||
          typeof body !== 'object' ||
          !('operation' in body) ||
          body.operation !== 'media' ||
          !('input' in body) ||
          !('action' in body)
        )
          throw new CatalogError('Invalid media request.')
        if (body.action === 'discovery') return reply(200, await discovery.handle(body.input))
        if (body.action === 'list') return reply(200, media.list())
        if (body.action === 'marketOptions') return reply(200, media.marketOptions())
        if (body.action === 'markets') return reply(200, media.previewMarkets(body.input))
        if (body.action === 'health') return reply(200, await media.health(body.input))
        if (body.action === 'clip') return reply(200, media.clip(body.input))
        if (body.action === 'thumbnail') return reply(200, media.thumbnail(body.input))
        if (body.action === 'apply') return reply(200, media.apply(body.input))
        if (body.action === 'preview') return reply(200, media.preview(body.input))
        throw new CatalogError('Unknown media action.')
      }
      if (
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'agents' &&
        'action' in body
      ) {
        if (setup && !setup.isCurrent())
          return reply(409, { error: 'Setup changed. Reopen Studio.' })
        return reply(200, agents(body.action, 'input' in body ? body.input : undefined))
      }
      if (
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'languages' &&
        'action' in body
      ) {
        if (!languageSettings)
          return reply(200, { reason: 'Open the live Studio CLI to manage languages.' })
        return reply(200, languageSettings(body.action, 'value' in body ? body.value : undefined))
      }
      if (
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'workspaces' &&
        'input' in body
      ) {
        if (setup && !setup.isCurrent())
          return reply(409, { error: 'Setup changed. Reopen Studio.' })
        return reply(200, workspaceSettings(root, body.input))
      }
      if (
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'inspectSource'
      ) {
        if (setup) return reply(403, { error: 'Source inspection requires live Studio.' })
        const { inspectSource } = await import('./source')
        return reply(200, inspectSource(root, 'location' in body ? body.location : null))
      }
      if (
        !setup &&
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'keyUsage'
      ) {
        const controller = new AbortController()
        response.once('close', () => controller.abort())
        if (response.destroyed) return
        const { usageScanner } = await import('./keyUsage/report')
        usage ??= usageScanner(root, locales, () => storage.list(), directory)
        const report = await usage(controller.signal)
        return reply(200, report)
      }
      if (
        !setup &&
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'keyChange'
      ) {
        const { action, input } = body as Record<string, unknown>
        const { keyChanges } = await import('./keyUsage/changes')
        changes ??= keyChanges(root, directory, locales, featureCatalogs, richTextTags, reviews)
        if (action === 'compare') return reply(200, changes.compare(input))
        if (action === 'review') return reply(200, await changes.review(input))
        if (action === 'apply') {
          await changes.apply(input)
          scan = undefined
          return reply(200, {})
        }
        throw new CatalogError('Unknown key change action.')
      }
      if (setup && !setup.isCurrent()) return reply(409, { error: 'Setup changed. Reopen Studio.' })
      if (
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'fileReview' &&
        'input' in body
      ) {
        const result = await reviews.query(body.input)
        if (result && 'changed' in result) scan = undefined
        return reply(200, result)
      }
      if (
        setup &&
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'extract'
      )
        return reply(403, { error: 'Source extraction is unavailable during setup.' })
      if (
        !setup &&
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'exclusions'
      ) {
        if (!('occurrence' in body)) return reply(200, metadata.exclusions())
        return reply(
          200,
          metadata.setExcluded(body.occurrence, 'excluded' in body ? body.excluded : undefined),
        )
      }
      if (
        !setup &&
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        body.operation === 'projectText'
      ) {
        const { action, input } = body as Record<string, unknown>
        if (action === 'scan') {
          await scanResponse(request, response, async (options) => {
            scan = undefined
            scan = await runScan(options, async (index, signal) => {
              const { scanWithCatalog } = await import('./setup/scanWithCatalog.ts')
              return scanWithCatalog(
                root,
                locales,
                storage,
                index,
                signal,
                options.progress,
                reviews,
                featureCatalogs,
              )
            })
            return scan.report
          })
          return
        }
        if (!scan) throw new CatalogError('Scan the project again.')
        if (action === 'candidate') return reply(200, scan.candidate(input))
        if (action === 'review') return reply(200, scan.review(input))
        if (action === 'apply') {
          scan.apply(input)
          scan = undefined
          return reply(200, {})
        }
        throw new CatalogError('Unknown project text action.')
      }
      if (
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        (body.operation === 'catalogImport' || body.operation === 'agentReview') &&
        'action' in body &&
        'input' in body
      ) {
        const session = body.operation === 'agentReview' ? proposals : imports
        if (body.action === 'review') return reply(200, session.review(body.input))
        if (body.action === 'apply') {
          const result = session.apply(body.input)
          scan = undefined
          return reply(200, result)
        }
        throw new CatalogError('Unknown import action.')
      }
      if (body && typeof body === 'object' && 'operation' in body && body.operation === 'table') {
        const signTable = (revision: string) =>
          createHmac('sha256', secret)
            .update('table:' + revision)
            .digest('hex')
        if (
          'input' in body &&
          (!('token' in body) ||
            !body.input ||
            typeof body.input !== 'object' ||
            !('revision' in body.input) ||
            typeof body.input.revision !== 'string' ||
            body.token !== signTable(body.input.revision))
        )
          return reply(403, { error: 'Invalid review session. Reload before saving.' })
        const result = metadata.table(storage.list(), 'input' in body ? body.input : undefined)
        return reply(200, { ...result, token: signTable(result.revision) })
      }
      if (body && typeof body === 'object' && 'operation' in body && body.operation === 'list') {
        return reply(200, storage.list())
      }
      if (
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        (body.operation === 'extract' || body.operation === 'createMany')
      ) {
        const result = await createTranslations(
          storage,
          root,
          secret,
          body,
          richTextTags,
          reviews,
          featureCatalogs,
        )
        return reply(result.status, result.data)
      }
      if (
        !body ||
        typeof body !== 'object' ||
        !('key' in body) ||
        !('locale' in body) ||
        typeof body.key !== 'string' ||
        typeof body.locale !== 'string'
      ) {
        return reply(400, { error: 'Expected a locale and translation key.' })
      }
      const { key, locale } = body
      if ('operation' in body && body.operation === 'metadata') {
        const signMetadata = (revision: string) =>
          createHmac('sha256', secret)
            .update(JSON.stringify(['metadata', locale, key, revision]))
            .digest('hex')
        const translation = storage.read(locale, key)
        if ('translationRevision' in body && body.translationRevision !== translation.revision)
          throw new MetadataConflict()
        let result
        if ('value' in body) {
          if (
            !('revision' in body) ||
            typeof body.revision !== 'string' ||
            !('token' in body) ||
            body.token !== signMetadata(body.revision)
          )
            return reply(403, { error: 'Invalid metadata session. Reload before saving.' })
          result = metadata.save(key, locale, translation.value, body.value, body.revision)
        } else result = metadata.read(key, locale, translation.value)
        return reply(200, { ...result, token: signMetadata(result.revision) })
      }
      const create = 'operation' in body && body.operation === 'create'
      if (!('value' in body)) {
        if (create) {
          const { revision } = storage.prepare(locale, key)
          return reply(200, { value: '', revision, token: sign(locale, key, revision, true) })
        }
        const entry = storage.read(locale, key)
        return reply(200, { ...entry, token: sign(locale, key, entry.revision) })
      }
      if (
        typeof body.value !== 'string' ||
        !('revision' in body) ||
        typeof body.revision !== 'string' ||
        !('token' in body) ||
        body.token !== sign(locale, key, body.revision, create)
      ) {
        return reply(403, { error: 'Invalid editing session. Reload the translation.' })
      }
      try {
        parse(body.value)
      } catch {
        return reply(422, { error: 'Invalid ICU message. Check the syntax before saving.' })
      }
      const tags = richTextTags[key]
      if (Array.isArray(tags)) {
        const original = create ? undefined : storage.read(locale, key)
        if (original && original.revision !== body.revision) throw new RevisionConflict()
        const issue = richTextIssue(body.value, original?.value ?? body.value, tags)
        if (issue) return reply(422, { error: issue })
      }
      const plan = storage.prepareWrite(locale, key, body.value, body.revision, create)
      const token = randomUUID()
      const batch = reviews.stage(
        token,
        (create ? 'Create ' : 'Edit ') + key + ' · ' + locale,
        [],
        plan.files,
      )
      if ('preview' in body && body.preview === true) return reply(200, { token })
      const entry = batch.apply(plan.apply)
      return reply(200, { ...entry, token: sign(locale, key, entry.revision) })
    } catch (error) {
      if (error instanceof CatalogError)
        return reply(
          error instanceof RevisionConflict || error instanceof MetadataConflict ? 409 : 400,
          { error: error.message },
        )
      return reply(500, { error: 'Could not access the translation catalog.' })
    }
  }
}
