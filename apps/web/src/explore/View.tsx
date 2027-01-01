import { breadthLight } from '../breadth'
import { phoneBuild } from '../phone/runtime'
import { onDeviceSave } from '../phone/files'
import { useEarnings } from '../earnings/useEarnings'
import { QuotePeek, type Hover, type PeekSamples } from './QuotePeek'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  CircleHelp,
  Cloud,
  CloudFog,
  CloudRain,
  CloudSun,
  Download,
  Eye,
  EyeOff,
  Grid3X3,
  Maximize,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sun,
  X,
} from 'lucide-react'
import {
  City as World,
  looks,
  viewfinder,
  type Aspect,
  type CityProps,
  type Look,
  type PhotoRequest,
  type Weather,
} from '@marketverse/city-engine'
import { useLayers, useReading, mapMetrics, priceBasis } from '../insights/derive'
import { useMarkets } from '../growth/store'
import { personalViews } from '../insights/matching'
import type { Quote } from '@marketverse/shared'
import { usePrefs } from '../state'
import { Modal } from '../Controls'
import { useStudio } from './studio'
import './view.css'

const sky = {
  clear: ['晴', Sun],
  cloudy: ['多云', Cloud],
  rain: ['雨', CloudRain],
  snow: ['雪', Snowflake],
  fog: ['雾', CloudFog],
} as const
const film: Record<Look, string> = {
  original: '原色',
  film: '暖调胶片',
  silver: '银盐黑白',
  twilight: '霓虹夜色',
}

export function StudioTools() {
  const { patch, conditions, weather } = useStudio()
  const SkyIcon = weather === 'clear' ? CloudSun : sky[weather][1]
  return (
    <>
      <button
        data-testid="weather"
        title="天气与街景"
        aria-pressed={conditions}
        onClick={() => patch({ conditions: !conditions })}
      >
        <SkyIcon size={18} />
      </button>
      <button
        data-testid="photo"
        title="城市摄影"
        onClick={() => patch({ photo: true, conditions: false })}
      >
        <Camera size={18} />
      </button>
    </>
  )
}

function Conditions() {
  const { weather, patch, paused } = useStudio()
  const { day, set, reduced } = usePrefs()
  const close = () => patch({ conditions: false })
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label="天气与街景"
      onCancel={close}
      className="climate-back"
      onPointerDown={(e) => {
        if (e.currentTarget === e.target) close()
      }}
    >
      <section className="glass climate-panel">
        <div className="flex items-center gap-2">
          <CloudSun size={19} />
          <strong>天气与街景</strong>
          <small>本地模拟</small>
          <button className="icon" title="关闭天气面板" onClick={close}>
            <X size={17} />
          </button>
        </div>
        <div className="climate-rows">
          {(Object.keys(sky) as Weather[]).map((id) => {
            const [name, Icon] = sky[id]
            return (
              <button
                key={id}
                aria-pressed={id === weather}
                data-testid={'weather-' + id}
                onClick={() => patch({ weather: id })}
              >
                <Icon size={21} />
                {name}
              </button>
            )
          })}
        </div>
        <div className="sunset">
          <button aria-pressed={day} onClick={() => set({ day: true })}>
            <Sun size={16} />
            日景
          </button>
          <button aria-pressed={!day} onClick={() => set({ day: false })}>
            <Moon size={16} />
            夜景
          </button>
        </div>
        <label>
          车流、行人和天气动画
          <input
            type="checkbox"
            data-testid="motion"
            checked={!paused && !reduced}
            disabled={reduced}
            onChange={() => patch({ paused: !paused })}
          />
        </label>
        {reduced && <p>已启用减少动态效果，街景和天气保持静止。</p>}
      </section>
    </dialog>
  )
}

type Result = { url: string; blob: Blob; width: number; height: number }
function frameName(name: Aspect) {
  return name === 'original' ? '原始' : name
}
function Shutter({ capture, busy }: { capture: (value: PhotoRequest) => void; busy: boolean }) {
  const [aspect, frame] = useState<Aspect>('original')
  const [look, filter] = useState<Look>('original')
  const [grid, toggle] = useState(true)
  const [edge, quality] = useState<1920 | 2560>(1920)
  const [error, fail] = useState('')
  const [result, review] = useState<Result>()
  const root = useRef<HTMLDivElement>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url)
    },
    [result],
  )
  useLayoutEffect(() => {
    const div = root.current!
    const parent = div.parentElement!
    const fit = () => {
      const box = viewfinder(parent.clientWidth, parent.clientHeight, aspect, edge)
      div.style.width = box.w + 'px'
      div.style.height = box.h + 'px'
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(parent)
    parent.style.setProperty('--look', looks[look])
    return () => {
      observer.disconnect()
      parent.style.removeProperty('--look')
    }
  }, [aspect, edge, look])
  function shoot() {
    if (busy || result) return
    fail('')
    capture({
      aspect,
      edge,
      look,
      resolve: (blob, width, height) => {
        if (alive.current) review({ url: URL.createObjectURL(blob), blob, width, height })
      },
      reject: (message) => {
        if (alive.current) fail(message)
      },
    })
  }
  return (
    <>
      <div
        className={'viewfinder ' + (grid ? 'with-grid' : '')}
        ref={root}
        data-testid="viewfinder"
      >
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="photo-tray glass">
        <div className="film-options">
          <label>
            画幅
            <select
              aria-label="画幅"
              value={aspect}
              onChange={(e) => frame(e.target.value as Aspect)}
            >
              {(['original', '16:9', '3:2', '1:1', '9:16'] as const).map((a) => (
                <option key={a} value={a}>
                  {frameName(a)}
                </option>
              ))}
            </select>
          </label>
          <label>
            色调
            <select aria-label="色调" value={look} onChange={(e) => filter(e.target.value as Look)}>
              {Object.keys(film).map((a) => (
                <option key={a} value={a}>
                  {film[a as Look]}
                </option>
              ))}
            </select>
          </label>
          <label>
            长边
            <select
              aria-label="照片长边"
              value={edge}
              onChange={(e) => quality(Number(e.target.value) as 1920 | 2560)}
            >
              <option value={1920}>1920 px</option>
              <option value={2560}>2560 px</option>
            </select>
          </label>
        </div>
        <button
          className="shutter"
          title="拍摄照片"
          data-testid="shutter"
          disabled={busy}
          onClick={shoot}
        >
          <i />
        </button>
        <button
          className="view-icon"
          title="三分构图线"
          aria-pressed={grid}
          onClick={() => toggle(!grid)}
        >
          <Grid3X3 size={19} />
        </button>
      </div>
      {error && (
        <div className="shot-error glass" role="alert">
          {error}
        </div>
      )}
      {result && (
        <Modal title="照片预览" close={() => review(undefined)} wide>
          <img
            src={result.url}
            alt="城市摄影预览"
            data-testid="photo-preview"
            className="photo-preview"
          />
          <div className="save-shot">
            <span>
              PNG · {result.width} × {result.height}
            </span>
            <button className="outline-btn" onClick={() => review(undefined)}>
              继续拍摄
            </button>
            <a
              className="primary"
              data-testid="download-photo"
              onClick={
                phoneBuild
                  ? (event) => {
                      event.preventDefault()
                      onDeviceSave(result.blob, 'png')
                    }
                  : undefined
              }
              href={result.url}
              download={'MarketVerse-skyline-' + Date.now() + '.png'}
            >
              <Download size={16} />
              保存照片
            </a>
          </div>
          <p>仅保存画面，不含金额与流水。画面中的楼体和标识可能反映你的持仓。</p>
        </Modal>
      )}
    </>
  )
}
function AmbientButtons() {
  const { weather, patch, paused } = useStudio()
  const { day, set, reduced } = usePrefs()
  const [name, Icon] = sky[weather]
  return (
    <div className="sky-tools glass">
      <button title="天气与街景" data-testid="weather" onClick={() => patch({ conditions: true })}>
        <Icon size={18} />
        <span>{name}</span>
        <ChevronDown size={13} />
      </button>
      <button
        title={day ? '切换夜景' : '切换日景'}
        data-testid="day"
        onClick={() => set({ day: !day })}
      >
        {day ? <Moon size={17} /> : <Sun size={17} />}
      </button>
      <button
        data-testid="pause-motion"
        title={reduced ? '已减少动态效果' : paused ? '继续街景动画' : '暂停街景动画'}
        disabled={reduced}
        aria-pressed={paused || reduced}
        onClick={() => patch({ paused: !paused })}
      >
        {paused || reduced ? <Play size={17} /> : <Pause size={17} />}
      </button>
    </div>
  )
}

export function City({
  name,
  priceMode = false,
  marks: personalMarks,
  samples,
  ...props
}: CityProps & {
  name: string
  priceMode?: boolean
  marks?: readonly { quote: Quote }[]
  samples?: PeekSamples
}) {
  const { photo, conditions, paused, weather, patch } = useStudio()
  const { adaptive, structure, crowd, labelLimit, renderer } = usePrefs()
  const markets = useMarkets()
  const cityData = useMemo(
    () => (props.personal ? personalViews(markets, personalMarks) : markets),
    [markets, personalMarks, props.personal],
  )
  const motion = useMemo(() => ({ structure, crowd }), [structure, crowd])
  const [marks, brand] = useState(true)
  const [help, explain] = useState(false)
  const [capture, request] = useState<PhotoRequest>()
  const [action, command] = useState(props.cameraAction)
  const active = photo
  const light = useMemo(() => breadthLight(props.quotes), [props.quotes])
  const peek = useRef<Hover>(null)
  const hover = useCallback<Hover>((...args) => peek.current?.(...args), [])
  const showPeek =
    !active &&
    !props.hideMarks &&
    !props.benchmark &&
    props.labels &&
    !props.construction &&
    props.quotes
  const earnings = useEarnings(
    showPeek && props.focusSelected && !props.personal && !props.showGrowth
      ? props.selected
      : undefined,
  )
  const towers = useMemo(
    () =>
      props.personal && !props.construction
        ? props.towers.map((t) => {
            const v = cityData.get(t.id)
            return v
              ? {
                  ...t,
                  luxury: v.luxury,
                  grade: v.grade,
                  seed: v.seed,
                  busy: v.busy,
                  activity: v.activity,
                }
              : t
          })
        : props.personal && props.construction
          ? props.towers.map((t) =>
              t.level !== undefined && t.luxury === undefined ? { ...t, luxury: 0.5, grade: 0 } : t,
            )
          : props.towers,
    [props.personal, props.construction, props.towers, cityData],
  )
  const selected = props.selected
  const visible = useLayers((s) => s.visible)
  const quote =
    props.showGrowth || props.construction || props.benchmark ? undefined : cityData.get(selected)
  const reading = useReading(quote)
  useEffect(
    () =>
      useLayers.subscribe((s, prev) => {
        if (s.inspect && s.inspect !== prev.inspect && s.inspect.id === selected && !active)
          command({ action: 'inspect' })
      }),
    [selected, active],
  )
  const overlay = useMemo(
    () =>
      quote && reading
        ? mapMetrics(selected, reading.info, visible, priceMode ? priceBasis(quote) : undefined)
        : props.overlay,
    [selected, quote, visible, priceMode, props.overlay, reading],
  )
  useLayoutEffect(() => {
    if (!photo) brand(true)
  }, [photo])
  useEffect(() => command(props.cameraAction), [props.cameraAction])
  const exit = useCallback(() => patch({ photo: false, conditions: false }), [patch])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape' && (active || conditions)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (conditions) patch({ conditions: false })
        else exit()
      }
      if (active && e.key === '/') {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [conditions, active, exit, patch])
  useEffect(() => {
    if (!capture) return
    const timeout = setTimeout(() => {
      request(undefined)
      capture.reject('场景尚未就绪，请稍后重试。')
    }, 10000)
    return () => clearTimeout(timeout)
  }, [capture])
  const shoot = (photo: PhotoRequest) => {
    request({
      ...photo,
      resolve: (...args) => {
        request(undefined)
        photo.resolve(...args)
      },
      reject: (m) => {
        request(undefined)
        photo.reject(m)
      },
    })
  }
  const reset = () => command({ action: 'reset' })
  return (
    <>
      <World
        {...props}
        onTowerHover={showPeek ? hover : undefined}
        labelNews={earnings.active ? '财报记录 · ' + earnings.active.day : undefined}
        renderer={renderer}
        towers={towers}
        overlay={props.hideMarks ? undefined : overlay}
        motion={props.construction ? undefined : motion}
        labelLimit={props.labelLimit ?? labelLimit}
        weather={weather}
        adaptive={adaptive}
        animated={!paused && props.animated !== false}
        photo={photo}
        hideMarks={active ? !marks : props.hideMarks}
        capture={capture}
        cameraAction={action}
      />
      {showPeek && light !== 0 && (
        <div
          className="sky-breadth"
          aria-hidden
          data-tone={light > 0 ? 'bright' : 'dim'}
          style={{ opacity: Math.abs(light) * 0.23 }}
        />
      )}
      {showPeek && <QuotePeek ref={peek} rows={showPeek} samples={samples} />}
      {active && (
        <>
          <div className="view-top">
            <div className="view-name glass">
              <button
                className="view-icon"
                title="退出摄影"
                data-testid="leave-view"
                onClick={exit}
              >
                <ArrowLeft size={19} />
              </button>
              <div>
                <b>城市摄影</b>
                <span>{name}</span>
              </div>
            </div>
            <AmbientButtons />
          </div>
          <div className="lens-tools glass">
            <button className="view-icon" title="重置视角" onClick={reset}>
              <RotateCcw size={17} />
            </button>
            <button
              className="view-icon"
              title={marks ? '隐藏楼体标识' : '显示楼体标识'}
              aria-pressed={marks}
              onClick={() => brand(!marks)}
            >
              {marks ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>
            <button
              className="view-icon"
              title="旋转取景"
              onClick={() => command({ action: 'rotate' })}
            >
              <Maximize size={17} />
            </button>
            <button className="view-icon" title="操作说明" onClick={() => explain(true)}>
              <CircleHelp size={18} />
            </button>
          </div>
          <Shutter capture={shoot} busy={!!capture} />
        </>
      )}
      {conditions && <Conditions />}
      {help && (
        <Modal title="城市摄影" close={() => explain(false)}>
          <p>
            用方向键、WASD 或鼠标拖动平移，按住 Shift 拖动旋转。触屏可单指旋转，滚轮或双指缩放。
            选择画幅和色调，白色圆钮拍摄，预览满意后保存到本机。眼睛按钮可以隐藏楼体标识。
          </p>
          <p>
            上方可以切换模拟天气、昼夜和街景动画。暂停会定格车流、行人和天气，行情照常更新。按 Esc
            逐层退出。
          </p>
        </Modal>
      )}
    </>
  )
}
