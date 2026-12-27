import { spawnSync } from 'node:child_process'
import { log } from 'node:console'
import { randomBytes } from 'node:crypto'
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  copyFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, isAbsolute, join, sep } from 'node:path'
import { argv, env, platform } from 'node:process'
import {
  apkName,
  assertFile,
  code,
  identity,
  phoneBundle,
  preview,
  root,
  sha256,
  version,
} from './web.mjs'

// Do not expose a local signing identity to Vite or Android build tools.
const permanent = env.MARKETVERSE_ANDROID_KEYSTORE
const secret = env.MARKETVERSE_ANDROID_STOREPASS
const harness = argv.includes('--device-check')
if (harness && (permanent || secret)) throw Error('设备测试只能使用一次性测试签名。')
delete env.MARKETVERSE_ANDROID_KEYSTORE
delete env.MARKETVERSE_ANDROID_STOREPASS
const home = env.ANDROID_HOME || env.ANDROID_SDK_ROOT
if (!home || !env.JAVA_HOME)
  throw Error('请设置 ANDROID_HOME 和 JAVA_HOME，使用 Android SDK 36 与 JDK 21。')
const sdk = realpathSync(home)
const tools = realpathSync(env.MARKETVERSE_ANDROID_TOOLS || join(sdk, 'build-tools', '36.0.0'))
const suffix = platform === 'win32' ? '.exe' : ''
const java = (name) => assertFile(env.JAVA_HOME, 'bin/' + name + suffix)
const tool = (name) => assertFile(tools, name + suffix)
const api = assertFile(sdk, 'platforms/android-36/android.jar')
const app = join(root, 'tools/mobile/android')
const scratch = realpathSync(tmpdir())
const cwd = mkdtempSync(join(scratch, 'mv-apk-'))
const out = join(root, 'dist/mobile')
const sources = ['Endpoints', 'Feeds', 'LocalClient', 'CityActivity'].map((s) =>
  assertFile(app, s + '.java'),
)
function run(path, args, pass) {
  const clean = { ...env }
  delete clean.MARKETVERSE_ANDROID_STOREPASS
  delete clean.MARKETVERSE_ANDROID_KEYSTORE
  if (pass) clean.MV_SIGN_PASS = pass
  const r = spawnSync(path, args, {
    cwd,
    env: clean,
    shell: false,
    windowsHide: true,
    encoding: 'utf8',
    maxBuffer: 2 * 1024 * 1024,
  })
  if (r.error || r.status !== 0) {
    const diagnostic = pass ? '' : String(r.stderr || r.stdout || r.error).slice(-1800)
    throw Error(
      'Android 构建失败 ' + path.split(sep).pop() + ' ' + (args[0] || '') + ' ' + diagnostic,
    )
  }
  return r.stdout
}
const aapt = tool('aapt2')
const signer = assertFile(tools, 'lib/apksigner.jar')

try {
  for (const subdir of ['classes', 'dex', 'checks']) mkdirSync(join(cwd, subdir))
  const assets = join(cwd, 'assets')
  const { routes, files } = await phoneBundle(assets)
  const runJava = (args, pass) => run(java('java'), args, pass)
  run(java('javac'), [
    '-encoding',
    'UTF-8',
    '--release',
    '11',
    '-d',
    'checks',
    sources[0],
    assertFile(root, 'tools/mobile/EndpointChecks.java'),
  ])
  log(runJava(['-cp', 'checks', identity + '.EndpointChecks', 'assets/routes.txt']).trim())
  // Use only these reviewed resources. Build directories may contain other files.
  for (const path of ['AndroidManifest.xml', 'res/drawable/marketverse.xml', 'res/xml/privacy.xml'])
    cpSync(assertFile(app, path), join(cwd, path))
  run(aapt, ['compile', '--dir', 'res', '-o', 'resources.zip'])
  run(aapt, [
    'link',
    '-I',
    api,
    '--manifest',
    'AndroidManifest.xml',
    '--min-sdk-version',
    '28',
    '--target-sdk-version',
    '36',
    '--version-code',
    String(code),
    '--version-name',
    version + '-preview.' + preview,
    '-o',
    'base.apk',
    'resources.zip',
  ])
  const boot = [assertFile(tools, 'core-lambda-stubs.jar'), api].join(delimiter)
  run(java('javac'), [
    '-encoding',
    'UTF-8',
    '-source',
    '8',
    '-target',
    '8',
    '-Xlint:-options',
    '-bootclasspath',
    boot,
    '-d',
    'classes',
    ...sources,
  ])
  const classes = readdirSync(join(cwd, 'classes'), { recursive: true })
    .filter((s) => s.endsWith('.class'))
    .map((s) => join('classes', s))
    .sort()
  runJava([
    '-cp',
    assertFile(tools, 'lib/d8.jar'),
    'com.android.tools.r8.D8',
    '--lib',
    api,
    '--min-api',
    '28',
    '--output',
    'dex',
    ...classes,
  ])
  // Some Windows aapt2 versions put backslashes in nested asset paths.
  // JDK jar normalizes them on all hosts. Include only checked files, not .vite.
  run(java('jar'), [
    'uf',
    'base.apk',
    '-C',
    'dex',
    'classes.dex',
    'assets/assets.txt',
    'assets/routes.txt',
    ...files.map((f) => 'assets/web/' + f),
  ])
  run(tool('zipalign'), ['-f', '4', 'base.apk', 'aligned.apk'])
  if (!!permanent !== !!secret) throw Error('为可升级的预览包同时指定外部签名文件和口令。')
  if (
    permanent &&
    (!isAbsolute(permanent) ||
      !lstatSync(permanent).isFile() ||
      realpathSync(permanent).startsWith(root + sep))
  )
    throw Error('请使用仓库之外的普通签名文件。')
  const store = permanent ? realpathSync(permanent) : join(cwd, 'local.p12')
  const pass = secret || randomBytes(36).toString('hex')
  const alias = 'marketverse-preview'
  if (!permanent)
    run(
      java('keytool'),
      [
        '-genkeypair',
        '-storetype',
        'PKCS12',
        '-keystore',
        store,
        '-alias',
        alias,
        '-keyalg',
        'RSA',
        '-keysize',
        '3072',
        '-validity',
        '10000',
        '-dname',
        'CN=MarketVerse Local Preview',
        '-storepass:env',
        'MV_SIGN_PASS',
        '-keypass:env',
        'MV_SIGN_PASS',
        '-noprompt',
      ],
      pass,
    )
  const sign = (input, output) =>
    runJava(
      [
        '-jar',
        signer,
        'sign',
        '--ks',
        store,
        '--ks-key-alias',
        alias,
        '--ks-pass',
        'env:MV_SIGN_PASS',
        '--key-pass',
        'env:MV_SIGN_PASS',
        '--v4-signing-enabled',
        'false',
        '--out',
        output,
        input,
      ],
      pass,
    )
  sign('aligned.apk', 'signed.apk')
  const proof = runJava(['-jar', signer, 'verify', '--verbose', '--print-certs', 'signed.apk'])
  const fingerprint = proof.match(/certificate SHA-256 digest: ([a-f0-9]{64})/i)?.[1]
  if (!fingerprint || !proof.includes('Verified using v3 scheme (APK Signature Scheme v3): true'))
    throw Error('APK v3 签名未获确认')
  run(tool('zipalign'), ['-c', '4', 'signed.apk'])
  const info = run(aapt, ['dump', 'badging', 'signed.apk'])
  const rights = run(aapt, ['dump', 'permissions', 'signed.apk'])
  const required = rights.match(/android\.permission\.[A-Z_]+/g)
  if (
    !info.includes("package: name='" + identity + "' versionCode='" + code + "'") ||
    !info.includes("launchable-activity: name='" + identity + ".CityActivity'") ||
    !/^(?:minSdkVersion|sdkVersion)(?:=|:)'28'/m.test(info) ||
    !/targetSdkVersion(?:=|:)'36'/.test(info) ||
    required?.length !== 1 ||
    required[0] !== 'android.permission.INTERNET'
  )
    throw Error('安装信息或权限超出预期 ' + info.slice(0, 500) + ' ' + rights.slice(0, 300))
  const entries = run(java('jar'), ['tf', 'signed.apk']).split(/\r?\n/).filter(Boolean)
  const expected = readFileSync(join(assets, 'assets.txt'), 'utf8')
    .trim()
    .split('\n')
    .map((f) => 'assets/web/' + f)
  const bundled = [...expected, 'assets/routes.txt', 'assets/assets.txt']
  if (
    !entries.includes('classes.dex') ||
    !bundled.every((item) => entries.includes(item)) ||
    entries.some((f) => f.startsWith('assets/') && !bundled.includes(f))
  )
    throw Error(
      'APK 资源与清单不符 ' +
        JSON.stringify({
          dex: entries.includes('classes.dex'),
          missing: bundled.filter((item) => !entries.includes(item)).slice(0, 6),
          extra: entries.filter((f) => f.startsWith('assets/') && !bundled.includes(f)).slice(0, 6),
        }),
    )
  mkdirSync(out, { recursive: true })
  if (
    realpathSync(out) !== out ||
    (existsSync(join(out, apkName)) && !lstatSync(join(out, apkName)).isFile())
  )
    throw Error('手机输出路径无效')
  const apk = join(cwd, 'signed.apk')
  if (harness) {
    // An isolated instrumentation package. The release APK is unchanged.
    const output = join(out, 'instrumentation.apk')
    if (existsSync(output) && !lstatSync(output).isFile()) throw Error('测试包输出路径无效')
    cpSync(assertFile(root, 'tools/mobile/CheckManifest.xml'), join(cwd, 'CheckManifest.xml'))
    copyFileSync(assertFile(root, 'tools/mobile/device-check.js'), join(assets, 'device-check.js'))
    mkdirSync(join(cwd, 'checkdex'))
    run(aapt, [
      'link',
      '-I',
      api,
      '--manifest',
      'CheckManifest.xml',
      '--min-sdk-version',
      '28',
      '--target-sdk-version',
      '36',
      '--version-code',
      '1',
      '--version-name',
      '1',
      '-o',
      'test.apk',
    ])
    run(java('javac'), [
      '-encoding',
      'UTF-8',
      '-source',
      '8',
      '-target',
      '8',
      '-Xlint:-options',
      '-bootclasspath',
      boot,
      '-d',
      'checks',
      assertFile(root, 'tools/mobile/DeviceCheck.java'),
    ])
    runJava([
      '-cp',
      assertFile(tools, 'lib/d8.jar'),
      'com.android.tools.r8.D8',
      '--lib',
      api,
      '--min-api',
      '28',
      '--output',
      'checkdex',
      join('checks', ...identity.split('.'), 'checks', 'DeviceCheck.class'),
    ])
    run(java('jar'), ['uf', 'test.apk', '-C', 'checkdex', 'classes.dex', 'assets/device-check.js'])
    run(tool('zipalign'), ['-f', '4', 'test.apk', 'check-aligned.apk'])
    sign('check-aligned.apk', 'instrumentation.apk')
    if (
      !runJava(['-jar', signer, 'verify', '--print-certs', 'instrumentation.apk']).includes(
        fingerprint,
      )
    )
      throw Error('测试签名不一致')
    copyFileSync(join(cwd, 'instrumentation.apk'), output)
  }
  const bytes = readFileSync(apk)
  copyFileSync(apk, join(out, apkName))
  log(
    JSON.stringify({
      apk: apkName,
      package: identity,
      versionCode: code,
      bytes: bytes.length,
      sha256: sha256(bytes),
      signing: permanent ? 'local-upgradable' : 'temporary',
      certificateSHA256: fingerprint,
      signatureV3: true,
      aligned: true,
      routes: routes.length,
      permissions: required,
    }),
  )
} finally {
  if (cwd.startsWith(join(scratch, 'mv-apk-')) && realpathSync(cwd) === cwd)
    rmSync(cwd, { recursive: true, force: true, maxRetries: 3 })
}
