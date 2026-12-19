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
  truncateSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir, totalmem } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  download,
  installDottie,
  installerInfo,
  modelFor,
  pendingBytes,
  selectedModel,
  settleFiles,
  setup,
  SetupError,
} from './dottie.mjs'

const cli = fileURLToPath(new globalThis.URL('./dottie.mjs', import.meta.url))
const windows = process.platform === 'win32'
const engineEntry = windows
  ? 'llama-completion.exe'
  : process.platform === 'darwin'
    ? 'llama-completion'
    : 'llama-server'
const expectedFiles = windows
  ? [
      engineEntry,
      'llama-completion-impl.dll',
      'llama-common.dll',
      'llama.dll',
      'ggml.dll',
      'ggml-base.dll',
      'ggml-vulkan.dll',
      'libomp.dll',
      'LICENSE-LLVM-OpenMP',
      ...'alderlake cannonlake cascadelake cooperlake haswell icelake ivybridge piledriver sandybridge sapphirerapids skylakex sse42 x64 zen4'
        .split(' ')
        .map((cpu) => 'ggml-cpu-' + cpu + '.dll'),
    ]
  : [engineEntry, 'engine.lib']
const excludedFiles = windows
  ? [
      'llama-server.exe',
      'llama-server-impl.dll',
      'ggml-rpc-server.exe',
      'ggml-rpc.dll',
      'llama-cli.exe',
      'ggml-cpu-unknown.dll',
      'unrelated.dll',
    ]
  : []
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
    setup({ ...options, platform: 'freebsd-x64', confirm: assert.fail }),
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

test('缺失或相对的用户主目录不能将模型安装在工作目录', async () => {
  for (const home of ['', '.', 'relative-home'])
    await assert.rejects(
      setup({ home, request: assert.fail, confirm: assert.fail, report: silent }),
      /用户的主目录/,
    )
})

test('桌面服务被打包为入口脚本时不会自动运行安装器 CLI', (t) => {
  const home = temp(t)
  const entry = join(home, 'MarketVerse.mjs')
  writeFileSync(entry, readFileSync(cli))
  const result = spawnSync(process.execPath, [entry, '--no-open'], {
    env: { ...process.env, HOME: home, USERPROFILE: home },
    encoding: 'utf8',
    windowsHide: true,
  })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout, '')
  assert.deepEqual(readdirSync(home), ['MarketVerse.mjs'])
})

for (const [build, wrapped] of [
  ['b13410', true],
  ['b13410', false],
  ['b13000', true],
])
  test(
    build + ' 固定归档校验及' + (wrapped ? '单层目录' : '平铺文件') + '解压，不启动引擎',
    async (t) => {
      const home = temp(t)
      const prefix = 'llama-' + build
      const source = wrapped ? join(home, prefix) : home
      if (wrapped) mkdirSync(source)
      const entries = [...expectedFiles, ...excludedFiles]
      for (const name of entries)
        writeFileSync(
          join(source, name),
          name === engineEntry ? 'not an executable' : 'dependency',
          {
            mode: 0o700,
          },
        )
      if (wrapped && process.platform !== 'win32') {
        symlinkSync('engine.lib', join(source, 'engine.alias'))
        symlinkSync('engine.alias', join(source, 'engine.dylib'))
      }
      const { bytes, runtime } = pack(
        home,
        wrapped ? [prefix] : entries,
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
      const options = { home, runtime: { ...runtime, build }, weights: model, report: silent }
      const events = []
      await setup({
        ...options,
        confirm: () => true,
        request,
        onProgress: (event) => events.push(event),
      })
      const total = bytes.length + weights.length
      assert.deepEqual(events[0], { stage: 'checking', downloaded: 0, total })
      assert.deepEqual(events.at(-1), { stage: 'done', downloaded: total, total })
      assert.deepEqual(
        [...new Set(events.map((e) => e.stage))],
        ['checking', 'engine', 'verifying', 'extracting', 'model', 'done'],
      )
      for (const [i, event] of events.entries()) {
        assert.deepEqual(Object.keys(event).sort(), ['downloaded', 'stage', 'total'])
        assert.equal(event.total, total)
        assert.ok(event.downloaded >= (events[i - 1]?.downloaded ?? 0) && event.downloaded <= total)
      }
      assert.equal(readFileSync(join(root, build, engineEntry), 'utf8'), 'not an executable')
      if (windows)
        assert.deepEqual(readdirSync(join(root, build)).sort(), [...expectedFiles].sort())
      else assert.equal(readFileSync(join(root, build, 'engine.lib'), 'utf8'), 'dependency')
      if (wrapped && process.platform !== 'win32')
        assert.equal(readFileSync(join(root, build, 'engine.dylib'), 'utf8'), 'dependency')
      assert.deepEqual(readFileSync(join(root, model.name)), weights)
      assert.deepEqual(readdirSync(root).sort(), [build, model.name])
      await setup({ ...options, check: true, request: assert.fail, confirm: assert.fail })
      await setup({ ...options, request: assert.fail, confirm: assert.fail })
    },
  )

if (windows) {
  test('Windows 拒绝缺少命令行主库的归档，不以服务程序代替命令行', async (t) => {
    const home = temp(t)
    const entries = [...expectedFiles, ...excludedFiles].filter(
      (item) => item !== 'llama-completion-impl.dll',
    )
    for (const name of entries) writeFileSync(join(home, name), 'offline stub')
    const { bytes, runtime } = pack(home, entries, true)
    await assert.rejects(
      setup({
        home,
        runtime,
        weights: model,
        report: silent,
        confirm: () => true,
        request: async () => new globalThis.Response(bytes),
      }),
      /命令行引擎/,
    )
    const root = join(home, '.marketverse', 'dottie')
    assert.deepEqual(readdirSync(root), [runtime.name + '.part'])
    const installed = join(root, 'b13410')
    mkdirSync(installed)
    writeFileSync(join(installed, 'llama-server.exe'), 'offline stub')
    writeFileSync(join(root, model.name), weights)
    const check = () =>
      setup({ home, check: true, weights: model, report: silent, request: assert.fail })
    await assert.rejects(check(), /缺少启动文件/)
    for (const name of expectedFiles) writeFileSync(join(installed, name), 'offline stub')
    await check()
    assert.equal(readFileSync(join(installed, 'llama-server.exe'), 'utf8'), 'offline stub')
  })
}

test('摘要正确但归档目录结构异常也拒绝解压', async (t) => {
  const home = temp(t)
  mkdirSync(join(home, 'unexpected'))
  writeFileSync(join(home, 'unexpected', engineEntry), 'not an executable')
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

test('拒绝伪造的长度、传输压缩、循环重定向和归档路径', async (t) => {
  const home = temp(t)
  for (const headers of [{ 'content-length': '1' }, { 'content-encoding': 'gzip' }])
    await assert.rejects(
      download(home, model, silent, async () => new globalThis.Response(weights, { headers })),
      /响应无效/,
    )
  let count = 0
  await assert.rejects(
    download(home, model, silent, async () => {
      count++
      return redirect(model.url)
    }),
    /重定向异常/,
  )
  assert.equal(count, 6)
  await assert.rejects(
    download(home, { ...model, name: '../other' }, silent, assert.fail),
    /文件名/,
  )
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

function modelOnly(t) {
  const home = temp(t)
  const root = join(home, '.marketverse', 'dottie')
  const engine = join(root, 'b13410')
  mkdirSync(engine, { recursive: true })
  writeFileSync(join(engine, engineEntry), 'not an executable', { mode: 0o700 })
  const options = {
    home,
    platform: 'linux-x64',
    weights: model,
    report: silent,
    confirm: () => true,
  }
  return { options, root, part: join(root, model.name + '.part') }
}

const resumed = (n) =>
  new globalThis.Response(weights.subarray(n), {
    status: 206,
    headers: { 'content-range': 'bytes ' + n + '-' + (weights.length - 1) + '/' + weights.length },
  })

const platforms = [
  ['win32-x64', 'b13410', 'win-vulkan-x64.zip', 30859044],
  ['linux-x64', 'b13410', 'ubuntu-x64.tar.gz', 24616693],
  ['darwin-arm64', 'b13410', 'macos-arm64.tar.gz', 17717637],
  ['darwin-x64', 'b13000', 'macos-x64.tar.gz', 12796715],
]

test('仅总内存低于 16 GiB 的 Mac 使用 4B，安装和校验采用同一份固定模型资料', async (t) => {
  const gib = 1024 ** 3
  const small = modelFor('darwin', 7 * gib)
  const large = modelFor('darwin', 16 * gib)
  assert.equal(modelFor('darwin', 8 * gib), small)
  assert.equal(modelFor('darwin', 16 * gib - 1), small)
  assert.equal(modelFor('darwin', 16 * gib), large)
  assert.equal(modelFor('linux', 7 * gib), large)
  assert.equal(modelFor('win32', 8 * gib), large)
  assert.equal(selectedModel, modelFor(process.platform, totalmem()))
  assert.deepEqual(small, {
    name: 'Qwen3-4B-Q4_K_M.gguf',
    url: 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf',
    bytes: 2497280256,
    sha: '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5',
    label: 'Qwen3 4B · Q4_K_M',
  })
  assert.deepEqual(large, {
    name: 'Qwen3-8B-Q4_K_M.gguf',
    url: 'https://huggingface.co/Qwen/Qwen3-8B-GGUF/resolve/7c41481f57cb95916b40956ab2f0b139b296d974/Qwen3-8B-Q4_K_M.gguf',
    bytes: 5027783488,
    sha: 'd98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785',
    label: 'Qwen3 8B · Q4_K_M',
  })
  for (const [weights, platform, hint, source] of [
    [small, 'darwin-arm64', /2\.6 GB.*4 GB/, 'Qwen3-4B-GGUF'],
    [large, 'linux-x64', /5\.1 GB.*6 GB/, 'Qwen3-8B-GGUF'],
  ]) {
    const { options } = modelOnly(t)
    const reports = []
    let requested
    await assert.rejects(
      setup({
        ...options,
        platform,
        weights,
        freeSpace: () => 1e10,
        report: (line) => reports.push(line),
        request: async (url) => {
          requested = url.href
          return new globalThis.Response(null, { status: 404 })
        },
      }),
      SetupError,
    )
    assert.equal(requested, weights.url)
    assert.match(reports.join('\n'), hint)
    assert.ok(reports.some((line) => line.includes(source)))
  }
})

test('重启只读本机缓存进度，按平台合并引擎与模型，不重复计算', (t) => {
  const home = temp(t)
  assert.equal(pendingBytes(home), 0)
  assert.equal(pendingBytes('.'), 0)
  assert.deepEqual(readdirSync(home), [])
  const host = platforms.find(([id]) => id === process.platform + '-' + process.arch)
  if (!host) return
  const [, build, name, bytes] = host
  const root = join(home, '.marketverse', 'dottie')
  const archive = join(root, 'llama-' + build + '-bin-' + name + '.part')
  const model = join(root, selectedModel.name)
  mkdirSync(root, { recursive: true })
  writeFileSync(join(root, 'unrelated.part'), 'ignored')
  const other = modelFor('darwin', selectedModel.bytes < 3e9 ? 16 * 1024 ** 3 : 7 * 1024 ** 3)
  writeFileSync(join(root, other.name + '.part'), 'ignored')
  assert.equal(pendingBytes(home), 0)
  writeFileSync(archive, 'five!')
  assert.equal(pendingBytes(home), 5)
  writeFileSync(model + '.part', 'seven!!')
  assert.equal(pendingBytes(home), 12)
  truncateSync(archive, bytes + 1)
  assert.equal(pendingBytes(home), 0)
  unlinkSync(archive)
  assert.equal(pendingBytes(home), 7)
  mkdirSync(join(root, build))
  assert.equal(pendingBytes(home), 0)
  writeFileSync(join(root, build, engineEntry), 'offline stub', { mode: 0o700 })
  assert.equal(pendingBytes(home), bytes + 7)
  assert.equal(readFileSync(model + '.part', 'utf8'), 'seven!!')
  unlinkSync(model + '.part')
  assert.equal(pendingBytes(home), bytes)
  writeFileSync(model, 'offline stub')
  assert.equal(pendingBytes(home), 0)
})

test('重启读取进度遇到目录链接或多重硬链接时不返回文件长度', (t) => {
  const home = temp(t)
  const outside = temp(t)
  const root = join(home, '.marketverse', 'dottie')
  const name = selectedModel.name + '.part'
  writeFileSync(join(outside, name), 'hidden')
  mkdirSync(join(home, '.marketverse'))
  symlinkSync(outside, root, 'junction')
  try {
    assert.equal(pendingBytes(home), 0)
  } finally {
    unlinkSync(root)
  }
  mkdirSync(root)
  linkSync(join(outside, name), join(root, name))
  assert.equal(pendingBytes(home), 0)
})

test('四个平台使用固定 HTTPS 来源、不同归档和正确总量，接口拒绝透传中止原因', async (t) => {
  const home = temp(t)
  for (const [platform, build, name, bytes] of platforms) {
    let source, progress, init
    await assert.rejects(
      setup({
        home,
        platform,
        report: silent,
        confirm: () => true,
        freeSpace: () => 1e10,
        onProgress: (e) => {
          progress = e
        },
        request: async (url, options) => {
          source = url.href
          init = options
          return new globalThis.Response(null, { status: 404 })
        },
      }),
      SetupError,
    )
    assert.equal(
      source,
      'https://github.com/ggml-org/llama.cpp/releases/download/' +
        build +
        '/llama-' +
        build +
        '-bin-' +
        name,
    )
    assert.equal(init.credentials, 'omit')
    assert.equal(init.redirect, 'manual')
    assert.deepEqual(init.headers, { 'Accept-Encoding': 'identity' })
    const total = selectedModel.bytes + bytes
    assert.deepEqual(progress, { stage: 'engine', downloaded: 0, total })
    if (platform === process.platform + '-' + process.arch)
      assert.deepEqual(installerInfo(), { supported: true, total })
  }
  await assert.rejects(
    installDottie({
      signal: globalThis.AbortSignal.abort(Error('private')),
      onProgress: assert.fail,
    }),
    (err) =>
      err instanceof SetupError && err.name === 'AbortError' && !err.message.includes('private'),
  )
})

test('容量不足时不访问网络，续传按尚缺字节计算磁盘空间和整体进度', async (t) => {
  const { root, part, options } = modelOnly(t)
  let calls = 0
  const request = async () => {
    calls++
    return resumed(7)
  }
  const freeSpace = () => 64000000 + weights.length - 7
  await assert.rejects(setup({ ...options, request, freeSpace }), /空间不足/)
  assert.equal(calls, 0)
  assert.deepEqual(readdirSync(root), ['b13410'])
  writeFileSync(part, weights.subarray(0, 7))
  const events = []
  await setup({ ...options, request, freeSpace, onProgress: (e) => events.push(e) })
  assert.equal(calls, 1)
  const start = events.find((e) => e.stage === 'model')
  assert.equal(start.total - start.downloaded, weights.length - 7)
  assert.equal(events.at(-1).stage, 'done')
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test(
  '取消流式下载会关闭响应，释放锁并保留已写入的字节用于下次续传',
  { timeout: 5000 },
  async (t) => {
    const { root, part, options } = modelOnly(t)
    const controller = new globalThis.AbortController()
    let cancelled = false
    const request = async () =>
      new globalThis.Response(
        new globalThis.ReadableStream({
          start(stream) {
            stream.enqueue(weights.subarray(0, 7))
          },
          cancel() {
            cancelled = true
          },
        }),
      )
    await assert.rejects(
      setup({
        ...options,
        request,
        signal: controller.signal,
        onProgress({ stage, total, downloaded }) {
          if (stage === 'model' && total - downloaded === weights.length - 7) controller.abort()
        },
      }),
      (err) => err instanceof SetupError && err.name === 'AbortError',
    )
    assert.equal(cancelled, true)
    assert.deepEqual(readFileSync(part), weights.subarray(0, 7))
    assert.equal(existsSync(join(root, model.name)), false)
    const ranges = []
    await setup({
      ...options,
      request: async (_, init) => {
        ranges.push(init.headers.Range)
        return resumed(7)
      },
    })
    assert.deepEqual(ranges, ['bytes=7-'])
    assert.deepEqual(readFileSync(join(root, model.name)), weights)
  },
)

test('校验前取消不发布文件，下次直接校验完整缓存', async (t) => {
  const { root, part, options } = modelOnly(t)
  const controller = new globalThis.AbortController()
  await assert.rejects(
    setup({
      ...options,
      signal: controller.signal,
      request: async () => new globalThis.Response(weights),
      onProgress({ stage }) {
        if (stage === 'verifying') controller.abort()
      },
    }),
    { name: 'AbortError' },
  )
  assert.equal(existsSync(join(root, model.name)), false)
  assert.deepEqual(readFileSync(part), weights)
  await setup({ ...options, request: assert.fail })
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test('网络中断自动续传，取消退避时不再发起网络请求', { timeout: 5000 }, async (t) => {
  const { options, root } = modelOnly(t)
  const ranges = []
  await setup({
    ...options,
    retries: 1,
    request: async (_, init) => {
      ranges.push(init.headers.Range)
      if (ranges.length === 1) return new globalThis.Response(weights.subarray(0, 7))
      return resumed(7)
    },
  })
  assert.deepEqual(ranges, [undefined, 'bytes=7-'])
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
  const controller = new globalThis.AbortController()
  let count = 0
  const second = modelOnly(t)
  await assert.rejects(
    setup({
      ...second.options,
      retries: 2,
      signal: controller.signal,
      request: async () => {
        count++
        return new globalThis.Response(null, { status: 503 })
      },
      report: (text) => {
        if (text.includes('重试')) controller.abort()
      },
    }),
    { name: 'AbortError' },
  )
  assert.equal(count, 1)
})

test('底层网络故障和文件系统错误不泄露本机路径或签名参数', async (t) => {
  const { options } = modelOnly(t)
  const fault = () => {
    throw Error(options.home + '?signature=private')
  }
  for (const patch of [{ request: fault }, { freeSpace: fault }]) {
    await assert.rejects(
      setup({ ...options, ...patch }),
      (err) =>
        err instanceof SetupError &&
        !err.message.includes('private') &&
        !err.message.includes(options.home),
    )
  }
})

test('错误摘要不用于安装，隔离异常缓存后允许重新下载', async (t) => {
  const { options, root } = modelOnly(t)
  const bad = Buffer.alloc(weights.length)
  let calls = 0
  await assert.rejects(
    setup({
      ...options,
      retries: 2,
      request: async () => {
        calls++
        return new globalThis.Response(bad)
      },
    }),
    /SHA-256/,
  )
  assert.equal(calls, 1)
  assert.equal(existsSync(join(root, model.name)), false)
  const quarantine = readdirSync(root).find((s) => s.startsWith('.rejected-'))
  assert.deepEqual(readFileSync(join(root, quarantine, model.name + '.part')), bad)
  await setup({ ...options, request: async () => new globalThis.Response(weights) })
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test('崩溃后回收空锁，但不清除未知内容', async (t) => {
  const { options, root } = modelOnly(t)
  const lock = join(root, '.install.lock')
  const unknown = join(lock, 'unknown')
  mkdirSync(lock)
  writeFileSync(unknown, 'keep')
  await assert.rejects(setup({ ...options, request: assert.fail }), /另一个窗口或进程/)
  assert.equal(readFileSync(unknown, 'utf8'), 'keep')
  unlinkSync(unknown)
  await setup({ ...options, request: async () => new globalThis.Response(weights) })
  assert.equal(existsSync(lock), false)
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test('进程间互斥，崩溃遗留的安装锁可回收', async (t) => {
  const { options, root } = modelOnly(t)
  const moduleUrl = new globalThis.URL('./dottie.mjs', import.meta.url).href
  const child = () =>
    spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
    import { setup } from ${JSON.stringify(moduleUrl)}
    try {
      await setup({
        home:process.env.HOME,platform:'linux-x64',report:()=>{},confirm:()=>true,
        freeSpace:()=>1e10,request:()=>{process.exit(42)}
      })
    } catch (err) {
      if (err.message.includes('进程')) process.exit(43)
      throw err
    }`,
      ],
      {
        windowsHide: true,
        timeout: 5000,
        encoding: 'utf8',
        env: { ...process.env, HOME: options.home, USERPROFILE: options.home },
      },
    )
  const crashed = child()
  assert.equal(crashed.status, 42, crashed.stderr)
  assert.equal(existsSync(join(root, '.install.lock')), true)
  let other
  await setup({
    ...options,
    request: async () => {
      other = child()
      return new globalThis.Response(weights)
    },
  })
  assert.equal(other.status, 43, other.stderr)
  assert.equal(existsSync(join(root, '.install.lock')), false)
  assert.deepEqual(readFileSync(join(root, model.name)), weights)
})

test('短时文件占用可以恢复，校验失败、文件缺失和取消均停止重试', async () => {
  let tries = 0
  const busy = Object.assign(Error('locked'), { code: 'EPERM' })
  const done = await settleFiles(
    () => {
      if (++tries === 1) throw busy
      return 'ok'
    },
    undefined,
    true,
  )
  assert.equal(done, 'ok')
  assert.equal(tries, 2)
  for (const error of [
    new SetupError('invalid'),
    Object.assign(Error('missing'), { code: 'ENOENT' }),
  ]) {
    tries = 0
    await assert.rejects(
      settleFiles(
        () => {
          tries++
          throw error
        },
        undefined,
        true,
      ),
      error,
    )
    assert.equal(tries, 1)
  }
  const controller = new globalThis.AbortController()
  await assert.rejects(
    settleFiles(
      () => {
        controller.abort()
        throw busy
      },
      controller.signal,
      true,
    ),
    { name: 'AbortError' },
  )
  await assert.rejects(
    settleFiles(
      () => {
        throw busy
      },
      undefined,
      false,
    ),
    busy,
  )
})
