import { expect, test } from '@playwright/test'
import { checkAccessibility } from './accessibility'

test('keeps the media draft across docking, tab changes and detaching', async ({ page }) => {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Media Library').click()
  const library = page.getByRole('dialog', { name: 'Media Library' })
  await button('Add media').click()
  const key = library.getByLabel('Media key', { exact: true })
  await key.fill('draft.hero')
  const bounds = await library.boundingBox()
  await button('Dock Media Library').click()
  const media = page.getByRole('tab', { name: 'Media Library' })
  await expect(media).toBeFocused()
  await media.press('ArrowLeft')
  await expect(key).toBeHidden()
  await page.getByRole('tab', { name: 'Inspector' }).press('ArrowRight')
  await expect(key).toHaveValue('draft.hero')
  await media.press('Control+Shift+ArrowLeft')
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Media Library')
  await expect(media).toBeFocused()
  await checkAccessibility(page, 'Docked form')
  await button('Detach Media Library').click()
  await expect(key).toHaveValue('draft.hero')
  expect(await library.boundingBox()).toEqual(bounds)
})

test('drops at the right edge and restores tab placement after reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Media Library', exact: true }).click()
  await page.getByRole('heading', { name: 'Media Library' }).hover()
  await page.mouse.down()
  await page.mouse.move((await page.evaluate(() => innerWidth)) - 8, 230, { steps: 6 })
  await expect(page.getByText('Release to dock')).toBeVisible()
  await page.mouse.up()
  const media = page.getByRole('tab', { name: 'Media Library' })
  await media.dragTo(page.getByRole('tab', { name: 'Inspector' }))
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Media Library')
  await page.reload()
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Media Library')
  await expect(media).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: 'Close media library' }).click()
  await expect(media).toHaveCount(0)
})

test('reveals inspection from a collapsed dock without discarding the filter when storage is denied', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Blocked')
      },
    }),
  )
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Checkout').click()
  const preview = page.frameLocator('iframe[title="Application preview"]')
  const pay = preview.getByRole('button', { name: 'Betala', exact: true }).first()
  await expect(pay).toBeVisible()
  await button('Media Library').click()
  await button('Dock Media Library').click()
  const search = page.getByLabel('Search media')
  await search.fill('espresso')
  await button('Toggle inspector').click()
  await expect(search).toBeHidden()
  await button('Inspect translations').click()
  await pay.click()
  await expect(page.getByRole('tabpanel', { name: 'Inspector' })).toContainText('ui.checkout.pay')
  await button('Media Library').click()
  await expect(search).toHaveValue('espresso')
  await page.setViewportSize({ width: 360, height: 740 })
  const panel = page.getByRole('tabpanel', { name: 'Media Library' })
  await expect(panel).toBeVisible()
  expect(await panel.evaluate((el) => el.clientWidth > 0 && el.clientWidth >= el.scrollWidth)).toBe(
    true,
  )
})

test('keeps multiple tools and floats Inspector independently', async ({ page }) => {
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Formats')
  await page.getByLabel('Format preset').selectOption({ index: 1 })
  const chosen = await page.getByLabel('Format preset').inputValue()
  await click('Dock Format playground')
  await click('Media Library')
  await click('Dock Media Library')
  await expect(page.getByRole('tab')).toHaveCount(3)
  await page.getByRole('tab', { name: 'Inspector' }).click()
  await click('Detach Inspector')
  const inspector = page.getByRole('dialog', { name: 'Inspector', exact: true })
  await expect(inspector).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(2)
  await inspector.getByRole('button', { name: 'Dock Inspector' }).click()
  await page.getByRole('tab', { name: 'Format playground' }).click()
  await expect(page.getByLabel('Format preset')).toHaveValue(chosen)
  await checkAccessibility(page, 'Multiple tools')
})

for (const [trigger, name] of [
  ['Project health', 'Project health'],
  ['Key usage', 'Key usage'],
  ['Find repeated text', 'Repeated project text'],
  ['File history', 'File history'],
  ['Agent Review', 'Agent Review'],
  ['Locale simulator', 'Locale simulator'],
] as const) {
  test('docks ' + name + ' from the workspace', async ({ page }) => {
    await page.goto('/')
    const click = (label: string) => page.getByRole('button', { name: label, exact: true }).click()
    if (trigger === 'Locale simulator') await click('Checkout')
    await click(trigger)
    await click('Dock ' + name)
    const panel = page.getByRole('tabpanel', { name })
    await expect(panel).toBeVisible()
    if (name === 'Project health') {
      await expect(panel.getByRole('heading', { name: 'Project sources' })).toBeVisible()
    }
    const content = panel.locator('.window-content')
    await page.getByRole('separator', { name: 'Inspector width' }).press('Home')
    await expect
      .poll(() => content.evaluate((el) => el.scrollWidth - el.clientWidth), { timeout: 1500 })
      .toBe(0)
    await click('Detach ' + name)
    await expect(page.getByRole('dialog', { name })).toBeVisible()
  })
}

test('raises the requested tool and keeps independent restore controls', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 960 })
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const media = page.getByRole('dialog', { name: 'Media Library' })
  const formats = page.getByRole('dialog', { name: 'Format playground' })
  await click('Media Library')
  await expect(media.getByRole('searchbox')).toBeVisible()
  await click('Formats')
  await expect(formats).toBeVisible()
  const front = () =>
    page.evaluate(
      () =>
        document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('dialog')?.ariaLabel,
    )
  await expect.poll(front, { timeout: 1500 }).toBe('Format playground')
  await click('Media Library')
  await expect.poll(front, { timeout: 1500 }).toBe('Media Library')
  await media.getByLabel('Minimize window').click()
  await formats.getByLabel('Minimize window').click()
  await click('Restore Format playground')
  await click('Restore Media Library')
  await page.keyboard.press('Escape')
  await expect(media).toBeHidden()
  await expect(formats).toBeVisible()
})

test('keeps an Inspector draft through detaching, minimizing and docking again', async ({
  page,
}) => {
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Checkout')
  await click('views.checkout.title')
  const editor = page.getByRole('textbox', { name: 'Translation', exact: true })
  await editor.fill('Local draft')
  await click('Detach Inspector')
  await expect(editor).toHaveValue('Local draft')
  await click('Minimize window')
  await expect(editor).toBeHidden()
  await click('Restore Inspector')
  await click('Dock Inspector')
  await expect(editor).toHaveValue('Local draft')
  await expect(page.getByRole('button', { name: 'Detach Inspector' })).toBeFocused()
})

for (const name of ['Translation table', 'Settings', 'Favorites and recent activity', 'Help']) {
  test('manages ' + name + ' as a workspace window', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: name === 'Help' ? /^Help/ : name, exact: true }).click()
    const frame = page.getByRole('dialog', { name, exact: true })
    const action = (label: string) => frame.getByRole('button', { name: label, exact: true })
    await expect(action('Dock ' + name)).toBeVisible({ timeout: 2000 })
    await expect(page.locator('dialog:modal')).toHaveCount(0)
    await action('Maximize window').click()
    await action('Restore window').click()
    const search = frame.getByRole('searchbox')
    if (name === 'Translation table') await search.fill('pay')
    await action('Dock ' + name).click()
    await expect(page.getByRole('tab', { name, exact: true })).toBeFocused()
    await page.getByRole('separator', { name: 'Inspector width' }).press('Home')
    await expect
      .poll(() =>
        frame.locator('.window-content').evaluate((el) => el.scrollWidth - el.clientWidth),
      )
      .toBeLessThanOrEqual(1)
    await action('Detach ' + name).click()
    if (name === 'Translation table') {
      await expect(search).toHaveValue('pay')
      await frame.getByRole('button', { name: 'Key usage' }).first().click()
      await expect(page.locator('dialog:modal')).toHaveAccessibleName('Key usage')
      await page.keyboard.press('Escape')
      await expect(frame).toBeVisible()
    }
  })
}
