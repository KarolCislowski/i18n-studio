import { expect, type Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { button, capture, panel } from './captureTools'

async function studio(page: Page, cwd: string, run: () => Promise<void>) {
  const child = spawn(
    process.execPath,
    [
      'node_modules/dev-i18n-studio/bin/dev-i18n-studio.mjs',
      'dev',
      '--',
      process.execPath,
      'node_modules/next/dist/bin/next',
      'dev',
      '--hostname',
      'localhost',
      '--port',
      '3014',
    ],
    {
      cwd,
      env: { ...process.env, HOME: cwd, USERPROFILE: cwd, NEXT_TELEMETRY_DISABLED: '1' },
      stdio: 'inherit',
    },
  )
  const exit = once(child, 'exit')
  try {
    await expect
      .poll(
        () =>
          fetch('http://localhost:3014').then(
            (r) => r.status,
            () => 0,
          ),
        { timeout: 30000 },
      )
      .toBe(200)
    await page.goto('http://localhost:4414')
    await expect(page.getByText('Connected', { exact: true })).toBeVisible()
    await run()
  } finally {
    child.kill('SIGINT')
    await exit
  }
}
export async function languageWalkthrough(
  page: Page,
  cwd: string,
  lesson?: { record: (run: () => Promise<void>) => Promise<void>; pause: () => Promise<void> },
) {
  const catalog = (code: string) => resolve(cwd, 'shared/i18n/' + code + '.json')
  const seed = (code: string, home: string, sale: string) =>
    writeFileSync(catalog(code), JSON.stringify({ nav: { home, sale } }, null, 2))
  seed('en', 'Store home', 'Sale')
  seed('pl', 'Strona sklepu', 'Wyprzedaż')
  writeFileSync(
    resolve(cwd, 'features/catalog.tsx'),
    `import {useTranslations} from 'next-intl'
export default function Catalog(){
 const t=useTranslations()
 return <main><a href="/">{t('nav.home')}</a><h1>{t('nav.sale')}</h1></main>
}`,
  )
  const click = (name: string) => button(page, name).click()
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  const settings = async () => {
    await click('Settings')
    await click('Languages')
  }
  const shot = async (name: string, crop = dialog) => {
    if (lesson) return
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    })
    await capture(page, 'languages/' + name + '.png', crop)
  }
  const frame = page.frameLocator('iframe[title="Application preview"]')
  const preview = async () => {
    await page.getByRole('combobox', { name: 'Preview language' }).selectOption('de-AT')
  }
  const row = dialog.getByRole('listitem').filter({ hasText: 'de-AT' })
  await studio(page, cwd, async () => {
    await settings()
    await click('Add language')
    await dialog.getByRole('searchbox').fill('de-AT')
    await dialog.getByRole('button', { name: /de-AT/ }).click()
    await dialog.getByLabel('Start from').selectOption('pl')
    await shot('add')
    await click('Review changes')
    await expect(dialog).toContainText('Needs review')
    await shot('plan')
    await click('Apply changes')
    await click('Keep changes')
    await expect(dialog).toContainText('Restart required')
  })
  await studio(page, cwd, async () => {
    await preview()
    const home = frame.locator('a[href="/"]')
    await expect(home).toHaveText('Strona sklepu')
    await click('Inspect translations')
    await home.click()
    await panel(page).getByRole('textbox', { name: 'Translation', exact: true }).fill('Startseite')
    await click('Save changes')
    await expect(home).toHaveText('Startseite')
    await click('Inspect translations')
    const activate = async () => {
      await click('Compare languages')
      await page.getByLabel('Language for preview 2').selectOption('en')
      await expect(page.frameLocator('iframe[title="Preview 2"]').locator('a')).toHaveText(
        'Store home',
      )
      await expect(page.frameLocator('iframe[title="Preview 1"]').locator('a')).toHaveText(
        'Startseite',
      )
      await lesson?.pause()
      await lesson?.pause()
      if (!lesson) await capture(page, 'languages/draft.png')
      await click('Compare languages')
      await settings()
      await row.getByRole('button', { name: 'Activate' }).click()
      const report = dialog.getByRole('region', { name: 'Activation readiness' })
      await expect(report).toContainText('0 / 2 approved')
      await report.getByText('Needs review (2)', { exact: true }).click()
      await shot('activate', report)
      await lesson?.pause()
      await lesson?.pause()
      await click('Apply changes')
      await expect(dialog).toContainText('Language activated')
      await click('Keep changes')
    }
    if (lesson) await lesson.record(activate)
    else await activate()
  })
  if (lesson) return
  await studio(page, cwd, async () => {
    await settings()
    const before = readFileSync(catalog('de-AT'), 'utf8')
    await row.getByRole('button', { name: 'Archive' }).click()
    await shot('archive-plan')
    await click('Apply changes')
    await click('Keep changes')
    expect(readFileSync(catalog('de-AT'), 'utf8')).toBe(before)
  })
  await studio(page, cwd, async () => {
    await settings()
    await expect(row).toContainText('Archived')
    await shot('archive')
    await row.getByRole('button', { name: 'Reactivate' }).click()
    await expect(dialog).toContainText('Activation readiness')
    await click('Apply changes')
    await click('Keep changes')
  })
  seed('de-AT', 'Startseite', '')
  await studio(page, cwd, async () => {
    await settings()
    await click('Fallbacks')
    await dialog.getByLabel('Fallback for pl').selectOption('en')
    await expect(dialog.getByLabel('Fallback for en').locator('option[value="pl"]')).toBeDisabled()
    await dialog.getByLabel('Fallback for de-AT').selectOption('pl')
    await expect(dialog).toContainText('de-AT → pl → en')
    await shot('fallbacks')
    await click('Review changes')
    await click('Apply changes')
    await click('Keep changes')
  })
  await studio(page, cwd, async () => {
    await preview()
    await expect(frame.locator('h1')).toHaveText('Wyprzedaż')
    await click('Inspect translations')
    await frame.locator('h1').click()
    await expect(panel(page)).toContainText('Fallback from pl')
    await shot('origin', panel(page))
  })
}
