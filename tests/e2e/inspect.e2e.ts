import { expect, test } from '@playwright/test'

test('inspects identical server and client labels independently', async ({ page }) => {
  await page.goto('/')
  const opened = page.waitForEvent('popup')
  await page.getByRole('link', { name: /Checkout/ }).click()
  const checkout = await opened
  const labels = checkout.getByRole('button', { name: 'Betala', exact: true })
  await expect(labels).toHaveCount(2)
  const toggle = checkout.getByRole('button', { name: 'Inspect translations' })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await labels.first().hover()
  await expect(labels.first()).toHaveCSS('outline-style', 'solid')
  await labels.first().click()
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  await expect(inspector.getByText('ui.checkout.pay', { exact: true })).toBeVisible()
  for (const text of ['View UI', 'sv.json', 'sv', 'Betala', 'Zapłać']) {
    await expect(inspector.getByText(text, { exact: true }).first()).toBeVisible()
  }
  await labels.last().click()
  await expect(inspector.getByText('ui.common.pay', { exact: true })).toBeVisible()
  await expect(inspector.getByText('Shared UI')).toBeVisible()
  await checkout.keyboard.press('Escape')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await labels.first().click()
  await expect(inspector.getByText('ui.common.pay', { exact: true })).toBeVisible()
})
