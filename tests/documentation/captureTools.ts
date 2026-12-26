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

export async function fitTool(page: Page, selector = '.window-content') {
  const dialog = page.getByRole('dialog')
  const content = dialog.locator(selector)
  const resize = button(page, 'Resize window')
  const overflow = () => content.evaluate((el) => el.scrollHeight - el.clientHeight)
  const steps = Math.ceil((await overflow()) / 16)
  for (let step = 0; step < steps; step++) await resize.press('ArrowDown')
  await resize.blur()
  await expect.poll(overflow).toBe(0)
}
