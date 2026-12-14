import { lstat, open } from 'node:fs/promises'
import { resolve } from 'node:path'
import { ProviderError } from '@marketverse/market-engine'

type Paths = { listing: string; main: string; gem: string }
export async function readLocalFile(path: string, max: number) {
  // No route accepts paths. Only an operator-specified local regular file is read.
  if (/^[\\/]{2}|^[a-z]+:\/\//i.test(path) || path.includes('\0'))
    throw new ProviderError('unsupported')
  const file = resolve(path)
  const info = await lstat(file)
  if (!info.isFile() || info.size === 0 || info.size > max) throw new ProviderError('unsupported')
  const fd = await open(file, 'r')
  try {
    const found = await fd.stat()
    if (!found.isFile() || found.size !== info.size || found.ino !== info.ino)
      throw new ProviderError('unsupported')
    const bytes = Buffer.alloc(info.size)
    let offset = 0
    while (offset < bytes.length) {
      const { bytesRead } = await fd.read(bytes, offset, bytes.length - offset, offset)
      if (!bytesRead) throw new ProviderError('unsupported')
      offset += bytesRead
    }
    const next = await fd.stat()
    if (next.size !== info.size || next.mtimeMs !== info.mtimeMs)
      throw new ProviderError('unsupported')
    return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.length)
  } finally {
    await fd.close()
  }
}
export async function readExchangeFiles(paths?: Paths) {
  if (!paths?.listing) {
    if (paths?.main || paths?.gem) throw new ProviderError('unsupported')
    return
  }
  try {
    return {
      listing: await readLocalFile(paths.listing, 8_000_000),
      main: paths.main ? await readLocalFile(paths.main, 12_000_000) : undefined,
      gem: paths.gem ? await readLocalFile(paths.gem, 12_000_000) : undefined,
    }
  } catch {
    throw new ProviderError('unsupported')
  }
}
