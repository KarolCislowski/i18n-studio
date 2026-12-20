import { it, expect } from 'vitest'
import { encodeText, decodeText } from './formats'
const entries = [
  ['shop.title', 'Łódź, "city"\n東京'],
  ['shop.total', '=1+2'],
  ['a', "'quoted"],
  ['other', '{n, plural, one {#} other {#}}'],
]
for (const format of ['json', 'csv'] as const)
  it('round trips raw ' + format + ' messages', () => {
    const text = encodeText(format, entries)
    if (format === 'csv') expect(text).toContain("'=1+2")
    else expect(JSON.parse(text).shop.total).toBe('=1+2')
    expect(decodeText(format, text)).toEqual(entries)
  })
it('refuses ambiguous or malformed files', () => {
  for (const data of [
    '{"a":"one","a":"two"}',
    '{"a":2}',
    '{"__proto__":"bad"}',
    '{"a.b":"one","a":{"b":"two"}}',
  ])
    expect(() => decodeText('json', data)).toThrow()
  for (const data of ['key,translation\na,1\na,2', 'key,text\ng,1', 'key,translation\na,"bad'])
    expect(() => decodeText('csv', data)).toThrow()
})
it('rejects oversized or invalid UTF-8 input before attempting a review', async () => {
  const { readTranslations } = await import('./files')
  await expect(readTranslations(new File([new Uint8Array(4194305)], 'big.json'))).rejects.toThrow(
    /4 MiB/,
  )
  await expect(readTranslations(new File([new Uint8Array([255])], 'bad.csv'))).rejects.toThrow()
})
