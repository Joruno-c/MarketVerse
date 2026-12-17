import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  readdirSync,
  realpathSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { download, setup } from './dottie.mjs'

const cli = fileURLToPath(new globalThis.URL('./dottie.mjs', import.meta.url))
const server = process.platform === 'win32' ? 'llama-server.exe' : 'llama-server'
const weights = Buffer.from('offline-test-weights')
const silent = () => {}
const spec = (name, bytes, host = 'huggingface.co') => ({
  name,
  url: 'https://' + host + '/test/' + name,
  bytes: bytes.length,
  sha: createHash('sha256').update(bytes).digest('hex'),
})
const model = spec('weights.gguf', weights)
function temp(t) {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'dottie-'))
  t.after(() => folder.remove())
  return realpathSync(folder.path)
}
const redirect = (location) => new globalThis.Response(null, { status: 302, headers: { location } })

function pack(home, entries, zip = false) {
  const name = zip ? 'runtime.zip' : 'runtime.tar.gz'
  execFileSync('tar', [zip ? '-caf' : '-czf', name, ...entries], {
    cwd: home,
    env: { ...process.env, COPYFILE_DISABLE: '1' },
    windowsHide: true,
  })
  const bytes = readFileSync(join(home, name))
  return { bytes, runtime: spec(name, bytes, 'github.com') }
}

test('检查、非交互调用和取消不创建目录，不访问网络', async (t) => {
  const home = temp(t)
  const options = { home, platform: 'linux-x64', request: assert.fail, report: silent }
  await assert.rejects(setup({ ...options, check: true, confirm: assert.fail }), /检查模式/)
  await setup({ ...options, confirm: () => false })
  await assert.rejects(
    setup({ ...options, platform: 'darwin-x64', confirm: assert.fail }),
    /手动安装/,
  )
  for (const check of [true, false]) {
    const result = spawnSync(process.execPath, [cli, ...(check ? ['--check'] : [])], {
      env: { ...process.env, HOME: home, USERPROFILE: home },
      input: 'y\n',
      windowsHide: true,
      encoding: 'utf8',
    })
    assert.equal(result.status, 1)
    assert.match(result.stderr, check ? /检查模式|手动安装/ : /交互式终端|手动安装/)
  }
  assert.deepEqual(readdirSync(home), [])
})

for (const wrapped of [true, false])
  test('固定归档校验及' + (wrapped ? '单层目录' : '平铺文件') + '解压，不启动引擎', async (t) => {
    const home = temp(t)
    const prefix = 'llama-b13410'
    const source = wrapped ? join(home, prefix) : home
    if (wrapped) mkdirSync(source)
    writeFileSync(join(source, server), 'not an executable', { mode: 0o700 })
    writeFileSync(join(source, 'engine.lib'), 'dependency')
    if (wrapped && process.platform !== 'win32')
      symlinkSync('engine.lib', join(source, 'engine.alias'))
    const { bytes, runtime } = pack(
      home,
      wrapped ? [prefix] : [server, 'engine.lib'],
      !wrapped && process.platform === 'win32',
    )
    const root = join(home, '.marketverse', 'dottie')
    const request = async (url) => {
      if (url.hostname === 'github.com')
        return redirect('https://release-assets.githubusercontent.com/test')
      if (url.hostname === 'huggingface.co') return redirect('https://us.aws.cdn.hf.co/test')
      return new globalThis.Response(
        url.hostname === 'release-assets.githubusercontent.com' ? bytes : weights,
      )
    }
    const options = { home, runtime, weights: model, report: silent }
    await setup({ ...options, confirm: () => true, request })
    assert.equal(readFileSync(join(root, 'b13410', server), 'utf8'), 'not an executable')
    assert.equal(readFileSync(join(root, 'b13410', 'engine.lib'), 'utf8'), 'dependency')
    assert.deepEqual(readFileSync(join(root, model.name)), weights)
    assert.deepEqual(readdirSync(root).sort(), ['b13410', model.name])
    await setup({ ...options, check: true, request: assert.fail, confirm: assert.fail })
    await setup({ ...options, request: assert.fail, confirm: assert.fail })
  })

test('摘要正确但归档目录结构异常也拒绝解压', async (t) => {
  const home = temp(t)
  mkdirSync(join(home, 'unexpected'))
  writeFileSync(join(home, 'unexpected', server), 'not an executable')
  const { bytes, runtime } = pack(home, ['unexpected'])
  await assert.rejects(
    setup({
      home,
      runtime,
      weights: model,
      report: silent,
      confirm: () => true,
      request: async () => new globalThis.Response(bytes),
    }),
    /路径异常/,
  )
  assert.deepEqual(readdirSync(join(home, '.marketverse', 'dottie')), [runtime.name + '.part'])
})

test('中断后请求续传，合并后再次校验整件，不重复下载完整缓存', async (t) => {
  const home = temp(t)
  const part = join(home, model.name + '.part')
  const first = weights.subarray(0, 7)
  await assert.rejects(
    download(home, model, silent, async () => new globalThis.Response(first)),
    /下载中断/,
  )
  assert.deepEqual(readFileSync(part), first)
  for (const response of [
    new globalThis.Response(weights),
    new globalThis.Response(weights.subarray(7), {
      status: 206,
      headers: { 'content-range': 'bytes 4-9/10' },
    }),
  ]) {
    await assert.rejects(
      download(home, model, silent, async () => response),
      /响应无效/,
    )
    assert.deepEqual(readFileSync(part), first)
  }
  await download(home, model, silent, async (_, options) => {
    assert.equal(options.headers.Range, 'bytes=7-')
    return new globalThis.Response(weights.subarray(7), {
      status: 206,
      headers: {
        'content-range': 'bytes 7-' + (weights.length - 1) + '/' + weights.length,
      },
    })
  })
  assert.deepEqual(readFileSync(part), weights)
  await download(home, model, silent, assert.fail)
})

test('拒绝改换来源、协议、端口或凭据的重定向，下载不泄露签名参数', async (t) => {
  const home = temp(t)
  for (const url of [
    'http://huggingface.co/path',
    'https://huggingface.co.invalid',
    'https://127.0.0.1',
    'https://huggingface.co:444',
    'https://github.com',
    'https://demo@huggingface.co',
  ]) {
    let calls = 0
    await assert.rejects(
      download(home, model, silent, async () => {
        calls++
        return redirect(url + '?signature=do-not-log')
      }),
      (err) => err.message.includes('未批准') && !err.message.includes('do-not-log'),
    )
    assert.equal(calls, 1)
  }
  assert.deepEqual(readdirSync(home), [])
})

test('错误长度或摘要不解压、不安装、不覆盖已有文件', async (t) => {
  const home = temp(t)
  const root = join(home, '.marketverse', 'dottie')
  const runtime = spec('runtime.zip', weights, 'github.com')
  const options = { home, weights: model, runtime, report: silent, confirm: () => true }
  await assert.rejects(
    setup({
      ...options,
      request: async () => new globalThis.Response(Buffer.alloc(weights.length)),
    }),
    /SHA-256/,
  )
  assert.equal(existsSync(join(root, 'b13410')), false)
  await assert.rejects(
    download(
      root,
      model,
      silent,
      async () => new globalThis.Response(Buffer.alloc(weights.length + 1)),
    ),
    /超过/,
  )
  const path = join(root, model.name)
  writeFileSync(path, 'keep')
  await assert.rejects(setup({ ...options, request: assert.fail }), /长度/)
  assert.equal(readFileSync(path, 'utf8'), 'keep')
})

test('不跟随安装目录链接，不在多重硬链接上续写', async (t) => {
  const home = temp(t)
  const outside = temp(t)
  const path = join(home, '.marketverse')
  symlinkSync(outside, path, 'junction')
  try {
    await assert.rejects(setup({ home, confirm: assert.fail, request: assert.fail }), /链接/)
    assert.deepEqual(readdirSync(outside), [])
  } finally {
    unlinkSync(path)
  }
  const target = join(outside, 'keep')
  writeFileSync(target, 'untouched')
  linkSync(target, join(home, model.name + '.part'))
  await assert.rejects(download(home, model, silent, assert.fail), /链接/)
  assert.equal(readFileSync(target, 'utf8'), 'untouched')
})
