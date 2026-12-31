import { useCallback, useEffect, useRef, useState } from 'react'
import { startupCheckRunning } from './modelStartup'
import { Download, HardDriveDownload, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { compactModel, fastModel, localModel } from '@marketverse/shared'

const models = {
  [fastModel]: { variant: '0.6B', download: '660 MB', disk: '2 GB' },
  [compactModel]: { variant: '4B', download: '2.6 GB', disk: '4 GB' },
  [localModel]: { variant: '8B', download: '5.1 GB', disk: '6 GB' },
}
type ModelName = keyof typeof models
function knownModel(value: unknown): value is ModelName {
  return typeof value === 'string' && Object.hasOwn(models, value)
}
export type ModelStatus = {
  name: ModelName
  earlyCheck?: boolean
  prepared?: boolean
  state: 'pending' | 'installed' | 'completed'
}

const stages = {
  idle: '尚未安装本机模型',
  checking: '正在检查本机文件',
  engine: '正在下载 llama.cpp 引擎',
  extracting: '正在解压本机引擎',
  model: '正在下载 Qwen3 模型',
  verifying: '正在校验模型文件',
  done: '正在确认安装结果',
  cancelled: '已取消安装',
  error: '安装未完成',
}
type Install = {
  supported: boolean
  total: number
  downloaded: number
  stage: keyof typeof stages
  message?: string
}
type Task = 'status' | 'progress' | 'start' | 'cancel'

function active(info: Install) {
  return (
    info.supported &&
    ['checking', 'engine', 'extracting', 'model', 'verifying'].includes(info.stage)
  )
}

function size(bytes: number) {
  return bytes >= 1e9 ? (bytes / 1e9).toFixed(2) + ' GB' : (bytes / 1e6).toFixed(1) + ' MB'
}

async function request(task: Task, signal: AbortSignal) {
  const action = task === 'start' || task === 'cancel'
  const timeout = AbortSignal.timeout(8000)
  const response = await fetch('/api/dottie/' + (task === 'status' ? 'status' : 'install'), {
    // Send an explicit click even if the user closes the panel immediately.
    signal: action ? timeout : AbortSignal.any([signal, timeout]),
    keepalive: action,
    mode: 'same-origin',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    redirect: 'error',
    method: action ? 'POST' : 'GET',
    headers: { 'X-MarketVerse': '1', ...(action && { 'Content-Type': 'application/json' }) },
    body: action ? JSON.stringify({ action: task }) : undefined,
  })
  if (!response.ok) throw Error()
  return response.json()
}

async function status(
  signal: AbortSignal,
): Promise<{ model: ModelName; installed: boolean; earlyCheck: boolean; prepared: boolean }> {
  const opening = startupCheckRunning()
  const { model, installed, earlyCheck, prepared } = await request('status', signal)
  if (!knownModel(model) || typeof installed !== 'boolean') throw Error()
  return {
    model,
    installed,
    prepared: model === fastModel && installed && earlyCheck === true && prepared === true,
    earlyCheck:
      model === fastModel && installed && (earlyCheck === true || opening || startupCheckRunning()),
  }
}

async function progress(task: Exclude<Task, 'status'>, signal: AbortSignal): Promise<Install> {
  const info = await request(task, signal)
  if (
    typeof info.supported !== 'boolean' ||
    typeof info.stage !== 'string' ||
    !Object.hasOwn(stages, info.stage) ||
    !Number.isSafeInteger(info.total) ||
    !Number.isSafeInteger(info.downloaded) ||
    (info.supported && info.total <= 0) ||
    info.downloaded < 0 ||
    info.downloaded > info.total ||
    (info.stage === 'done' && (!info.supported || info.downloaded !== info.total)) ||
    (info.message !== undefined && typeof info.message !== 'string')
  )
    throw Error()
  return info
}

export function DottieInstall({
  name,
  onStatus,
}: {
  name?: ModelName
  onStatus: (value: ModelStatus) => void
}) {
  const [info, setInfo] = useState<Install>()
  const [pending, setPending] = useState<Task | undefined>('status')
  const [failure, setFailure] = useState('')
  const current = useRef<AbortController | undefined>(undefined)
  const timer = useRef<number | undefined>(undefined)
  const target = useRef<{ model: ModelName; total?: number } | undefined>(undefined)

  // The local service owns the job. Closing the dialog only stops observation.
  // A user action supersedes the in-flight poll, never the other way around.
  const run = useCallback(
    async function check(task: Task): Promise<void> {
      window.clearTimeout(timer.current)
      current.current?.abort()
      const controller = new AbortController()
      current.current = controller
      const { signal } = controller
      if (task !== 'progress') setPending(task)
      setFailure('')
      let issue = '无法连接本机服务，请确认 MarketVerse 正在运行。'
      try {
        if (task === 'status') {
          const { model, installed, earlyCheck, prepared } = await status(signal)
          if (signal.aborted) return
          target.current = { model }
          onStatus({
            name: model,
            earlyCheck,
            prepared,
            state: installed ? 'installed' : 'pending',
          })
          if (installed) return
        }
        issue =
          task === 'start' || task === 'cancel'
            ? '未能确认操作结果，请重新检查安装进度。'
            : '无法读取安装进度，请重新检查或使用手动安装。'
        const next = await progress(task === 'status' ? 'progress' : task, signal)
        if (signal.aborted) return
        // A restarted gateway may select a different Mac model. Never splice
        // its progress or completion into the previous model's installation.
        const expected = target.current
        if (!expected || (expected.total !== undefined && expected.total !== next.total))
          throw Error()
        expected.total = next.total
        setInfo(next)
        if (next.stage === 'done') {
          issue = '文件已下载，但尚未确认模型可用。请重新检查。'
          const { model, installed, earlyCheck, prepared } = await status(signal)
          if (signal.aborted) return
          if (model !== expected.model) throw Error()
          onStatus({
            name: model,
            earlyCheck,
            prepared,
            state: installed ? 'completed' : 'pending',
          })
          if (installed) return
          // The files may have been moved after the service finished installing.
          setInfo({ ...next, stage: 'error', downloaded: 0, message: issue })
        } else if (active(next)) {
          timer.current = window.setTimeout(() => void check('progress'), 1000)
        }
        // The service can accept cancellation before its writer has stopped.
        setPending((previous) => (active(next) && previous === 'cancel' ? previous : undefined))
      } catch {
        if (signal.aborted) return
        setFailure(issue)
        setPending(undefined)
      }
    },
    [onStatus],
  )
  useEffect(() => {
    void run('status')
    return () => {
      current.current?.abort()
      window.clearTimeout(timer.current)
    }
  }, [run])

  if (!info && pending) return <p role="status">正在检查本机模型文件…</p>
  const running = !!info && active(info)
  const resume = !!info && info.downloaded > 0
  const canStart = info?.supported && !running && !failure && info.stage !== 'done'
  const title = !info
    ? '暂时无法检查安装状态'
    : !info.supported
      ? '这台电脑暂不支持一键安装'
      : info.stage === 'idle' && resume
        ? '发现未完成的下载'
        : stages[info.stage]
  const warning =
    failure || (info?.stage === 'error' && (info.message || '请检查网络和可用空间后重试。'))
  const percent = info?.total ? Math.floor((info.downloaded * 100) / info.total) : 0
  return (
    <section className="da-install" aria-label="本机模型安装" data-testid="dottie-install">
      <div className="di-top">
        <HardDriveDownload size={23} aria-hidden />
        <strong role="status">{title}</strong>
      </div>
      <p>让 Dottie 在这台电脑上解读行情、K 线和你授权的组合。无需注册或购买 API 额度。</p>
      {name && (
        <div className="di-space">
          <div>
            <small>首次下载</small>
            <b>约 {models[name].download}</b>
          </div>
          <div>
            <small>建议预留空间</small>
            <b>至少 {models[name].disk}</b>
          </div>
        </div>
      )}
      <small className="di-source">
        <ShieldCheck size={16} aria-hidden />
        <span>
          从 Hugging Face 下载{' '}
          {name ? (
            <a
              className="underline"
              href={'https://huggingface.co/Qwen/Qwen3-' + models[name].variant + '-GGUF'}
              target="_blank"
              rel="noreferrer"
            >
              Qwen3 模型
            </a>
          ) : (
            'Qwen3 模型'
          )}
          ，从 GitHub 下载 llama.cpp 引擎。安装时校验文件。
        </span>
      </small>
      {info && info.total > 0 && (running || resume) && (
        <div className="di-progress">
          <div>
            <span>
              已下载 {size(info.downloaded)} / {size(info.total)}
            </span>
            <b>{percent}%</b>
          </div>
          <progress aria-label="下载进度" value={percent} max={100} />
        </div>
      )}
      {warning && (
        <small className="da-warning" role="alert">
          {warning}
        </small>
      )}
      <div className="di-actions">
        {canStart && (
          <button className="di-primary" disabled={!!pending} onClick={() => void run('start')}>
            <Download size={16} aria-hidden />
            {pending === 'start' ? '正在启动…' : resume ? '继续安装' : '一键安装'}
          </button>
        )}
        {running && (
          <button disabled={!!pending} onClick={() => void run('cancel')}>
            <X size={16} aria-hidden />
            {pending === 'cancel' ? '正在取消…' : '取消安装'}
          </button>
        )}
        {(!running || failure) && (
          <button disabled={!!pending} onClick={() => void run('status')}>
            <RefreshCw size={15} aria-hidden />
            {pending === 'status' ? '检查中…' : '重新检查'}
          </button>
        )}
      </div>
      {running ? (
        <small>请保持 MarketVerse 运行。关闭此面板后安装会继续，重新打开即可查看进度。</small>
      ) : (
        <>
          <small>
            {resume && canStart ? '继续安装时会尝试从已下载处续传。' : '只用操作向导无需安装。'}
          </small>
          <details>
            <summary>手动安装与文件位置</summary>
            <small>源码版在项目根目录运行</small>
            <code>pnpm setup:dottie</code>
            <small>桌面版在安装或解压后的 MarketVerse 目录运行对应工具</small>
            <code>Windows · 安装 Dottie.cmd</code>
            <code>macOS · Dottie.command</code>
            <code>Linux · ./Dottie.sh</code>
            <small>安装文件保存在 ~/.marketverse/dottie/。完成后点击「重新检查」。</small>
          </details>
        </>
      )}
    </section>
  )
}
