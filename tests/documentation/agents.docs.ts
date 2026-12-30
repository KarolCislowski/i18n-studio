import { expect, test } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'

test('finds agent setup, proposal review and recovery in the handbook', async ({ page }) => {
  const response = await page.goto('/docs/agents/review/')
  expect(response?.status()).toBe(200)
  for (const phrase of [
    'Preview installation',
    'skills context',
    'skills doctor',
    'Download template',
    'Export feedback',
    'Undo batch',
  ])
    await expect(page.locator('main')).toContainText(phrase)
  await expect(page.locator('main .art img[src*="/screenshots/agents/"]')).toHaveCount(2)
  await checkAccessibility(page, 'Agent Review guide')
})
