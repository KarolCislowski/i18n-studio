import { expect, test } from '@playwright/test'
import { checkAccessibility } from './accessibility'

test('offers a replayable practice translation and remembers release notices @a11y', async ({
  page,
}) => {
  await page.goto('/')
  const help = page.getByRole('button', { name: /^Help/ })
  await expect(help).toHaveAccessibleName('Help · Try Studio')
  await help.click()
  const dialog = page.getByRole('dialog', { name: 'Help' })
  await checkAccessibility(page, 'Help')
  await dialog.getByText('Try Studio').click()
  await dialog.getByRole('button', { name: 'Checkout' }).click()
  await dialog.getByLabel('Practice translation').fill('Do kasy')
  await expect(dialog.getByRole('status')).toHaveText('Do kasy')
  await dialog.getByRole('button', { name: 'Finish' }).click()
  await expect(help).toBeFocused()
  await page.reload()
  await expect(help).toHaveAccessibleName('Help')
  await page.evaluate(() => localStorage.setItem('studio.help.version', '1.0.0'))
  await page.reload()
  await expect(help).toHaveAccessibleName("Help · What's new")
  await help.click()
  await dialog.getByText("What's new").click()
  await expect(dialog.getByRole('heading', { name: 'Studio 1.6.0' })).toBeVisible()
  await expect(dialog).toContainText('Workspace layout')
  await expect(dialog).toContainText('Pin inspection')
  await expect(dialog).toContainText('Alt+P')
  await expect(dialog.getByRole('link')).toHaveAttribute('href', /\/docs\/workspace\/tour\/#tools$/)
  await page.reload()
  await expect(help).toHaveAccessibleName('Help')
  await help.click()
  await expect(dialog.getByText('Try Studio')).toBeVisible()
})

test('searches local handbook titles and opens a fixed tutorial URL only on selection', async ({
  page,
  context,
}) => {
  const urls: string[] = []
  await context.route('https://dev-i18n-studio.cislowski-karol.com/**', (route) => {
    urls.push(route.request().url())
    return route.fulfill({ body: 'Tutorial' })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Command palette' }).click()
  const search = page.getByRole('combobox', { name: 'Search commands' })
  await search.fill('? first five minutes')
  await expect(page.getByRole('listbox').getByRole('option', { selected: true })).toContainText(
    'Your first five minutes',
  )
  expect(urls).toEqual([])
  await search.press('Enter')
  await expect
    .poll(() => urls)
    .toEqual(['https://dev-i18n-studio.cislowski-karol.com/learn/first-preview/'])
})

test('keeps keyboard practice available without storage or a documentation origin', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Blocked')
      },
    }),
  )
  await page.route('http://localhost:4411/', async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      body: (await response.text()).replace(/<meta name="studio-handbook"[^>]*>/, ''),
    })
  })
  await page.goto('/')
  const help = page.getByRole('button', { name: 'Help', exact: true })
  await help.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Help' })
  await expect(dialog.getByRole('link')).toHaveCount(0)
  await dialog.getByText('Try Studio').press('Enter')
  await expect(dialog.getByRole('button', { name: 'Checkout' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog.getByLabel('Practice translation')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(help).toBeFocused()
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: 'Search commands' }).fill('? first five minutes')
  await expect(page.getByText('No matches')).toBeVisible()
})
