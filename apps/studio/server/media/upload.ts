import { uploadLimit } from '../../src/shared/mediaLimits'
import { CatalogError } from '@i18n-studio/adapter-json'
import type { Change } from '../setup/recovery'

export function webVtt(bytes: Buffer) {
  return /^\uFEFF?WEBVTT(?:\s|$)/.test(bytes.toString('utf8', 0, 12))
}
const formats: Record<string, [string, (bytes: Buffer) => boolean]> = {
  png: ['image', (b) => b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))],
  jpg: ['image', (b) => b.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))],
  gif: ['image', (b) => /^GIF8[79]a/.test(b.toString('latin1', 0, 6))],
  webp: [
    'image',
    (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
  ],
  mp4: ['video', (b) => b.toString('latin1', 4, 8) === 'ftyp'],
  webm: ['video', (b) => b.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex'))],
  mp3: [
    'audio',
    (b) => b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 255 && ((b[1] ?? 0) & 224) === 224),
  ],
  wav: [
    'audio',
    (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE',
  ],
  pdf: ['document', (b) => b.toString('latin1', 0, 5) === '%PDF-'],
  vtt: ['subtitles', webVtt],
}
export function rasterImage(bytes: Buffer) {
  return Object.values(formats).some(([type, matches]) => type === 'image' && matches(bytes))
}
export function upload(name: unknown, data: unknown, type: string, locale: string): Change {
  if (
    typeof name !== 'string' ||
    !/^[\w-][\w.-]{0,119}\.[a-z0-9]+$/i.test(name) ||
    /^(con|prn|aux|nul|com\d|lpt\d)\./i.test(name)
  )
    throw new CatalogError(
      'Use a simple file name with letters, digits, dots, underscores or hyphens.',
    )
  const extension = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  const format = formats[extension === 'jpeg' ? 'jpg' : extension]
  if (typeof data !== 'string' || !data || Buffer.byteLength(data, 'base64') > uploadLimit)
    throw new CatalogError('Choose a nonempty file up to 16 MiB.')
  const bytes = Buffer.from(data, 'base64')
  if (!format || format[0] !== type || !format[1](bytes) || bytes.toString('base64') !== data)
    throw new CatalogError('Check the file type, extension and contents.')
  return {
    path: 'public/media/' + locale + '/' + name,
    encoding: 'base64',
    from: undefined,
    to: data,
  }
}
export function matchesClip(type: string, bytes: Buffer) {
  return Object.values(formats).some(([kind, check]) => kind === type && check(bytes))
}
