import { expect, type Page, type Locator } from '@playwright/test'
export async function open(page: Page, name: string) {
  await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'))
  await page.goto('/')
  await page.getByRole('button', { name, exact: true }).click()
  return page.frameLocator('iframe[title="Application preview"]')
}
export async function capture(page: Page, name: string, crop?: Locator) {
  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  await page.mouse.move(0, 0)
  for (const frame of page.frames()) {
    await frame.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (img) => img.decode()))
    })
  }
  const path = name.split('/')
  if (crop) await expect(crop).toHaveScreenshot(path)
  else await expect(page).toHaveScreenshot(path)
}
export function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}
export function panel(page: Page) {
  return page.getByRole('region', { name: 'Translation inspector' })
}
export async function checkout(page: Page) {
  const frame = await open(page, 'Checkout')
  await expect(frame.getByRole('heading', { name: 'Din varukorg' })).toBeVisible()
  return frame
}
