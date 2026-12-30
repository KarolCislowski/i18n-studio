import { test, expect } from '@playwright/test'
import { relative, join, sep } from 'node:path'
import { readFileSync, readdirSync } from 'node:fs'
import { audit, type DocumentInfo } from './audit'
import { checkAccessibility } from '../e2e/accessibility'

const root = 'apps/docs/out'
const map = readFileSync('docs/documentation-map.md', 'utf8')
const guides = Array.from(
  map.matchAll(/<br> `(\/docs\/[\w-]+\/[\w-]+)`/g),
  (match) => match[1] + '/',
)
const lessons = Array.from(
  map.matchAll(/^\| `([\w-]+)` +\|/gm),
  (match) => '/learn/' + match[1] + '/',
)
const inventory = ['/', '/explore/', '/learn/', '/docs/', ...guides, ...lessons]

test('checks every exported page against the map and follows local references', async ({
  page,
}) => {
  expect(guides.length).toBeGreaterThanOrEqual(79)
  expect(lessons.length).toBeGreaterThanOrEqual(10)
  expect(new Set(inventory).size).toBe(inventory.length)
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => '/' + relative(root, join(item.parentPath, item.name)).split(sep).join('/'))
  const documents: DocumentInfo[] = []
  const shots = new Set<string>()
  for (const file of files.filter(
    (path) =>
      path.endsWith('/index.html') && !['/404/index.html', '/_not-found/index.html'].includes(path),
  )) {
    const path = file.slice(0, -'index.html'.length)
    const result = await page.evaluate(
      (html) => {
        const doc = new DOMParser().parseFromString(html, 'text/html')
        const values = (selector: string, attribute: string) =>
          Array.from(doc.querySelectorAll(selector), (node) => node.getAttribute(attribute)!)
        return {
          ids: values('[id]', 'id'),
          links: values('a[href]', 'href'),
          assets: [
            ...values('[src]', 'src'),
            ...values('[poster]', 'poster'),
            ...values('link[href]:not([rel=preconnect])', 'href'),
          ],
          illustrations: Array.from(
            doc.querySelectorAll<HTMLImageElement>('figure img'),
            (img) => ({
              src: img.getAttribute('src')!,
              alt: img.alt,
              width: img.width,
              height: img.height,
            }),
          ),
        }
      },
      readFileSync(root + file, 'utf8'),
    )
    documents.push({ path, ...result })
    for (const image of result.illustrations) {
      expect(image.alt.trim(), path).not.toBe('')
      const data = readFileSync(root + image.src)
      expect([image.width, image.height], image.src).toEqual([
        data.readUInt32BE(16),
        data.readUInt32BE(20),
      ])
      shots.add(image.src)
    }
  }
  expect(audit(documents, inventory, files)).toEqual([])
  expect(files.filter((path) => path.startsWith('/screenshots/') && !shots.has(path))).toEqual([])
})

for (const [width, colorScheme] of [
  [320, 'dark'],
  [320, 'light'],
  [1440, 'dark'],
  [1440, 'light'],
] as const) {
  test(
    'renders every mapped destination at ' + width + 'px in ' + colorScheme + ' mode',
    async ({ page }) => {
      test.setTimeout(180000)
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      for (const path of inventory) {
        const response = await page.goto(path, { waitUntil: 'domcontentloaded' })
        expect(response?.status(), path).toBe(200)
        await expect(page.locator('main h1')).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        expect
          .soft(await page.evaluate(() => document.documentElement.scrollWidth), path)
          .toBeLessThanOrEqual(width)
        if (
          ['/', '/docs/', '/explore/', '/learn/', '/learn/cart/', '/docs/setup/review/'].includes(
            path,
          )
        )
          await checkAccessibility(page, path + ' ' + colorScheme)
      }
    },
  )
}

test('guides React users from installation to the Vite file preview', async ({ page }) => {
  await page.goto('/docs/start/install/')
  await page.locator('main a[href="/docs/integrations/react/"]').first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connect React and Vite')
  await expect(page.locator('main')).toContainText('dev-i18n-studio/vite')
  await expect(page.locator('main')).toContainText('dev-i18n-studio/react')
  await expect(page.locator('main .art img[src*="integrations/react-"]')).toHaveCount(2)
})
