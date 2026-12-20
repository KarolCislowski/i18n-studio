import { readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs'
export const root = 'apps/playground-next/.next-e2e/docs/'
export async function isolated(files: string[], run: () => Promise<void>) {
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
