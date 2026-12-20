import type { Page } from '@playwright/test'
import { resolve } from 'node:path'
import { copyFileSync, mkdirSync } from 'node:fs'
import { test } from '@playwright/test'

// Leave reading time between actions, independently of application readiness.
export const pause = () => new Promise<void>((done) => setTimeout(done, 1150))
export async function record(page: Page, slug: string, run: () => Promise<void>) {
  const path = test.info().outputPath(slug + '.webm')
  await page.evaluate(() => document.fonts.ready)
  await page.screencast.start({ path, size: { width: 1360, height: 900 }, fps: 20 })
  try {
    await page.screencast.showActions({
      duration: 650,
      style: {
        title: 'display: none !important',
        highlight: 'outline: 3px solid #7354ec; outline-offset: 3px; border-radius: 6px',
      },
    })
    await pause()
    await run()
    await pause()
    await pause()
  } finally {
    await page.screencast.stop()
    await page.screencast.hideActions()
  }
  const folder = resolve('apps/docs/public/lessons')
  mkdirSync(folder, { recursive: true })
  copyFileSync(path, resolve(folder, slug + '.webm'))
}
