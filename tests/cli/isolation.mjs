import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'

export function verifyIsolation(dir, forbidden) {
  const app = createRequire(join(dir, 'package.json'))
  const studio = createRequire(app.resolve('dev-i18n-studio'))
  for (const resolveFrom of [app, studio]) {
    for (const name of forbidden) {
      assert.throws(
        () => resolveFrom.resolve(name),
        { code: 'MODULE_NOT_FOUND' },
        name + ' must be absent',
      )
    }
  }
}
