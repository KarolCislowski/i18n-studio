import { expect, test } from '@playwright/test'
import { checkAccessibility } from './accessibility'

test('previews and copies the scan report without submitting it @a11y', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Project health' }).click()
  const dialog = page.getByRole('dialog', { name: 'Project health' })
  await expect(dialog.getByText('Project sources')).toBeVisible()
  const requests: string[] = []
  page.on('request', (request) => {
    if (request.frame() === page.mainFrame()) requests.push(request.url())
  })
  const preview = dialog.getByRole('textbox', { name: 'Report preview' })
  await expect(preview).toBeHidden()
  await dialog.getByText('Diagnostic report', { exact: true }).click({ timeout: 2500 })
  const text = await preview.inputValue()
  expect(JSON.parse(text)).toMatchObject({
    mode: 'live',
    status: 'complete',
    node: process.versions.node,
  })
  await checkAccessibility(page, 'Diagnostic report')
  await dialog.getByRole('button', { name: 'Copy report' }).click()
  await expect(dialog.getByText('Report copied.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text)
  expect(requests).toEqual([])
  await dialog.getByText('Scan again').click()
  await expect(dialog.getByText('Project sources')).toBeVisible()
  await expect(preview).toBeHidden()
})
test('keeps scan errors private and selects the report when clipboard access fails', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  )
  await page.goto('/')
  await page.route('**/api/catalog', (route) =>
    route.request().postData()?.includes('projectText')
      ? route.fulfill({ body: JSON.stringify({ error: 'Private path /home/demo/app.tsx' }) + '\n' })
      : route.continue(),
  )
  await page.getByRole('button', { name: 'Project health' }).click()
  const dialog = page.getByRole('dialog', { name: 'Project health' })
  await expect(dialog.getByRole('alert')).toContainText('Private path')
  await dialog.getByText('Diagnostic report', { exact: true }).click({ timeout: 2500 })
  const preview = dialog.getByRole('textbox', { name: 'Report preview' })
  expect(await preview.inputValue()).not.toContain('Private path')
  expect(JSON.parse(await preview.inputValue()).status).toBe('failed')
  await dialog.getByRole('button', { name: 'Copy report' }).click()
  await expect(preview).toBeFocused()
  expect(
    await preview.evaluate((el: HTMLTextAreaElement) => el.selectionEnd - el.selectionStart),
  ).toBe((await preview.inputValue()).length)
})
