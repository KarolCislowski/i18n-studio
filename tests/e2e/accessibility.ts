import { expect, type Page } from '@playwright/test'
import axe from 'axe-core'

declare global {
  interface Window {
    axe: typeof axe
  }
}

export async function checkAccessibility(page: Page, view: string) {
  if (!(await page.evaluate(() => Boolean(window.axe)))) await page.evaluate(axe.source)
  const problems = await page.evaluate(async () => {
    const scanner = window.axe
    const result = await scanner.run(document, {
      iframes: false,
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    })
    return result.violations.flatMap((rule) =>
      rule.nodes.map((node) => [rule.id, node.target.join(' '), node.failureSummary].join(' ')),
    )
  })
  expect.soft(problems, view).toEqual([])
}
