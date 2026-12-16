import type { ProfileFunction } from '../../../server/setup/profileFunctions'

export function profileAdapter(lookup?: ProfileFunction) {
  if (lookup)
    return `import { ${lookup.name} as readLocale } from '${lookup.module}'

export async function getProfileLocale(): Promise<string | null> {
  return (await readLocale()) ?? null
}
`
  return `// Server only. Read the authenticated session for the current request.
// Return null for guests and users without a saved language.
// Do not cache a user's preference across requests.
export async function getProfileLocale(): Promise<string | null> {
  // Replace this with your session lookup, for example:
  // const session = await getSession()
  // return session?.user?.locale ?? null
  return null
}
`
}

export function profileWriterAdapter(writer: ProfileFunction, locales: readonly string[]) {
  return `import 'server-only'
import { ${writer.name} as writeLocale } from '${writer.module}'

const supported = new Set<string>(${JSON.stringify([...locales].sort())})

// Call only after an explicit language choice. The app must authorize the current session.
export async function saveProfileLocale(locale: unknown): Promise<boolean> {
  if (typeof locale !== 'string' || !supported.has(locale)) return false
  return (await writeLocale(locale)) === true
}
`
}
