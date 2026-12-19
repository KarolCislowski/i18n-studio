import { fallbackChain } from '../../src/shared/fallbacks'
import { record } from '../../src/shared/metadata'
import { LanguageConflict } from './languageChecks'

export function fallbackPolicy(
  input: unknown,
  active: readonly string[],
  drafts: readonly string[] = [],
) {
  if (!record(input)) throw new LanguageConflict('Invalid fallback settings.')
  const links: Record<string, string> = {}
  for (const [source, target] of Object.entries(input)) {
    if (
      ![...active, ...drafts].includes(source) ||
      typeof target !== 'string' ||
      !active.includes(target)
    )
      throw new LanguageConflict('Choose an active fallback language for ' + source + '.')
    links[source] = target
  }
  try {
    for (const source of Object.keys(links)) fallbackChain(source, links)
  } catch (error) {
    throw new LanguageConflict(error instanceof Error ? error.message : 'Invalid fallback cycle.')
  }
  return links
}
