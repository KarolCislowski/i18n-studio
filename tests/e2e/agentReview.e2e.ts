import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { withStudio } from './withStudio'
import { checkAccessibility } from './accessibility'
test('reviews a recorded namespace, exports private feedback and undoes only selected changes @a11y', async ({
  page,
}) => {
  await withStudio(page, async (root) => {
    const file = join(root, 'messages/pl.json')
    const original = '{"shop":{"buy":"Kup"},"local":"private"}'
    writeFileSync(
      join(root, 'messages/en.json'),
      '{"shop":{"buy":"Buy","send":"Send","hi":"Hi {name}"},"local":"Other"}',
    )
    writeFileSync(file, original)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Agent Review').click({ timeout: 3000 })
    const download = async (name: string) => {
      const pending = page.waitForEvent('download')
      await button(name).click()
      return JSON.parse(readFileSync(await (await pending).path(), 'utf8'))
    }
    await page.getByLabel('Key prefix').fill('shop')
    const batch = await download('Download template')
    expect(batch.items).toHaveLength(3)
    batch.agent = 'Codex'
    for (const item of batch.items)
      item.after = item.key === 'shop.buy' ? 'Kup teraz' : item.key === 'shop.hi' ? 'Hej' : 'Wyślij'
    await page.getByLabel('Proposal file').setInputFiles({
      name: 'batch.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(batch)),
    })
    await expect(page.getByText('New issues', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Select shop.hi')).toBeDisabled()
    await button('Select shop').press('Enter')
    await page.getByLabel('Select shop.buy').uncheck()
    await page.getByLabel('Feedback for shop.hi').fill('Keep the placeholder')
    expect(readFileSync(file, 'utf8')).toBe(original)
    await page.setViewportSize({ width: 375, height: 760 })
    await checkAccessibility(page, 'Agent Review')
    expect(await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    )
    await page.emulateMedia({ colorScheme: 'light' })
    await button('Apply selected (1)').click()
    await expect(page.getByText('Applied 1 translation.')).toBeVisible()
    const feedback = await download('Export feedback')
    expect(feedback.items).toContainEqual(
      expect.objectContaining({
        key: 'shop.hi',
        decision: 'blocked',
        note: 'Keep the placeholder',
      }),
    )
    expect(feedback.items).toContainEqual(
      expect.objectContaining({ key: 'shop.send', decision: 'applied' }),
    )
    expect(JSON.stringify(feedback)).not.toMatch(/Kup|Wyślij|private|Hi \{name\}/)
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      shop: { buy: 'Kup', send: 'Wyślij' },
      local: 'private',
    })
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 1280, height: 800 })
    await button('File history').click()
    await page.getByLabel('Applied change').selectOption({ index: 1 })
    await button('Undo batch').click()
    await expect(page.getByText('Batch undone.')).toBeVisible()
    expect(readFileSync(file, 'utf8')).toBe(original)
  })
})
