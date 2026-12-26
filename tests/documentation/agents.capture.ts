import { expect, test } from '@playwright/test'
import { button, capture, checkout, fitTool } from './captureTools'
test('agent installation and selected checkout proposals', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1550 })
  await checkout(page)
  await button(page, 'Settings').click()
  await button(page, 'AI Agents').click()
  await page.getByRole('checkbox', { name: 'Codex' }).check()
  await expect(button(page, 'Preview installation')).toBeEnabled()
  const dialog = page.getByRole('dialog')
  await capture(page, 'agents/install.png', dialog)
  await page.keyboard.press('Escape')
  await button(page, 'Agent Review').click()
  const batch = {
    version: 1,
    id: 'checkout-42',
    agent: 'Codex',
    sourceLocale: 'sv',
    locale: 'pl',
    items: [
      {
        key: 'views.checkout.discountHint',
        source: 'Ange kod',
        before: 'Wpisz kod',
        after: 'Wpisz kod rabatowy',
      },
      {
        key: 'views.checkout.price',
        source: '{amount, number} {currency}',
        before: '{amount, number} {currency}',
        after: '{amount, number} zł',
      },
    ],
  }
  await page.getByLabel('Proposal file').setInputFiles({
    name: 'checkout.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(batch)),
  })
  await button(page, 'Select views').click()
  await expect(page.getByText('New issues', { exact: true })).toBeVisible()
  await fitTool(page)
  await capture(page, 'agents/review.png', dialog)
})
