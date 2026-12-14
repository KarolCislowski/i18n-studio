import { createTranslations } from './creation.ts'
import { createHmac, randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { parse } from '@formatjs/icu-messageformat-parser'
import { CatalogError, RevisionConflict, jsonCatalogs } from '@i18n-studio/adapter-json'

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 65536) throw new CatalogError('Request exceeds 64 KiB.')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new CatalogError('Invalid request body.')
  }
}

export function catalogApi(directory: string, origin: string, locales: string[], root: string) {
  const storage = jsonCatalogs(directory, locales)
  const secret = randomBytes(32)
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
      const body = await readBody(request)
      if (body && typeof body === 'object' && 'operation' in body && body.operation === 'list') {
        return reply(200, storage.list())
      }
      if (
        body &&
        typeof body === 'object' &&
        'operation' in body &&
        (body.operation === 'extract' || body.operation === 'createMany')
      ) {
        const result = await createTranslations(storage, root, secret, body)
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
      const write = create ? storage.create : storage.save
      const entry = write(locale, key, body.value, body.revision)
      return reply(200, { ...entry, token: sign(locale, key, entry.revision) })
    } catch (error) {
      if (error instanceof CatalogError)
        return reply(error instanceof RevisionConflict ? 409 : 400, { error: error.message })
      return reply(500, { error: 'Could not access the translation catalog.' })
    }
  }
}
