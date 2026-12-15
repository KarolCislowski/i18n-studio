import type { ProfileLookup } from '../../../server/setup/profileLookups'

export function profileAdapter(lookup?: ProfileLookup) {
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
