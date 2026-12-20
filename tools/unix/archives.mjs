import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { crc32, gzipSync, gunzipSync, inflateRawSync } from 'node:zlib'
import { zipSync } from 'fflate'

export const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const block = 512
const rounded = (n) => Math.ceil(n / block) * block
const fixedTime = 1767225600 // UTC 2026-01-01
const sum = (header) => header.reduce((acc, byte, i) => acc + (i >= 148 && i < 156 ? 32 : byte), 0)
const octal = (header, offset, length) => {
  const s = header
    .toString('ascii', offset, offset + length)
    .split('\0')[0]
    .trim()
  if (!/^[0-7]+$/.test(s)) throw new Error('tar 数字字段不合法。')
  return parseInt(s, 8)
}

// Only used for checksum-pinned Node distributions and our own plain ustar files.
// Never extract links, extended paths or directory entries to the filesystem.
export function* tarMembers(bytes) {
  const tar = gunzipSync(bytes, { maxOutputLength: 256 << 20 })
  let at = 0
  while (at + block <= tar.length && tar[at]) {
    const h = tar.subarray(at, at + block)
    if (sum(h) !== octal(h, 148, 8)) throw new Error('tar 文件头校验失败。')
    const name = h.toString('utf8', 0, 100).split('\0')[0]
    const size = octal(h, 124, 12)
    at += block
    if (at + rounded(size) > tar.length) throw new Error('tar 内容不完整。')
    yield {
      name,
      type: h[156],
      mode: octal(h, 100, 8),
      data: tar.subarray(at, at + size),
      extended: h[345] !== 0,
    }
    at += rounded(size)
  }
  if (at + 1024 > tar.length || tar.subarray(at).some(Boolean)) throw new Error('tar 结尾不合法。')
}

function makeTar(files) {
  const parts = []
  for (const [name, { data, mode }] of files) {
    if (Buffer.byteLength(name) > 99) throw new Error('tar 文件名过长：' + name)
    const header = Buffer.alloc(block)
    const number = (value, offset, width) =>
      header.write(value.toString(8).padStart(width - 1, '0'), offset)
    header.write(name)
    number(mode, 100, 8)
    number(0, 108, 8)
    number(0, 116, 8)
    number(data.length, 124, 12)
    number(fixedTime, 136, 12)
    header[156] = name.endsWith('/') ? 53 : 48
    header.write('ustar\0' + '00', 257)
    header.write(sum(header).toString(8).padStart(6, '0') + '\0 ', 148)
    parts.push(header, data, Buffer.alloc(rounded(data.length) - data.length))
  }
  parts.push(Buffer.alloc(1024))
  // Build a Unix tarball on every host. Without an explicit OS byte,
  // zlib emits 10 on Windows and 3 on Linux, producing different release
  // hashes for the very same installed files.
  const packed = gzipSync(Buffer.concat(parts), { level: 6 })
  packed[9] = 3
  return packed
}

export function archive(files, mac) {
  if (!mac) return makeTar(files)
  // "made by Unix" plus the high 16 bits preserve executable mode on Windows builds.
  const entries = {}
  for (const [name, { data, mode }] of files) {
    const dir = name.endsWith('/')
    const attrs = ((dir ? 0o040000 : 0o100000) | mode) * 65536 + (dir ? 16 : 0)
    entries[name] = [
      data,
      { os: 3, attrs, level: !data.length || /\.(png|woff2|icns)$/.test(name) ? 0 : 6 },
    ]
  }
  return Buffer.from(zipSync(entries, { mtime: new Date(2026, 0, 1) }))
}

// Read both headers of each ZIP member. A successful generic unzip alone
// doesn't guarantee executable bits, unique paths or matching local names.
function checkZip(bytes, expected) {
  const end = bytes.length - 22
  const invalid = () => {
    throw new Error('ZIP 文件列表、权限或内容校验失败。')
  }
  if (
    end < 0 ||
    bytes.readUInt32LE(end) !== 0x06054b50 ||
    bytes.readUInt16LE(end + 10) !== expected.size ||
    bytes.readUInt16LE(end + 20) !== 0
  )
    invalid()
  const central = bytes.readUInt32LE(end + 16)
  let index = central,
    local = 0
  for (const [name, { data, mode }] of expected) {
    const directory = name.endsWith('/')
    const length = Buffer.byteLength(name)
    const compressed = bytes.readUInt32LE(index + 20)
    const method = bytes.readUInt16LE(index + 10)
    const start = local + 30 + length
    if (
      bytes.readUInt32LE(index) !== 0x02014b50 ||
      bytes.readUInt32LE(local) !== 0x04034b50 ||
      bytes[index + 5] !== 3 ||
      bytes.readUInt16LE(index + 40) !== ((directory ? 0o040000 : 0o100000) | mode) ||
      bytes.readUInt32LE(index + 42) !== local ||
      bytes.readUInt16LE(index + 28) !== length ||
      bytes.readUInt16LE(local + 26) !== length ||
      bytes.readUInt16LE(local + 28) !== 0 ||
      bytes.toString('utf8', index + 46, index + 46 + length) !== name ||
      bytes.toString('utf8', local + 30, start) !== name ||
      bytes.readUInt32LE(index + 24) !== data.length ||
      bytes.readUInt32LE(local + 22) !== data.length ||
      bytes.readUInt32LE(local + 18) !== compressed ||
      bytes.readUInt16LE(local + 8) !== method ||
      ![0, 8].includes(method) ||
      start + compressed > central
    )
      invalid()
    const packed = bytes.subarray(start, start + compressed)
    const raw =
      method === 0 ? packed : inflateRawSync(packed, { maxOutputLength: Math.max(1, data.length) })
    if (
      !raw.equals(data) ||
      crc32(raw) !== bytes.readUInt32LE(index + 16) ||
      bytes.readUInt32LE(index + 16) !== bytes.readUInt32LE(local + 14)
    )
      invalid()
    index += 46 + length
    local = start + compressed
  }
  if (index !== end || local !== central) invalid()
}

export function verifyArchive(bytes, files, mac) {
  if (mac) return checkZip(bytes, files)
  const remaining = new Map(files)
  for (const { name, mode, type, data, extended } of tarMembers(bytes)) {
    const file = remaining.get(name)
    if (
      !file ||
      extended ||
      type !== (name.endsWith('/') ? 53 : 48) ||
      mode !== file.mode ||
      !data.equals(file.data)
    )
      throw new Error('tar 文件与预期内容或权限不一致：' + name)
    remaining.delete(name)
  }
  if (remaining.size) throw new Error('tar 缺少应打包的文件。')
}
