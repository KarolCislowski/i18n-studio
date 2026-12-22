import { createHash } from 'node:crypto'
import { open } from 'node:fs/promises'
import { webVtt } from './upload'

function dimensions(b: Buffer) {
  if (b.length < 24) return
  if (b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')))
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
  if (b.toString('ascii', 0, 3) === 'GIF')
    return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) }
  if (b.length >= 30 && b.toString('ascii', 8, 12) === 'WEBP') {
    switch (b.toString('ascii', 12, 16)) {
      case 'VP8X':
        return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) }
      case 'VP8 ':
        return { width: b.readUInt16LE(26) & 16383, height: b.readUInt16LE(28) & 16383 }
      case 'VP8L':
        return {
          width: 1 + (b.readUInt32LE(21) & 16383),
          height: 1 + ((b.readUInt32LE(21) >>> 14) & 16383),
        }
    }
  }
  if (b.readUInt16BE(0) !== 0xffd8) return
  for (let i = 2; i + 9 < b.length && b[i] === 255;) {
    const marker = b[i + 1]!
    if (marker === 255) {
      i++
      continue
    }
    if (marker === 218 || marker === 217) return
    if (marker >= 192 && marker <= 207 && ![196, 200, 204].includes(marker))
      return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) }
    i += 2 + b.readUInt16BE(i + 2)
  }
}
export async function fileFacts(path: string) {
  const handle = await open(path, 'r')
  try {
    const hash = createHash('sha256')
    const stat = await handle.stat()
    if (!stat.isFile() || stat.nlink !== 1) throw Error()
    const head = Buffer.alloc(Math.min(stat.size, 65536))
    let bytes = 0
    for await (const chunk of handle.createReadStream({ autoClose: false })) {
      if (bytes < head.length) chunk.copy(head, bytes)
      hash.update(chunk)
      bytes += chunk.length
    }
    const after = await handle.stat()
    if (bytes !== stat.size || after.mtimeMs !== stat.mtimeMs) throw Error()
    return { bytes, digest: hash.digest('hex'), vtt: webVtt(head), ...dimensions(head) }
  } finally {
    await handle.close()
  }
}
