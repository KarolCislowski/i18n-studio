import { chromium } from '@playwright/test'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const directory = resolve('apps/docs/public/lessons')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } })
  for (const file of readdirSync(directory).filter((name) => name.endsWith('.webm'))) {
    const path = resolve(directory, file)
    await page.goto(pathToFileURL(path).href)
    const video = page.locator('video')
    await video.evaluate(async (element) => {
      element.pause()
      element.controls = false
      await new Promise((done, fail) => {
        element.onseeked = done
        element.onerror = fail
        element.currentTime = element.duration * 0.42
      })
    })
    await video.screenshot({ path: path.replace(/\.webm$/, '.jpg'), quality: 83 })
  }
} finally {
  await browser.close()
}
