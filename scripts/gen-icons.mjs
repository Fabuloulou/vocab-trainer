// Génère public/icon-192.png et public/icon-512.png (fond violet arrondi, « V » blanc).
// Lancé à chaque build : aucun binaire d'icône n'est stocké dans git.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
const VIOLET = [108, 76, 241, 255]
const WHITE = [255, 255, 255, 255]
const CLEAR = [0, 0, 0, 0]

function distSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1
  const l2 = dx * dx + dy * dy
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2))
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

function crc32(buf) {
  let table = crc32.table
  if (!table) {
    table = crc32.table = new Int32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      table[n] = c
    }
  }
  let c = ~0
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return ~c >>> 0
}

function chunk(tag, data) {
  const out = Buffer.alloc(8 + data.length + 4)
  out.writeUInt32BE(data.length, 0)
  out.write(tag, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}

function makePng(size) {
  const r = size * 0.2
  const th = size * 0.13
  const [ax, ay, bx, by, cx, cy] = [0.28 * size, 0.26 * size, 0.5 * size, 0.76 * size, 0.72 * size, 0.26 * size]
  const px = Buffer.alloc(size * (1 + size * 4))
  let o = 0
  for (let y = 0; y < size; y++) {
    px[o++] = 0
    for (let x = 0; x < size; x++) {
      const qx = Math.min(Math.max(x, r), size - r)
      const qy = Math.min(Math.max(y, r), size - r)
      const inside = Math.hypot(x - qx, y - qy) <= r
      const d = Math.min(distSeg(x, y, ax, ay, bx, by), distSeg(x, y, bx, by, cx, cy))
      const c = !inside ? CLEAR : d <= th / 2 ? WHITE : VIOLET
      px[o++] = c[0]; px[o++] = c[1]; px[o++] = c[2]; px[o++] = c[3]
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6 // 8 bits, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(px, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync(root, { recursive: true })
writeFileSync(join(root, 'icon-192.png'), makePng(192))
writeFileSync(join(root, 'icon-512.png'), makePng(512))
console.log('icônes générées: public/icon-192.png, public/icon-512.png')
