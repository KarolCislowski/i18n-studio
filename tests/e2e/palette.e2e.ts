import { expect, test } from '@playwright/test'
import { checkAccessibility } from './accessibility'

test('searches views, paths and keys with the keyboard and restores focus @a11y', async ({
  page,
}) => {
  await page.goto('/')
  const trigger = page.getByRole('button', { name: 'Command palette' })
  const search = page.getByRole('combobox', { name: 'Search commands' })
  const selected = page
    .getByRole('listbox', { name: 'Commands' })
    .getByRole('option', { selected: true })
  const checkout = page.getByRole('button', { name: 'Checkout', exact: true })
  await checkout.focus()
  await page.keyboard.press('Control+k')
  await expect(search).toBeFocused({ timeout: 2500 })
  await checkAccessibility(page, 'Command palette')
  await search.fill('cart')
  await expect(selected).toContainText('Empty cart')
  await search.press('ArrowDown')
  await expect(selected).toContainText('Shopping cart')
  await search.press('ArrowUp')
  await search.fill('no-such-result')
  await search.press('Enter')
  await expect(page.getByText('No matches')).toBeVisible()
  await search.press('Escape')
  await expect(checkout).toBeFocused()
  await page.keyboard.press('Meta+k')
  await search.fill('/checkout?cart=empty')
  await expect(selected).toContainText('Empty cart')
  await search.press('Enter')
  await expect(page.getByRole('combobox', { name: 'Preview address' })).toHaveValue(
    '/checkout?cart=empty',
  )
  await expect(page.getByRole('button', { name: 'Empty cart', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await page.getByRole('button', { name: 'Toggle inspector' }).click()
  await trigger.click()
  await search.fill('UI.COMMON.PAY')
  await page.getByRole('option', { name: /ui.common.pay/ }).click()
  await expect(page.getByRole('region', { name: 'Translation inspector' })).toContainText(
    'ui.common.pay',
  )
})

test('runs actions with a hidden sidebar and leaves modal and editing shortcuts alone', async ({
  page,
}) => {
  await page.goto('/')
  const trigger = page.getByRole('button', { name: 'Command palette' })
  await expect(trigger).toBeVisible({ timeout: 2500 })
  const field = page.getByRole('searchbox').first()
  await field.fill('draft')
  await field.press('Control+k')
  await expect(field).toBeFocused()
  await page.getByRole('button', { name: 'Toggle catalog' }).click()
  await page.setViewportSize({ width: 375, height: 740 })
  await trigger.click()
  const search = page.getByRole('combobox', { name: 'Search commands' })
  await search.fill('translation table')
  await search.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(page.getByRole('dialog')).toContainText('Translation table')
  await page.keyboard.press('Control+k')
  await expect(search).toBeFocused()
  await page.keyboard.press('Escape')
  const table = page.getByRole('dialog', { name: 'Translation table' })
  await table.getByRole('searchbox').press('Control+k')
  await expect(search).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.click()
  await search.fill('add key')
  await search.press('Enter')
  await expect(page.getByRole('combobox', { name: 'Key', exact: true })).toBeFocused()
})

test('reaches results beyond the first batch', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Command palette' }).click()
  const search = page.getByRole('combobox', { name: 'Search commands' })
  const selected = page
    .getByRole('listbox', { name: 'Commands' })
    .getByRole('option', { selected: true })
  for (let i = 0; i < 42; i++) await search.press('ArrowDown')
  await expect(selected).toHaveAttribute('aria-posinset', '43')
  await search.fill('/checkout')
  await expect(selected).toContainText('Checkout')
  await search.fill('shop')
  await expect(selected).toContainText('Coffee shop')
  await search.fill('product details')
  await expect(selected).toContainText('/shop/duna')
})
