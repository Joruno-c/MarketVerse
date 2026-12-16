import { useEffect, useState, useMemo, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  RotateCcw,
  Settings2,
  Layers3,
  Orbit,
  SlidersHorizontal,
  Focus,
  Info,
  ChartNoAxesCombined,
  Pause,
  Play,
} from 'lucide-react'
import { indicatorsFor } from '@marketverse/market-engine'
import { StudyMetrics } from '../insights/Panel'
import { mapMetrics, useLayers } from '../insights/derive'
import { tiers, type CameraAction } from '@marketverse/city-engine'
import { City, StudioTools } from '../explore/View'
import { immersive, useStudio } from '../explore/studio'
import { usePrefs, sign, pct, money } from '../state'
import { Modal, BrandMark } from '../Controls'
import { Quality, links, sessions, rvol } from './Metrics'
import {
  readLab,
  saveLab,
  adjust,
  starting,
  labPoint,
  priceForMultiple,
  presets,
  splitDemo,
  LabFinishes,
  initialSim,
  displayTime,
  isFrozen,
  type Inputs,
  type Sim,
} from './labModel'

function Dial({
  title,
  suffix,
  value,
  from,
  to,
  tick,
  onChange,
  disabled,
  id,
}: {
  title: string
  suffix: string
  value: number
  from: number
  to: number
  tick: number
  onChange: (n: number) => void
  disabled: boolean
  id: string
}) {
  const [text, draft] = useState<string>()
  const ok = (v: string) => !!v && Number.isFinite(+v) && +v >= from && +v <= to
  const apply = (v: string) => onChange(Number(Number(v).toFixed(4)))
  return (
    <div className="lab-dial">
      <div>
        {title}
        <span>
          <input
            aria-label={title}
            data-testid={id}
            type="number"
            min={from}
            max={to}
            step={tick}
            value={text ?? value}
            disabled={disabled}
            aria-invalid={text !== undefined && !ok(text)}
            onChange={(e) => {
              const t = e.target.value
              draft(t)
              if (ok(t)) apply(t)
            }}
            onBlur={() => draft(undefined)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
          {suffix}
        </span>
      </div>
      <input
        aria-label={title + '滑杆'}
        data-testid={id + '-range'}
        type="range"
        min={from}
        max={to}
        step={tick}
        value={value}
        disabled={disabled}
        style={{
          background:
            'linear-gradient(to right, var(--dial) ' +
            ((value - from) * 100) / (to - from) +
            '%, #29415c 0)',
        }}
        onChange={(e) => {
          draft(undefined)
          apply(e.target.value)
        }}
      />
    </div>
  )
}
function Choice<T extends string>({
  title,
  choices,
  value,
  choose,
}: {
  title: string
  choices: Record<T, string>
  value: T
  choose: (id: T) => void
}) {
  return (
    <label className="lab-choice">
      {title}
      <select aria-label={title} value={value} onChange={(e) => choose(e.target.value as T)}>
        {Object.entries<string>(choices).map(([k, n]) => (
          <option key={k} value={k}>
            {n}
          </option>
        ))}
      </select>
    </label>
  )
}
function Segment({ children }: { children: ReactNode }) {
  return <div className="lab-segment">{children}</div>
}
function preview(i: number) {
  return {
    volatilityPct: [0.38, 0.12, 1.25, 0.58][i % 4],
    vwapDeviationPct: [4.5, -2, -7, 3.8][i % 4],
    turnoverPct: [3.9, 0.65, 3.25, 1.75][i % 4],
  }
}

export default function Lab({ close }: { close: () => void }) {
  const { day, high, reduced, reverse, labels, set } = usePrefs()
  const inside = useStudio(immersive)
  const [startup] = useState(readLab)
  const [error, warn] = useState('error' in startup ? startup.error : '')
  const [size, scale] = useState(4)
  const [dedicated] = useState(() => location.hash === '#insights')
  const [selected, select] = useState(dedicated ? 2 : 0)
  const [targets, customise] = useState<Record<number, ReturnType<typeof preview>>>({})
  const visible = useLayers((s) => s.visible)
  const [values, write] = useState(() =>
    Array.from({ length: 500 }, (_, i) => startup.plots?.[i] ?? starting(i)),
  )
  const [sim, change] = useState<Sim>(initialSim)
  const [holding, toggle] = useState(false)
  const [longScale, chooseScale] = useState(false)
  const longTerm = longScale && !holding
  const [page, view] = useState<'price' | 'conditions' | 'indicators'>(
    dedicated ? 'indicators' : 'price',
  )
  const [opened, expand] = useState(false)
  const [outline, trace] = useState(false)
  const [help, explain] = useState(false)
  const [action, command] = useState<{ action: CameraAction }>()
  const [timer, reset] = useState(() => new LabFinishes())
  const [gradeTick, tick] = useState(0)
  const [auto, play] = useState(false)
  const lock = isFrozen(sim)
  const frozen = lock || sim.missing === 'price'
  const quiet = lock || sim.missing === 'volume' || sim.missing === 'samples'
  const setSim = (patch: Partial<Sim>) => change((s) => ({ ...s, ...patch }))
  const input = values[selected]
  const data = useMemo(
    () => values.slice(0, size).map((v, i) => labPoint(i, v, sim, holding, v.gain, longTerm)),
    [values, size, sim, holding, longTerm],
  )
  const p = data[selected],
    q = p.q
  const customised = targets[selected] ?? preview(selected)
  const adjustMetric = (patch: Partial<ReturnType<typeof preview>>) =>
    customise((prev) => ({ ...prev, [selected]: { ...customised, ...patch } }))
  const study = useMemo(
    () =>
      indicatorsFor(p.q, {
        info: p.info,
        now: Date.parse(p.q.timestamp),
        ...(targets[selected] ?? preview(selected)),
      }),
    [p, selected, targets],
  )
  const basis =
    holding || frozen
      ? undefined
      : {
          base: input.base,
          height: p.baseHeight,
          factor: input.split ? 2 : 1,
          gain: input.gain,
          longTerm,
        }
  const overlay = page === 'indicators' ? mapMetrics(q.id, study, visible, basis) : undefined
  const state = useMemo(() => {
    const at = performance.now()
    let delay = Infinity
    const grades = data.map((item) => {
      const grade = timer.update(item, at, frozen)
      if (grade.since !== undefined) delay = Math.min(delay, grade.since + 5001 - at)
      return grade
    })
    return { delay, grades, gradeTick }
  }, [data, gradeTick, timer, frozen])
  useEffect(() => {
    if (!Number.isFinite(state.delay)) return
    const id = setTimeout(() => tick((n) => n + 1), state.delay)
    return () => clearTimeout(id)
  }, [state])
  const towers = useMemo(
    () =>
      data.map((item, i) => ({
        ...item.tower,
        grade: state.grades[i].grade,
        peak: outline && i === selected && !holding ? item.peak : undefined,
      })),
    [data, state, selected, outline, holding],
  )
  const grade = state.grades[selected]
  useEffect(() => {
    if (error) return
    if (!saveLab(values)) warn('演示设置未能保存。本次调整仅在当前页面有效。')
  }, [values, error])
  const patch = (v: Partial<Inputs>) =>
    write((old) => old.map((x, i) => (i === selected ? adjust(x, v) : x)))
  const showPreset = (i: number) => {
    const r = presets[i]
    patch({
      price: Number(((input.base * r.price) / 100 / (input.split ? 2 : 1)).toFixed(4)),
      rvol: r.volume,
    })
  }
  const pick = (i: number) => {
    select(i)
    play(false)
  }
  const restore = () => {
    play(false)
    reset(new LabFinishes())
    change(initialSim)
    write(values.map((_, i) => starting(i)))
    toggle(false)
    chooseScale(false)
    trace(false)
    customise({})
    useLayers.getState().reset()
    select(dedicated ? 2 : 0)
    view(dedicated ? 'indicators' : 'price')
    command({ action: 'reset' })
  }
  useEffect(() => {
    if (!auto || lock || sim.missing !== 'ok') return
    let n = 0
    const id = setInterval(() => {
      if (document.hidden) return
      n++
      write((old) =>
        old.map((v, i) => {
          if (i >= size) return v
          const next = presets[(i + n) % 4]
          return adjust(v, {
            price: Number(((v.base * next.price) / 100 / (v.split ? 2 : 1)).toFixed(4)),
            rvol: next.volume,
          })
        }),
      )
      change((s) => ({ ...s, minute: s.minute >= 955 ? 600 : s.minute + 1 }))
    }, 8000)
    return () => clearInterval(id)
  }, [auto, size, lock, sim.missing])
  const changePct = p.goal.growthReturn * 100
  const adjusted = input.split ? 2 : 1
  return (
    <main
      className={
        'app full growth-lab ' +
        (inside ? ' immersive' : '') +
        (reverse ? ' reverse' : '') +
        (day ? ' day' : '') +
        (reduced ? ' reduced' : '')
      }
    >
      <section className="stage panel-open">
        <City
          name="成长实验室 · 模拟"
          scene="US"
          towers={towers}
          selected={q.id}
          cameraAction={action}
          panel={!inside}
          onSelect={(id) => {
            const i = towers.findIndex((t) => t.id === id)
            if (i >= 0) pick(i)
          }}
          day={day}
          high={high}
          reduced={reduced}
          reverse={reverse}
          labels={labels}
          overlay={overlay}
          showGrowth
        />
        {inside ? (
          <div className="simulation-badge">模拟演示 · {links[sim.connection]}</div>
        ) : (
          <>
            <div className="lab-heading">
              <div className="lab-brand">
                <button title="返回全球市场" data-testid="lab-exit" onClick={close}>
                  <ArrowLeft size={17} />
                </button>
                <img src="/mark.svg" width="28" alt="" />
                <h1>成长实验室</h1>
                <em>模拟演示</em>
                <button title="实验说明" onClick={() => explain(true)}>
                  <Info size={17} />
                </button>
              </div>
              <div className="lab-tools">
                <Segment>
                  {[4, 50, 500].map((n) => (
                    <button
                      key={n}
                      data-testid={'size-' + n}
                      aria-pressed={size === n}
                      onClick={() => {
                        pick(0)
                        scale(n)
                        command({ action: 'reset' })
                      }}
                    >
                      {n} 栋
                    </button>
                  ))}
                </Segment>
                <button
                  className="lab-chip"
                  aria-pressed={auto}
                  disabled={lock || sim.missing !== 'ok'}
                  onClick={() => play(!auto)}
                >
                  {auto ? <Pause size={14} /> : <Play size={14} />}
                  {auto ? '暂停轮播' : '自动轮播'}
                </button>
              </div>
            </div>
            <div className="lab-strip">
              {data.slice(0, 4).map((a, i) => {
                const t = a.goal.growthReturn * 100
                const vol = a.info.rvol
                return (
                  <button
                    data-testid={'compare-' + i}
                    key={a.q.id}
                    className={sign(t)}
                    aria-pressed={i === selected}
                    onClick={() => pick(i)}
                  >
                    <div>
                      <BrandMark q={a.q} />
                      <strong>{a.q.symbol}</strong>
                    </div>
                    <div>
                      {t >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                      {pct(t)}
                    </div>
                    <div>
                      <i>
                        <i style={{ width: a.busy * 100 + '%' }} />
                      </i>
                      <span>{rvol(vol)}</span>
                    </div>
                  </button>
                )
              })}
            </div>
            <aside className={'lab-panel glass ' + (opened ? 'unfold' : '')}>
              <div className="lab-caption">
                <div>
                  <BrandMark q={q} />
                  <label>
                    <select
                      data-testid="lab-pick"
                      aria-label="选取示范楼"
                      value={selected}
                      onChange={(e) => pick(+e.target.value)}
                    >
                      {data.map((d, i) => (
                        <option value={i} key={d.q.id}>
                          {d.q.symbol} · {d.q.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={16} />
                  </label>
                </div>
                <button
                  className="icon"
                  title="定位建筑"
                  onClick={() => {
                    command({ action: 'focus' })
                    expand(false)
                  }}
                >
                  <Focus size={16} />
                </button>
                <button
                  className="icon"
                  title="重置所有演示参数"
                  data-testid="lab-reset"
                  onClick={restore}
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  className="icon lab-toggle"
                  title={opened ? '收起调试面板' : '展开调试面板'}
                  onClick={() => expand(!opened)}
                >
                  <SlidersHorizontal size={16} />
                </button>
              </div>
              <div className="lab-topline">
                <strong data-testid="lab-last">${money(input.price)}</strong>
                <span className={sign(q.change)}>当日 {pct(q.change)}</span>
                <span data-testid="lab-status">
                  {sim.connection !== 'Connected'
                    ? links[sim.connection]
                    : sessions[sim.marketStatus]}
                </span>
              </div>
              <div className="lab-facts">
                <div>
                  <small>相对基准</small>
                  <b className={sign(changePct)} data-testid="lab-return">
                    {pct(changePct)}
                  </b>
                </div>
                <div>
                  <small>{longTerm ? '长期目标高度' : '目标高度'}</small>
                  <b data-testid="lab-height">{p.tower.height.toFixed(2)}</b>
                </div>
                <div>
                  <small>分钟 RVOL</small>
                  <b data-testid="lab-rvol">{rvol(p.info.rvol)}</b>
                </div>
              </div>
              <div className="lab-body">
                <div className="lab-finish">
                  <span>
                    <Layers3 size={15} />
                    {tiers[grade.grade]}
                  </span>
                  <span data-testid="lab-luxury">装饰 {Math.round(p.goal.luxury * 100)}%</span>
                  <span data-testid="lab-activity">活动 {Math.round(p.busy * 100)}%</span>
                </div>
                {grade.next !== undefined && (
                  <div className="lab-observe" key={grade.since}>
                    持续 5 秒后{grade.next > grade.grade ? '升级' : '回退'}装饰
                  </div>
                )}
                {(frozen || quiet || error) && (
                  <p className="growth-notice" data-testid="freeze">
                    {error ||
                      (lock
                        ? '已定格价格与活动 · 纽约 ' +
                          displayTime(sim.minute) +
                          '，保留上次有效目标。'
                        : frozen
                          ? '价格缺失，楼高和装饰已冻结。'
                          : (p.info.reason ?? '活动已冻结') + '，保留上次活动。')}
                  </p>
                )}
                <div className="lab-tabs">
                  <button aria-pressed={page === 'price'} onClick={() => view('price')}>
                    <ChartNoAxesCombined size={15} />
                    价格与活动
                  </button>
                  <button
                    data-testid="lab-insights"
                    aria-pressed={page === 'indicators'}
                    onClick={() => view('indicators')}
                  >
                    <Orbit size={15} />
                    金融图层
                  </button>
                  <button
                    data-testid="lab-advanced"
                    aria-pressed={page === 'conditions'}
                    onClick={() => view('conditions')}
                  >
                    <Settings2 size={15} />
                    数据与状态
                  </button>
                </div>
                {page === 'indicators' ? (
                  <>
                    <StudyMetrics q={q} info={study} basis={basis} />
                    <div key={'indicators-' + selected}>
                      <Dial
                        title="分钟波动率"
                        suffix="%"
                        value={customised.volatilityPct}
                        from={0}
                        to={2}
                        tick={0.05}
                        id="demo-volatility"
                        disabled={frozen}
                        onChange={(volatilityPct) => adjustMetric({ volatilityPct })}
                      />
                      <Dial
                        title="现价相对 VWAP 偏离"
                        suffix="%"
                        value={customised.vwapDeviationPct}
                        from={-10}
                        to={10}
                        tick={0.5}
                        id="demo-deviation"
                        disabled={frozen || sim.missing === 'volume'}
                        onChange={(vwapDeviationPct) => adjustMetric({ vwapDeviationPct })}
                      />
                      <Dial
                        title="上个交易日换手率"
                        suffix="%"
                        value={customised.turnoverPct}
                        from={0}
                        to={5}
                        tick={0.1}
                        id="demo-turnover"
                        disabled={frozen || sim.missing === 'volume' || q.kind === 'crypto'}
                        onChange={(turnoverPct) => adjustMetric({ turnoverPct })}
                      />
                    </div>
                    <p>
                      紫环越宽，波动越大。青色刻度表示换手率。
                      {holding ? '持仓楼高按价值计算，隐藏均价线。' : '金线按 VWAP 映射高度。'}
                      调整本页模拟样本不会改变当前报价或持仓。
                    </p>
                  </>
                ) : page === 'price' ? (
                  <>
                    <div className="lab-presets">
                      {presets.map((s, i) => (
                        <button
                          key={s.label}
                          className={sign(s.price - 100)}
                          disabled={frozen || quiet}
                          data-testid={'preset-' + i}
                          aria-pressed={
                            Math.abs(((input.price * adjusted) / input.base) * 100 - s.price) <
                              0.001 && input.rvol === s.volume
                          }
                          onClick={() => {
                            play(false)
                            showPreset(i)
                          }}
                        >
                          {i < 2 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div key={selected + ':' + input.split}>
                      <Dial
                        title="当前价格"
                        suffix="USD"
                        id="demo-price"
                        value={input.price}
                        from={1}
                        to={500}
                        tick={0.5}
                        disabled={frozen || auto}
                        onChange={(price) => patch({ price })}
                      />
                      <Dial
                        title="基准价格"
                        suffix="USD"
                        id="demo-base"
                        value={input.base}
                        from={10}
                        to={300}
                        tick={1}
                        disabled={frozen || auto}
                        onChange={(base) => patch({ base })}
                      />
                      <Dial
                        title="相对成交活动"
                        suffix="×"
                        id="demo-volume"
                        value={input.rvol}
                        from={0}
                        to={10}
                        tick={0.05}
                        disabled={quiet || auto}
                        onChange={(rvol) => patch({ rvol })}
                      />
                    </div>
                    {longTerm ? (
                      <div className="lab-between">
                        <span data-testid="lab-long-height">
                          楼高 {(p.goal.multiplier * 100).toFixed(1)}%
                        </span>
                        <Segment>
                          {[135, 200, 500].map((percent) => {
                            const price = priceForMultiple(input, percent)
                            return (
                              <button
                                key={percent}
                                disabled={price === undefined || frozen || auto}
                                data-testid={'lab-multiple-' + percent}
                                aria-pressed={input.price === price}
                                title={
                                  price === undefined
                                    ? '模拟价格超过 500，请调低基准价格'
                                    : '可比价设为基准的 ' + percent + '%'
                                }
                                onClick={() => price !== undefined && patch({ price })}
                              >
                                {percent / 100}×
                              </button>
                            )
                          })}
                        </Segment>
                      </div>
                    ) : (
                      <div className="lab-between">
                        视觉增益 {holding ? '· 持仓模式停用' : (p.goal.bound ?? '· 未触限')}
                        <Segment>
                          {([1, 2] as const).map((gain) => (
                            <button
                              disabled={holding || frozen}
                              aria-pressed={input.gain === gain}
                              key={gain}
                              onClick={() => patch({ gain })}
                            >
                              {gain}×
                            </button>
                          ))}
                        </Segment>
                      </div>
                    )}
                    <label className="growth-toggle">
                      <input
                        data-testid="lab-long-scale"
                        type="checkbox"
                        checked={longTerm}
                        disabled={holding || frozen}
                        onChange={() => {
                          reset(new LabFinishes())
                          chooseScale(!longScale)
                        }}
                      />
                      全城使用长期成长尺度
                    </label>
                    {longTerm && (
                      <p>
                        倍数按可比价格相对基准计算，楼高以起点为 100%。
                        {priceForMultiple(input, 500) === undefined &&
                          '模拟价格上限为 500，可调低基准后再试。'}
                      </p>
                    )}
                    <label className="growth-toggle">
                      <input
                        type="checkbox"
                        checked={outline && !holding}
                        disabled={holding}
                        onChange={() => trace(!outline)}
                      />
                      显示观测高点轮廓
                    </label>
                    {outline && !holding && (
                      <p>
                        从设定基准至当前 · 距高点{' '}
                        {pct(100 * ((input.price * adjusted) / input.peak - 1))}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <div className="lab-scenes">
                      {(['Closed', 'Halted'] as const).map((s) => (
                        <button
                          key={s}
                          onClick={() => {
                            change({ ...initialSim, minute: sim.minute, marketStatus: s })
                            play(false)
                          }}
                        >
                          {sessions[s]}
                        </button>
                      ))}
                      <button
                        onClick={() => {
                          setSim({ connection: 'Offline' })
                          play(false)
                        }}
                      >
                        断线
                      </button>
                      <button
                        onClick={() => {
                          change({ ...initialSim, minute: sim.minute, missing: 'price' })
                          play(false)
                        }}
                      >
                        缺价
                      </button>
                      <button
                        onClick={() => {
                          change({ ...initialSim, minute: sim.minute })
                          play(false)
                        }}
                      >
                        恢复
                      </button>
                    </div>
                    <Choice
                      title="市场状态"
                      choices={sessions}
                      value={sim.marketStatus}
                      choose={(marketStatus) => {
                        play(false)
                        setSim({ marketStatus })
                      }}
                    />
                    <Choice
                      title="连接状态"
                      choices={links}
                      value={sim.connection}
                      choose={(connection) => {
                        play(false)
                        setSim({ connection })
                      }}
                    />
                    <Choice
                      title="字段状态"
                      choices={{
                        ok: '完整',
                        price: '价格缺失',
                        volume: '分钟量缺失',
                        samples: '仅 3 个样本',
                      }}
                      value={sim.missing}
                      choose={(missing) => {
                        play(false)
                        setSim({ missing })
                      }}
                    />
                    <label className="lab-choice">
                      模拟时间 · 纽约
                      <input
                        aria-label="模拟时间"
                        type="time"
                        min="09:31"
                        max="15:59"
                        disabled={lock || auto}
                        value={displayTime(sim.minute)}
                        onChange={(e) => {
                          if (e.target.validity.valid && e.target.value) {
                            const [h, m] = e.target.value.split(':').map(Number)
                            setSim({ minute: h * 60 + m })
                          }
                        }}
                      />
                    </label>
                    <label className="growth-toggle">
                      <input
                        data-testid="lab-holding"
                        type="checkbox"
                        checked={holding}
                        disabled={frozen}
                        onChange={() => {
                          if (longScale) reset(new LabFinishes())
                          toggle(!holding)
                        }}
                      />
                      按模拟持仓价值显示楼高
                    </label>
                    <div key={selected}>
                      <Dial
                        title="持仓数量"
                        suffix="股"
                        id="demo-quantity"
                        value={input.quantity}
                        from={0}
                        to={input.split ? 20000 : 10000}
                        tick={1}
                        disabled={frozen}
                        onChange={(quantity) => patch({ quantity })}
                      />
                      <Dial
                        title="兑换汇率"
                        suffix="倍"
                        id="demo-fx"
                        value={input.fx}
                        from={0.01}
                        to={5}
                        tick={0.01}
                        disabled={frozen}
                        onChange={(fx) => patch({ fx })}
                      />
                    </div>
                    <div className="lab-between">
                      <span data-testid="lab-value">模拟价值 {money(p.amount)}</span>
                      <button
                        className="lab-chip"
                        data-testid="lab-split"
                        disabled={frozen || input.price < 2 || auto}
                        onClick={() => patch(splitDemo(input))}
                      >
                        {input.split ? '重发拆股事件' : '一拆二'}
                      </button>
                    </div>
                    <p>
                      {input.split ? '已拆股 · 可比价 = 当前原始价 × 2。' : ''}
                      模拟价值以虚拟基准币表示。变更持仓只影响演示，不写账本。
                    </p>
                  </>
                )}
                <div className="lab-note">
                  <span>
                    {holding
                      ? '数量 × 价格 × 汇率'
                      : '基准 2026-12-10 · 起始高度 ' + p.baseHeight.toFixed(2)}
                  </span>
                  <span>{p.info.samples}/20 个同分钟样本</span>
                </div>
                <button className="lab-explain" onClick={() => explain(true)}>
                  查看口径与数据时间 <Info size={13} />
                </button>
              </div>
            </aside>
            <div className="glass camera">
              <button title="复位视角" onClick={() => command({ action: 'reset' })}>
                <Focus size={18} />
              </button>
              <button title="标签" onClick={() => set({ labels: !labels })}>
                <Layers3 size={17} />
              </button>
              <StudioTools />
            </div>
            {help && (
              <Modal title="成长实验室 · 模拟口径" close={() => explain(false)}>
                <p>
                  前四栋楼固定使用同一模拟基准市值 6000
                  亿美元。调整价格时观察楼高与入口、屋顶装饰，调整分钟 RVOL
                  时观察街道、门厅和窗灯。点击楼宇或对比卡可换楼。
                </p>
                <p>
                  基准日为 2026-12-10，当日涨跌固定与前收盘 100 比较。短期按可比价格比的 1 或 2
                  次方缩放楼高，限制在起点的 60% 至 180%。长期逐渐接近相同上下限，选择 1.35×、2×、5×
                  可调整当前楼的可比价格。 装饰只反映价格表现，越过档位边界 0.02 并持续 5 秒再换档。
                </p>
                <Quality info={p.info} />
                <p>
                  分钟 RVOL 取上一完整分钟量除以过去 20 个交易日同一分钟均量。至少需要 5
                  个样本。街景是活动示意，无法据此判断真实人数或净资金流。模拟时钟独立于当前日期，自动轮播每
                  8 秒切换组合并推进一个模拟分钟。
                </p>
                <p>
                  「金融图层」只标注选中的楼，可单独开关。此页用模拟分钟收盘价及成交量近似
                  VWAP。换手率用上个交易日的模拟成交量和总股本或总份额。图层调节只在本页保留。分红示例单独打开已入账的示例流水。
                </p>
                <p>
                  调试面板的「数据与状态」可验证断线、休市、停牌、缺失和拆股。前四栋的输入单独保存在本机。额外楼宇用于性能验证。所有参数仅用于模拟。
                </p>
              </Modal>
            )}
          </>
        )}
      </section>
    </main>
  )
}
