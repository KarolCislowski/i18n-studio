import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const chunks = '.next/static/chunks'
const files = readdirSync(chunks, { recursive: true })
  .filter((file) => file.endsWith('.js'))
  .map((file) => join(chunks, file))
files.push('.next/server/app/checkout.html')
for (const file of files) {
  const marker = readFileSync(file, 'utf8').match(
    /i18n:select|i18n:preview|i18n:language|i18n-studio-locale|data-i18n-key|data-i18n-static/,
  )
  if (marker) throw new Error(`Development marker "${marker[0]}" found in ${file}`)
}
