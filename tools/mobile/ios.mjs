import { Buffer } from 'node:buffer'
import { log } from 'node:console'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { argv } from 'node:process'
import { archive, verifyArchive } from '../unix/archives.mjs'
import { icon } from '../unix/icon.mjs'
import { assertFile, code, identity, phoneBundle, preview, root, sha256, version } from './web.mjs'

export const projectName = 'MarketVerse-' + version + '-preview.' + preview + '-iOS-Xcode'
export const projectZip = join(root, 'dist/mobile', projectName + '.zip')
const settings = `PRODUCT_NAME = MarketVerse
PRODUCT_BUNDLE_IDENTIFIER = ${identity}
MARKETING_VERSION = ${version}
CURRENT_PROJECT_VERSION = ${code}
INFOPLIST_FILE = Info.plist
GENERATE_INFOPLIST_FILE = NO
CODE_SIGN_STYLE = Automatic
SDKROOT = iphoneos
IPHONEOS_DEPLOYMENT_TARGET = 17.5
TARGETED_DEVICE_FAMILY = 1,2
SUPPORTED_PLATFORMS = iphoneos iphonesimulator
SUPPORTS_MACCATALYST = NO
ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon
SWIFT_VERSION = 5.0
CLANG_ENABLE_MODULES = YES
ENABLE_USER_SCRIPT_SANDBOXING = YES
LD_RUNPATH_SEARCH_PATHS = $(inherited) @executable_path/Frameworks
`
const instructions = `# MarketVerse · iPhone 和 iPad 个人预览

这个压缩包内有已构建的本地网页、字体、应用图标、原生代码和 Xcode 工程。适用于 iOS 或 iPadOS 17.5 及以上。无需安装 Node，也无需在电脑上启动行情服务。

1. 在 Mac 上解压，使用能够支持目标设备系统版本的 Xcode 打开 MarketVerse.xcodeproj。
2. 试用时，选择 iPhone 或 iPad 模拟器并按 ⌘R。
3. 安装到自己的设备时，在 Xcode 登录 Apple 账户。在 MarketVerse 的 Signing & Capabilities 中选择自己的 Personal Team，为这个工程设置自己唯一的 Bundle Identifier。连接并信任设备，按系统提示开启开发者模式，选择这台设备后按 ⌘R。
4. 在手机桌面点 MarketVerse。初次启动默认离线，点顶部「三步上手」与 Dottie 一起查股票。真实行情需要主动打开，股票按次查询，手机不使用桌面端的个人密钥和模型。
5. 升级前在「我的帝国」导出城市备份，沿用相同账户和 Bundle Identifier。卸载可能清除持仓和设置。

Apple 免费个人签名有期限，需定期在 Xcode 重新安装。此工程没有签名，无法直接作为 iPhone 安装文件打开。Apple 说明见 https://developer.apple.com/help/account/basics/about-your-developer-account/ 。第三方授权和标识来源在 City/web/notices.txt。
`

export async function project() {
  const tmp = realpathSync(tmpdir())
  const dir = mkdtempSync(join(tmp, 'mv-ios-'))
  try {
    const city = join(dir, 'City')
    const { files } = await phoneBundle(city, true)
    const plan = new Map()
    function add(name, data) {
      const entry = projectName + '/' + name
      if (plan.has(entry) || name.includes('..')) throw Error('重复的 Xcode 资源')
      plan.set(entry, { data: Buffer.isBuffer(data) ? data : Buffer.from(data), mode: 0o644 })
    }
    const codeFiles = [
      'CityApp.swift',
      'Endpoints.swift',
      'Resources.swift',
      'Info.plist',
      'project.pbxproj',
    ]
    for (const name of codeFiles) {
      add(
        name.endsWith('pbxproj') ? 'MarketVerse.xcodeproj/' + name : name,
        readFileSync(assertFile(root, 'tools/mobile/ios/' + name)),
      )
    }
    for (const name of ['assets.txt', 'routes.txt', ...files.map((f) => 'web/' + f)]) {
      add('City/' + name, readFileSync(assertFile(city, name)))
    }
    const info = { author: 'xcode', version: 1 }
    add('Release.xcconfig', settings)
    add('README.md', instructions)
    add('Assets.xcassets/Contents.json', JSON.stringify({ info }))
    add(
      'Assets.xcassets/CityNight.colorset/Contents.json',
      JSON.stringify({
        info,
        colors: [
          {
            idiom: 'universal',
            color: {
              'color-space': 'srgb',
              components: { red: '0.031', green: '0.063', blue: '0.118', alpha: '1.000' },
            },
          },
        ],
      }),
    )
    const images = [1, 2, 3].map((scale) => {
      const filename = 'LaunchMark-' + scale + '.png'
      add('Assets.xcassets/LaunchMark.imageset/' + filename, icon(64 * scale, true))
      return { idiom: 'universal', scale: scale + 'x', filename }
    })
    add('Assets.xcassets/LaunchMark.imageset/Contents.json', JSON.stringify({ info, images }))
    add(
      'Assets.xcassets/AppIcon.appiconset/Contents.json',
      JSON.stringify({
        info,
        images: [
          { filename: 'MarketVerse.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
        ],
      }),
    )
    add('Assets.xcassets/AppIcon.appiconset/MarketVerse.png', icon(1024, true))
    const zip = archive(plan, true)
    verifyArchive(zip, plan, true)
    const out = join(root, 'dist/mobile')
    mkdirSync(out, { recursive: true })
    if (realpathSync(out) !== out || (existsSync(projectZip) && !lstatSync(projectZip).isFile()))
      throw Error('工程输出路径异常')
    writeFileSync(projectZip, zip)
    verifyArchive(readFileSync(projectZip), plan, true)
    log(
      JSON.stringify({
        ios: projectName + '.zip',
        kind: 'Xcode project',
        files: plan.size,
        bytes: zip.length,
        sha256: sha256(zip),
      }),
    )
  } finally {
    if (dir.startsWith(join(tmp, 'mv-ios-')) && realpathSync(dir) === dir)
      rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}
if (argv[1] && realpathSync(argv[1]) === fileURLToPath(import.meta.url)) await project()
