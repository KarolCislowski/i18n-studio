import { decodeText, encodeText } from './formats'
import { decodeWorkbook, workbook } from './workbook'
export async function readTranslations(file: File) {
  if (file.size > 4 * 1024 * 1024) throw Error('Choose a file up to 4 MiB.')
  const format = file.name.split('.').pop()?.toLowerCase()
  if (format === 'xlsx') return decodeWorkbook(new Uint8Array(await file.arrayBuffer()))
  if (format !== 'csv' && format !== 'json') throw Error('Choose a JSON, CSV or XLSX file.')
  return decodeText(
    format,
    new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()),
  )
}
export function download(entries: string[][], locale: string, format: string) {
  if (format !== 'xlsx' && format !== 'json' && format !== 'csv')
    throw Error('Choose an export format.')
  const data = format === 'xlsx' ? workbook(entries) : encodeText(format, entries)
  const type = {
    json: 'application/json',
    csv: 'text/csv;charset=utf-8',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }[format]
  const url = URL.createObjectURL(new Blob([data], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = locale + '.' + format
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
