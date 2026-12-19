import {
  installDottie,
  installerInfo,
  pendingBytes,
  SetupError,
  type InstallProgress,
} from '../../../tools/dottie.mjs'

type State = {
  supported: boolean
  stage: InstallProgress['stage'] | 'idle' | 'error' | 'cancelled'
  downloaded: number
  total: number
  message?: string
}

// One transaction per gateway, independent of the tab that opened the dialog.
// Only the installer selects its platform, paths, download hosts and digests.
export function installationSession(install = installDottie) {
  let state: State = { ...installerInfo(), stage: 'idle', downloaded: 0 }
  // Do not touch the user's model directory on startup or during offline tests.
  const status = () =>
    state.stage === 'idle' && state.supported && process.env.MARKETVERSE_TEST !== '1'
      ? { ...state, downloaded: pendingBytes() }
      : state
  let task: AbortController | undefined
  const cancel = () => task?.abort()
  function start() {
    if (task || !state.supported) return
    const active = new AbortController()
    task = active
    state = { ...installerInfo(), stage: 'checking', downloaded: 0 }
    const run = async () => {
      try {
        await install({
          signal: active.signal,
          onProgress(progress) {
            if (task === active && !active.signal.aborted && progress.stage !== 'done') {
              state = {
                supported: true,
                stage: progress.stage,
                downloaded: progress.downloaded,
                total: progress.total,
              }
            }
          },
        })
        state = { supported: true, stage: 'done', downloaded: state.total, total: state.total }
      } catch (error) {
        state = active.signal.aborted
          ? { ...state, stage: 'cancelled' }
          : {
              ...state,
              stage: 'error',
              message:
                error instanceof SetupError
                  ? error.message
                  : '安装未完成，请检查网络和磁盘空间后重试。',
            }
      } finally {
        task = undefined
      }
    }
    void run()
  }
  return { start, cancel, active: () => !!task, status }
}
