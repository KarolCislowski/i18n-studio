import assert from 'node:assert/strict'
import { get } from 'node:http'

async function verifyHost(url) {
  const status = await new Promise((resolve, reject) => {
    get(url, { headers: { Host: 'unconfigured.invalid' } }, (response) => {
      response.resume()
      resolve(response.statusCode)
    }).on('error', reject)
  })
  assert.equal(status, 403)
}
export async function verifyPage(url, appOrigin) {
  await verifyHost(url)
  const page = await fetch(url)
  assert.equal(page.status, 200)
  const policy = page.headers
    .get('content-security-policy')
    ?.split(';')
    .map((rule) => rule.trim())
  assert.ok(policy?.includes("frame-ancestors 'none'"))
  assert.ok(policy.includes("base-uri 'none'"))
  assert.ok(policy.includes("script-src 'self'"))
  assert.ok(policy.includes('frame-src ' + (appOrigin ?? "'none'")))
  assert.equal(page.headers.get('referrer-policy'), 'same-origin')
  assert.equal(page.headers.get('cache-control'), 'no-store')
  const html = await page.text()
  const script = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
  assert.ok(script)
  const asset = new URL(script, url)
  await verifyHost(asset)
  assert.equal((await fetch(asset)).status, 200)
  return html
}
