import { readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { button, checkout, capture } from './captureTools'

const root = 'apps/playground-next/.next-e2e/docs/'
const component = root + 'src/features/checkout/index.tsx'
const catalogs = ['sv', 'pl'].map((code) => root + 'src/shared/i18n/' + code + '.json')
async function isolated(files: string[], run: () => Promise<void>) {
  const before = files.map((file) => (existsSync(file) ? readFileSync(file, 'utf8') : undefined))
  try {
    await run()
  } finally {
    files.forEach((file, index) => {
      const original = before[index]
      if (original === undefined) {
        if (existsSync(file)) unlinkSync(file)
      } else if (!existsSync(file) || readFileSync(file, 'utf8') !== original)
        writeFileSync(file, original)
    })
  }
}
async function shot(page: Page, name: string) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  await capture(page, 'migration/' + name + '.png', page.getByRole('dialog'))
}

test('migration from a hardcoded label to a reviewed JSX replacement', async ({ page }) => {
  const frame = await checkout(page)
  await button(page, 'Inspect translations').click()
  const shipping = frame.getByText('Free shipping', { exact: true })
  await expect(shipping).toHaveCSS('outline-style', 'dashed')
  await shipping.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Replace text in component')).toBeChecked()
  await shot(page, 'detect')
  await dialog.getByLabel('Key', { exact: true }).fill('views.checkout.shipping')
  await dialog.getByLabel('Swedish translation').fill('Fri frakt')
  await dialog.getByLabel('Polish translation').fill('Darmowa dostawa')
  await button(page, 'Preview changes').click()
  await expect(dialog).toContainText("<small>{t('views.checkout.shipping')}</small>")
  await shot(page, 'replace')
  await isolated([component, ...catalogs], async () => {
    const changed = readFileSync(component, 'utf8') + '\n'
    writeFileSync(component, changed)
    await button(page, 'Apply changes').click()
    await expect(dialog.getByRole('alert')).toBeVisible()
    expect(readFileSync(component, 'utf8')).toBe(changed)
  })
})
test('migration exclusion and restore', async ({ page }) => {
  await isolated([root + 'i18n-studio.metadata.json'], async () => {
    const frame = await checkout(page)
    await button(page, 'Inspect translations').click()
    const label = frame.getByText('Free shipping', { exact: true })
    await label.click()
    await button(page, 'Exclude from translation').click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.reload()
    await expect(label).toBeVisible()
    await button(page, 'Inspect translations').click()
    const list = page.getByRole('region', { name: 'Hardcoded text' })
    await list.getByText('Excluded (1)').click()
    await expect(button(page, 'Restore Free shipping')).toBeVisible()
    await capture(page, 'migration/exclude.png', list)
    await button(page, 'Restore Free shipping').click()
    await expect(label).toHaveCSS('outline-style', 'dashed')
  })
})
test('migration dynamic count with a preview-only sample', async ({ page }) => {
  const frame = await checkout(page)
  const original = readFileSync(component, 'utf8')
  await isolated([component, ...catalogs], async () => {
    const source = original
      .replace(
        '  const t = createTranslator',
        '  const statistics = { jobs: { total: 25000 } }\n  const t = createTranslator',
      )
      .replace('Free shipping', '{statistics.jobs.total} jobs')
    writeFileSync(component, source)
    const label = frame.getByText('25000 jobs', { exact: true })
    await expect(label).toBeVisible()
    await button(page, 'Inspect translations').click()
    await label.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByLabel('Source expression for count')).toHaveValue(
      'statistics.jobs.total',
    )
    await dialog.getByLabel('Key', { exact: true }).fill('views.checkout.jobCount')
    const swedish = dialog.getByRole('group', { name: 'Swedish' })
    await swedish.getByLabel('Preview count').fill('37')
    await swedish.getByLabel('other form', { exact: true }).fill('# jobb')
    await dialog
      .getByRole('group', { name: 'Polish' })
      .getByLabel('other form', { exact: true })
      .fill('# ofert pracy')
    await button(page, 'Preview changes').click()
    await expect(dialog).toContainText(
      "t('views.checkout.jobCount', { count: statistics.jobs.total })",
    )
    await shot(page, 'bindings')
    await button(page, 'Apply changes').click()
    await expect(dialog).toBeHidden()
    const code = readFileSync(component, 'utf8')
    expect(code).toContain('count: statistics.jobs.total')
    expect(code).not.toContain('count: 37')
    for (const path of catalogs)
      expect(JSON.parse(readFileSync(path, 'utf8')).views.checkout.jobCount).not.toContain('37')
  })
})
test('migration local label with a formatter', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1550 })
  const frame = await checkout(page)
  await isolated([component], async () => {
    const source =
      readFileSync(component, 'utf8')
        .replace(
          '  const t = createTranslator({ locale, messages })',
          [
            '  const t = createTranslator({ locale, messages })',
            '  const jobFilters = 25000',
            '  const jobCountLabel = `${formatJobCount(getHeroJobCount(jobFilters))} jobs`',
          ].join('\n'),
        )
        .replace(
          '<small>Free shipping</small>',
          '<CampaignHeadline>{jobCountLabel}</CampaignHeadline><span hidden>{jobCountLabel}</span>',
        ) +
      '\nfunction CampaignHeadline({children}:{children:string}){return <small>{children}</small>}\nfunction getHeroJobCount(value:number){return value}\nfunction formatJobCount(value:number){return value.toLocaleString("sv-SE").replace(/\\s/g," ")}'
    writeFileSync(component, source)
    await expect(frame.locator('small').filter({ hasText: '25 000 jobs' })).toBeVisible()
    await button(page, 'Inspect translations').click()
    await page
      .getByRole('region', { name: 'Rendered text' })
      .getByText('25 000 jobs')
      .first()
      .click()
    await button(page, 'Find in project').click()
    await page
      .getByRole('button', { name: /Use source.*checkout\/index.tsx/ })
      .first()
      .click()
    const dialog = page.getByRole('dialog', { name: 'Add key' })
    await expect(dialog.getByLabel('Change scope')).toHaveValue('usage')
    await expect(dialog.getByLabel('Number formatting')).toHaveValue('keep')
    await dialog.getByLabel('Key', { exact: true }).fill('views.checkout.jobCount')
    await shot(page, 'labels')
    await button(page, 'Preview changes').click()
    await expect(dialog).toContainText('{formattedCount} jobs')
  })
})
for (const action of ['move', 'merge', 'split']) {
  test('key usage and ' + action, async ({ page }) => {
    const file = root + 'src/ContactForm.tsx'
    await isolated([file, ...catalogs], async () => {
      writeFileSync(
        file,
        [
          "import {useTranslations} from 'next-intl'",
          'export function ContactForm(){',
          'const t=useTranslations()',
          'return <form>',
          ...Array.from({ length: 15 }, () => "<button>{t('actions.send')}</button>"),
          "<button>{t('actions.submit')}</button>",
          "<a>{t('actions.start')}</a></form>}",
        ].join('\n'),
      )
      catalogs.forEach((path, index) =>
        writeFileSync(
          path,
          JSON.stringify(
            {
              ...JSON.parse(readFileSync(path, 'utf8')),
              actions: index
                ? { send: 'Wyślij', submit: 'Prześlij', start: 'Początek' }
                : { send: 'Skicka', submit: 'Sänd', start: 'Start' },
            },
            null,
            2,
          ),
        ),
      )
      await checkout(page)
      await button(page, 'Key usage').click()
      const dialog = page.getByRole('dialog', { name: 'Key usage' })
      const key = action === 'move' ? 'actions.start' : 'actions.send'
      await dialog.getByLabel('Filter keys or files').fill(key)
      await expect(button(page, 'Manage ' + key)).toBeVisible()
      if (action === 'move') await shot(page, 'usage')
      await button(page, 'Manage ' + key).click()
      if (action === 'move') {
        await expect(button(page, 'Review deletion')).toBeDisabled()
        await dialog.getByLabel('New key').fill('checkout.begin')
      } else if (action === 'merge') {
        await button(page, 'Merge into existing key').click()
        await dialog.getByLabel('Destination key').fill('actions.submit')
        await button(page, 'Compare keys').click()
        await dialog.getByRole('radio', { name: /Skicka/ }).check()
        await dialog.getByRole('radio', { name: /Prześlij/ }).check()
        await shot(page, 'merge')
      } else {
        await button(page, 'Split key').click()
        await dialog.getByLabel('New key').fill('actions.confirm')
        const boxes = dialog.getByRole('checkbox', { name: /ContactForm.*ContactForm.tsx/ })
        await expect(boxes).toHaveCount(12)
        await boxes.nth(1).check()
        await boxes.nth(10).check()
        await button(page, 'Next usages').click()
        await boxes.last().check()
        await expect(dialog.getByText('3 of 15 selected')).toBeVisible()
        await shot(page, 'split')
      }
      await button(page, 'Review ' + action).click()
      await expect(button(page, 'Apply ' + action)).toBeVisible()
      if (action === 'move') await shot(page, 'move')
      if (action === 'split') await expect(dialog.locator('ins')).toHaveCount(3)
      await button(page, 'Apply ' + action).click()
      const target =
        action === 'move'
          ? 'checkout.begin'
          : action === 'merge'
            ? 'actions.submit'
            : 'actions.confirm'
      await expect
        .poll(() => readFileSync(file, 'utf8').split(target).length - 1)
        .toBe(action === 'move' ? 1 : action === 'merge' ? 16 : 3)
      if (action === 'split')
        expect(readFileSync(file, 'utf8').split('actions.send')).toHaveLength(13)
    })
  })
}
