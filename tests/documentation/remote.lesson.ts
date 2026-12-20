import { test, expect } from '@playwright/test'
import { record, pause } from './recordLesson'
test.skip(
  process.env.STUDIO_SSH_DEMO !== '1',
  'Requires a dedicated SSH tunnel to a disposable lamp-shop wizard',
)
if (process.env.STUDIO_LOOPBACK_DEMO === '1') {
  test.use({ launchOptions: { args: ['--host-resolver-rules=MAP localhost 127.0.0.2'] } })
}
test('remote', async ({ page }) => {
  await page.goto('http://localhost:4401/')
  await expect(page.getByRole('heading', { name: 'lamp-shop' })).toBeVisible()
  await record(page, 'remote', async () => {
    await page.getByRole('button', { name: 'Scan project text' }).click()
    const filter = page.getByLabel('Filter by text, file or category')
    await filter.fill('Add to cart')
    await expect(page.getByRole('button', { name: 'Add to cart', exact: true })).toHaveCount(3)
    await pause()
    await filter.fill('Preorder')
    await expect(page.getByRole('button', { name: 'Preorder', exact: true })).toBeVisible()
  })
})
