import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { headings, readSheet } from './formats'

const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const types = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
function relationship(kind: string, target: string) {
  return strToU8(
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${kind}" Target="${target}"/></Relationships>`,
  )
}
function cell(text: string) {
  if (text.length > 32767 || /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(text))
    throw Error('This message cannot be stored in an Excel cell. Export JSON instead.')
  return text
    .replace(/_x([0-9a-f]{4})_/gi, '_x005F_x$1_')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('\r', '&#13;')
}
export function workbook(entries: string[][]) {
  const rows = [headings, ...entries]
    .map((row, i) => {
      const cells = row
        .map(
          (value, j) =>
            `<c r="${j ? 'B' : 'A'}${i + 1}" t="inlineStr"><is><t xml:space="preserve">${cell(value)}</t></is></c>`,
        )
        .join('')
      return `<row r="${i + 1}">${cells}</row>`
    })
    .join('')
  return zipSync({
    '[Content_Types].xml': strToU8(
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${types}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${types}worksheet+xml"/></Types>`,
    ),
    '_rels/.rels': relationship('officeDocument', 'xl/workbook.xml'),
    'xl/workbook.xml': strToU8(
      `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Translations" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': relationship('worksheet', 'worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml': strToU8(
      `<worksheet xmlns="${main}"><cols><col min="1" max="1" width="40" customWidth="1"/><col min="2" max="2" width="85" customWidth="1"/></cols><sheetData>${rows}</sheetData></worksheet>`,
    ),
  })
}

function xml(bytes: Uint8Array) {
  const text = strFromU8(bytes)
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('Unsupported workbook XML.')
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.querySelector('parsererror')) throw Error('Invalid workbook XML.')
  return doc
}
function content(node: Element) {
  return Array.from(node.getElementsByTagNameNS(main, 't'), (t) => t.textContent)
    .join('')
    .replace(/_x([0-9a-f]{4})_/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
}
export function decodeWorkbook(bytes: Uint8Array) {
  const sheet = 'xl/worksheets/sheet1.xml'
  const strings = 'xl/sharedStrings.xml'
  const book = 'xl/workbook.xml'
  let total = 0
  const seen = new Set<string>()
  const files = unzipSync(bytes, {
    filter: (entry) => {
      if (![sheet, strings, book].includes(entry.name)) return false
      total += entry.originalSize
      if (seen.has(entry.name) || total > 8 * 1024 * 1024)
        throw Error('Duplicate workbook parts or workbook too large.')
      seen.add(entry.name)
      return true
    },
  })
  if (
    !files[sheet] ||
    !files[book] ||
    xml(files[book]).getElementsByTagNameNS(main, 'sheet').length !== 1
  )
    throw Error('Use an XLSX workbook with one worksheet.')
  const shared = files[strings]
    ? Array.from(xml(files[strings]).getElementsByTagNameNS(main, 'si'), content)
    : []
  const rows: string[][] = []
  for (const row of xml(files[sheet]).getElementsByTagNameNS(main, 'row')) {
    const values = ['', '']
    const columns = new Set<number>()
    for (const item of row.getElementsByTagNameNS(main, 'c')) {
      const name = item.getAttribute('r') ?? ''
      const type = item.getAttribute('t')
      if (item.getElementsByTagNameNS(main, 'f').length)
        throw Error('Remove spreadsheet formulas before importing.')
      const v = item.getElementsByTagNameNS(main, 'v')[0]?.textContent
      if (type !== 'inlineStr' && v == null) continue
      if (!/^[AB]\d+$/.test(name)) throw Error('Use only columns A and B.')
      const index = name.startsWith('A') ? 0 : 1
      if (columns.has(index)) throw Error('Duplicate spreadsheet cell.')
      columns.add(index)
      const text =
        type === 'inlineStr'
          ? content(item)
          : type === 's' && v && /^\d+$/.test(v)
            ? shared[Number(v)]
            : undefined
      if (text === undefined) throw Error('Use text cells for keys and translations.')
      values[index] = text
    }
    if (values.some(Boolean)) rows.push(values)
  }
  return readSheet(rows)
}
