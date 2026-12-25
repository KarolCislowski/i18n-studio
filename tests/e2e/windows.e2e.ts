import { expect, test, type Page } from '@playwright/test'

async function openLibrary(page: Page) {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Media Library').click()
  const library = page.getByRole('dialog', { name: 'Media Library' })
  await expect(library.getByRole('searchbox')).toBeVisible()
  const bounds = () =>
    library.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return { x, y, width, height }
    })
  return { button, library, bounds }
}

test('moves and resizes a non-modal tool over the preview and restores its bounds', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 960 })
  const { library, button, bounds } = await openLibrary(page)
  expect(await library.evaluate((el) => el.matches(':modal'))).toBe(false)
  const initial = await bounds()
  const bar = library.getByRole('heading', { name: 'Media Library' })
  await bar.hover()
  await page.mouse.down()
  await page.mouse.move(820, 520, { steps: 5 })
  await page.mouse.up()
  expect((await bounds()).y).toBeGreaterThan(initial.y)
  await button('Reset window').click()
  expect(await bounds()).toEqual(initial)
  const grip = library.locator('[data-edge="se"]')
  const box = await grip.boundingBox()
  if (!box) throw Error('Missing resize grip')
  await page.mouse.move(box.x + 4, box.y + 4)
  await page.mouse.down()
  await page.mouse.move(box.x - 116, box.y - 96, { steps: 6 })
  await page.mouse.up()
  const resized = await bounds()
  expect(resized).toEqual({ ...initial, width: initial.width - 120, height: initial.height - 100 })
  await button('Move window').press('ArrowRight')
  const moved = await bounds()
  expect(moved.x).toBeGreaterThan(resized.x)
  await button('Resize window').press('ArrowDown')
  const final = await bounds()
  expect(final.height).toBeGreaterThan(moved.height)
  await bar.dblclick()
  expect((await bounds()).width).toBeGreaterThan(initial.width)
  await page.reload()
  await button('Media Library').click()
  await button('Restore window').click()
  expect(await bounds()).toEqual(final)
  await page.setViewportSize({ width: 375, height: 520 })
  await expect
    .poll(async () => {
      const r = await bounds()
      return r.x >= 0 && r.y >= 0 && r.x + r.width <= 375 && r.y + r.height <= 520
    })
    .toBe(true)
  await page.setViewportSize({ width: 1600, height: 960 })
  await expect.poll(bounds).toEqual(final)
})

test('keeps unsaved input while minimized and isolates Escape in child dialogs', async ({
  page,
}) => {
  const { button, library } = await openLibrary(page)
  await button('Media Health').click()
  await expect(page.getByRole('dialog', { name: 'Media Health' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(library).toBeVisible()
  await button('Add media').click()
  const key = library.getByLabel('Media key', { exact: true })
  await key.fill('draft.hero')
  await button('Minimize window').click()
  await expect(library).toBeHidden()
  await button('Restore Media Library').click()
  await expect(key).toHaveValue('draft.hero')
  await key.press('Escape')
  await expect(library.getByRole('searchbox')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button('Media Library')).toBeFocused()
})

test('keeps the preview interactive and recovers from malformed placement', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 960 })
  const { button, library, bounds } = await openLibrary(page)
  const initial = await bounds()
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('i18n-studio.window.')) localStorage.setItem(key, '{broken')
  })
  await page.reload()
  await button('Coffee shop').click()
  const shop = page.frameLocator('iframe[title="Application preview"]')
  await expect(shop.getByRole('article')).toHaveCount(6)
  await button('Media Library').click()
  expect(await bounds()).toEqual(initial)
  const grip = library.locator('[data-edge="w"]')
  await grip.hover()
  await page.mouse.down()
  await page.mouse.move(1100, 480, { steps: 10 })
  await page.mouse.up()
  expect((await bounds()).width).toBe(340)
  await shop.getByRole('button', { name: 'Espresso', exact: true }).click()
  await expect(shop.getByRole('article')).toHaveCount(2)
  await expect(library).toBeVisible()
})

test('supports workspace shortcuts outside the window even if storage is blocked', async ({
  page,
}) => {
  await page.addInitScript(() => {
    for (const method of ['setItem', 'getItem'] as const) {
      const original = Storage.prototype[method]
      Object.defineProperty(Storage.prototype, method, {
        value: function (this: Storage, key: string, ...args: string[]) {
          if (key.startsWith('i18n-studio.window.'))
            throw new DOMException('Denied', 'SecurityError')
          return Reflect.apply(original, this, [key, ...args])
        },
      })
    }
  })
  const { button, library, bounds } = await openLibrary(page)
  const initial = await bounds()
  await button('Resize window').press('Shift+ArrowLeft')
  expect((await bounds()).width).toBe(initial.width - 1)
  await button('Media Library').focus()
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('combobox', { name: 'Search commands' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(library).toBeVisible()
})
