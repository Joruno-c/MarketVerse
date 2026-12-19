const shell = `#!/bin/sh
set -eu
PATH=/usr/bin:/bin:/usr/sbin:/sbin
export PATH
unset CDPATH NODE_OPTIONS NODE_PATH NODE_COMPILE_CACHE
case "$0" in
  /*) script=$0 ;;
  *) script=$PWD/$0 ;;
esac
here=$(cd -P "$(dirname "$script")" && pwd -P)
`

// Some Linux file managers start executables without a terminal. Open one
// explicitly, passing the absolute path as a single argument (no shell eval).
function terminal(configure = false) {
  const skip = configure ? '*" --status "*|*" --check "*' : '*" --no-open "*|*" --yes "*'
  const hint = configure
    ? '请在终端中运行此配置工具。'
    : '请在终端中运行此脚本，以便按 Ctrl+C 停止服务。'
  return `case " $* " in
  ${skip}) ;;
  *)
    if [ ! -t 0 ] && [ -n "\${DISPLAY-}\${WAYLAND_DISPLAY-}" ] && [ -z "\${MARKETVERSE_TERMINAL-}" ]; then
      export MARKETVERSE_TERMINAL=1
      for term in xdg-terminal-exec gnome-terminal x-terminal-emulator konsole xterm; do
        if command -v "$term" >/dev/null 2>&1; then
          case "$term" in
            xdg-terminal-exec) exec "$term" "$script" "$@" ;;
            gnome-terminal) exec "$term" -- "$script" "$@" ;;
            *) exec "$term" -e "$script" "$@" ;;
          esac
        fi
      done
      echo "${hint}" >&2
      exit 1
    fi ;;
esac
`
}

function configure(base, mac, tool) {
  // Only fixed modes are forwarded. With no flag Feeds.mjs would run
  // online checks. Dottie's default prompts before it downloads anything.
  const model = tool === 'Dottie'
  const folder = model ? 'tools' : 'dist'
  const file = model ? 'tools/dottie.mjs' : 'dist/Feeds.mjs'
  const status = model ? '--check' : '--status'
  const fast = mac && model
  const fastMode = fast ? '  1:--fast) mode=--fast ;;\n' : ''
  const hint = fast ? '安装轻量模型时请单独加 --fast。' : ''
  const flags = `case "$#:\${1-}" in
  0:) mode=${model ? '' : '--setup'} ;;
  1:${status}) mode=${status} ;;
${fastMode}  *) echo "请直接运行配置工具，或只加 ${status} 查看本机状态。${hint}请勿在命令行传入密钥。" >&2
     exit 2 ;;
esac
`
  return (
    shell +
    flags +
    (mac ? '' : terminal(true)) +
    `base="${base}"
if ! cd -P "$base" || [ "$(pwd -P)" != "$base" ] ||
   [ -L runtime ] || [ -L runtime/node ] || [ ! -f runtime/node ] || [ ! -x runtime/node ] ||
   [ -L ${folder} ] || [ -L ${file} ] || [ ! -f ${file} ]; then
  echo "请完整解压 MarketVerse，并检查随包提供的运行时和配置工具。" >&2
  exit 1
fi
exec ./runtime/node ./${file} \${mode:+"$mode"}
`
  )
}

function plist(version) {
  const numeric = version.split('-')[0]
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleDisplayName</key><string>MarketVerse</string>
  <key>CFBundleName</key><string>MarketVerse</string>
  <key>CFBundleExecutable</key><string>MarketVerse</string>
  <key>CFBundleIconFile</key><string>MarketVerse.icns</string>
  <key>CFBundleIdentifier</key><string>org.marketverse.local</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>${numeric}</string>
  <key>CFBundleVersion</key><string>${numeric}</string>
  <key>MarketVerseVersion</key><string>${version}</string>
  <key>LSMinimumSystemVersion</key><string>13.5</string>
</dict></plist>
`
}

export function launchers(mac, version) {
  const files = {}
  const extension = mac ? '.command' : '.sh'
  const base = mac ? '$here/MarketVerse.app/Contents/Resources' : '$here'
  const start = 'exec "$here/runtime/node" "$here/tools/launcher.mjs" "$@"\n'
  if (mac) {
    files['MarketVerse.app/Contents/Info.plist'] = plist(version)
    files['MarketVerse.app/Contents/MacOS/MarketVerse'] =
      shell +
      `case " $* " in
  *" --no-open "*|*" --light "*) exec "$here/../Resources/MarketVerse.command" "$@" ;;
esac
exec /usr/bin/open -a Terminal "$here/../Resources/MarketVerse.command"
`
    files['MarketVerse.app/Contents/Resources/MarketVerse.command'] = shell + start
  }
  const init = shell + (mac ? '' : terminal())
  files['MarketVerse' + extension] =
    init + (mac ? 'exec "' + base + '/MarketVerse.command" "$@"\n' : start)
  files['Light' + extension] = shell + 'exec "$here/MarketVerse' + extension + '" --light "$@"\n'
  for (const tool of ['Feeds', 'Dottie']) files[tool + extension] = configure(base, mac, tool)
  for (const action of ['Install', 'Uninstall']) {
    files[action + extension] =
      init +
      'exec "' +
      base +
      '/runtime/node" "' +
      base +
      '/tools/unix/install.mjs" ' +
      action.toLowerCase() +
      ' "$@"\n'
  }
  return files
}
