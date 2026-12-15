import { messageLiterals } from '@i18n-studio/core'
import type { Term } from '../../shared/metadata'

const characters = new Intl.Segmenter()
export function guidance(draft: string, terms: Term[]) {
  const count = Array.from(characters.segment(draft)).length
  const warnings: string[] = []
  if (terms.length) {
    const text = messageLiterals(draft).map((part) => part.normalize('NFC'))
    for (const { avoid, preferred } of terms) {
      const escaped = avoid
        .trim()
        .normalize('NFC')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const pattern = new RegExp('(?<![\\p{L}\\p{N}_])' + escaped + '(?![\\p{L}\\p{N}_])', 'iu')
      if (text.some((part) => pattern.test(part)))
        warnings.push('Use “' + preferred + '” instead of “' + avoid + '”.')
    }
  }
  return { count, warnings }
}
