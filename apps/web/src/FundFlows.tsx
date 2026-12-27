import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, Download, FileSpreadsheet, Upload } from 'lucide-react'
import type { Market, Quote } from '@marketverse/shared'
import {
  demoFlows,
  flowAmount,
  flowCurrency,
  FlowError,
  flowFileLimit,
  flowHeader,
  flowQuoteMap,
  flowTemplate,
  flowValue,
  gross,
  magnitude,
  net,
  parseFlowFile,
  rankFlows,
  type Flow,
  type FlowFile,
  type FlowMetric,
  type FlowRow,
  type SectorFlow,
} from './flowData'
import './fundFlows.css'
import { phoneBuild } from './phone/runtime'
import { onDeviceSave } from './phone/files'

type Props = { rows: Quote[]; real: boolean; market: Market; choose: (q: Quote) => void }
// Never serialized. Market changes and closing the dialog preserve the last valid import.
const imports = new Map<Market, FlowFile>()

function download(market: Market, example: boolean) {
  const blob = new Blob([flowTemplate(market, example)], { type: 'text/csv;charset=utf-8' })
  if (phoneBuild) return onDeviceSave(blob, 'csv')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = ['MarketVerse', market, example ? 'flows-demo' : 'flows-template'].join('-') + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function tone(f: Flow) {
  return net(f) > 0n ? 'up' : net(f) < 0n ? 'down' : ''
}

function exact(f: Flow) {
  return (
    '主动买入 ' +
    flowAmount(f.buy, true) +
    ' · 主动卖出 ' +
    flowAmount(f.sell, true) +
    ' · 净额 ' +
    flowAmount(net(f), true)
  )
}

function Totals({ sum, sectors }: { sum: Flow; sectors: SectorFlow[] }) {
  const buyers = sectors.filter((sector) => net(sector) > 0n).length
  const sellers = sectors.filter((sector) => net(sector) < 0n).length
  const ratio = gross(sum) ? (Number(sum.buy) / Number(gross(sum))) * 100 : null
  return (
    <div className="ff-totals" title={exact(sum)}>
      <div>
        <span>样本净额</span>
        <strong className={tone(sum)} data-testid="flow-net">
          {flowValue(sum, 'net')}
        </strong>
      </div>
      <div className="ff-activity">
        <div>
          <span>主动买入</span>
          <span>主动卖出</span>
        </div>
        <div>
          <b className="up">{flowAmount(sum.buy)}</b>
          <b className="down">{flowAmount(sum.sell)}</b>
        </div>
        <div className="ff-balance" aria-hidden="true">
          {ratio !== null && (
            <>
              <i className="up" style={{ width: ratio + '%' }} />
              <i className="down" style={{ flex: 1 }} />
            </>
          )}
        </div>
      </div>
      <div>
        <span>净流入 / 净流出行业</span>
        <strong>
          <b className="up">{buyers}</b> / <b className="down">{sellers}</b>
        </strong>
      </div>
    </div>
  )
}

function FlowMembers({
  selected,
  choose,
  links,
  metric,
  back,
}: Pick<Props, 'choose'> & {
  selected: SectorFlow
  links: Map<string, Quote>
  metric: FlowMetric
  back: () => void
}) {
  const [limit, setLimit] = useState(20)
  return (
    <div className="ff-members">
      <button className="ff-back" onClick={back}>
        <ArrowLeft size={15} />
        返回行业
      </button>
      <div className="ff-inspector" title={exact(selected)}>
        <div>
          <h3>{selected.sector}</h3>
          <span>{selected.members.length} 只</span>
        </div>
        <div className={tone(selected)}>
          <strong>{flowValue(selected, 'net')}</strong>
          <span>净占比 {flowValue(selected, 'ratio')}</span>
        </div>
        <div>
          <span>买入 {flowAmount(selected.buy)}</span>
          <span>卖出 {flowAmount(selected.sell)}</span>
        </div>
      </div>
      <div className="ff-legend">
        <span>成分 · 买入 / 卖出</span>
        <span>{metric === 'net' ? '净额' : '净占比'}</span>
      </div>
      <div className="ff-stocks ff-scroll" aria-label="行业成分">
        {selected.members.slice(0, limit).map((row) => {
          const q = links.get(row.symbol)
          const body = (
            <>
              <span>
                <b>
                  {row.symbol}
                  {q && ' · ' + q.name}
                </b>
                <small>
                  {flowAmount(row.buy)} / {flowAmount(row.sell)}
                </small>
              </span>
              <b className={tone(row)}>{flowValue(row, metric)}</b>
              {q && <ChevronRight size={14} />}
            </>
          )
          return q ? (
            <button
              className="ff-member"
              key={row.symbol}
              data-testid="flow-quote"
              title={exact(row) + ' · 查看当前行情'}
              onClick={() => choose(q)}
            >
              {body}
            </button>
          ) : (
            <div key={row.symbol} className="ff-member" title={exact(row)}>
              {body}
            </div>
          )
        })}
        {selected.members.length > limit && (
          <button className="ff-more" onClick={() => setLimit(limit + 20)}>
            显示更多成分
          </button>
        )}
      </div>
    </div>
  )
}

function Rankings({
  entries,
  links,
  choose,
}: Pick<Props, 'choose'> & { entries: FlowRow[]; links: Map<string, Quote> }) {
  const [metric, setMetric] = useState<FlowMetric>('net')
  const [outFirst, setOutFirst] = useState(false)
  const [active, setActive] = useState('')
  const [detail, setDetail] = useState(false)
  const { sum, sectors } = useMemo(
    () => rankFlows(entries, metric, outFirst),
    [entries, metric, outFirst],
  )
  const selected = sectors.find((sector) => sector.sector === active) ?? sectors[0]
  const peak = Math.max(...sectors.map((sector) => magnitude(sector, metric)))
  const container = useRef<HTMLDivElement>(null)
  function showSector(sector: string) {
    if (sector) setActive(sector)
    setDetail(!!sector)
    // On narrow screens the list and inspector share the same space.
    requestAnimationFrame(() => {
      const target = sector ? '.ff-back' : '.ff-rank[aria-pressed=true]'
      container.current?.querySelector<HTMLButtonElement>(target)?.focus()
    })
  }
  return (
    <>
      <Totals sum={sum} sectors={sectors} />
      <div className="ff-split" ref={container} data-detail={detail}>
        <div className="ff-list">
          <div className="ff-options">
            <div role="group" aria-label="行业排名指标">
              <button aria-pressed={metric === 'net'} onClick={() => setMetric('net')}>
                净额
              </button>
              <button aria-pressed={metric === 'ratio'} onClick={() => setMetric('ratio')}>
                净占比
              </button>
            </div>
            <div role="group" aria-label="行业排名方向">
              <button
                onClick={() => {
                  setOutFirst(false)
                  setActive('')
                }}
                aria-pressed={!outFirst}
              >
                流入优先
              </button>
              <button
                onClick={() => {
                  setOutFirst(true)
                  setActive('')
                }}
                aria-pressed={outFirst}
              >
                流出优先
              </button>
            </div>
          </div>
          <div className="ff-legend ff-columns">
            <span>行业 · 样本</span>
            <span>
              <span>流出</span>
              <span>0</span>
              <span>流入</span>
            </span>
            <span>{metric === 'net' ? '净额' : '净占比'}</span>
          </div>
          <div className="ff-sectors ff-scroll" key={metric + String(outFirst)}>
            {sectors.map((sector) => {
              const width = peak ? (50 * magnitude(sector, metric)) / peak : 0
              return (
                <button
                  key={sector.sector}
                  className="ff-rank ff-columns"
                  data-testid="flow-sector"
                  title={sector.sector + ' · ' + exact(sector)}
                  aria-pressed={sector === selected}
                  onClick={() => showSector(sector.sector)}
                >
                  <span>
                    <b>{sector.sector}</b>
                    <small>{sector.members.length}</small>
                  </span>
                  <span className="ff-axis" aria-hidden="true">
                    {width > 0 && <i className={tone(sector)} style={{ width: width + '%' }} />}
                  </span>
                  <b className={tone(sector)}>{flowValue(sector, metric)}</b>
                </button>
              )
            })}
          </div>
        </div>
        <FlowMembers
          selected={selected}
          key={selected.sector + metric + outFirst}
          choose={choose}
          links={links}
          metric={metric}
          back={() => showSector('')}
        />
      </div>
    </>
  )
}

function MarketFlows({ rows, market, real, choose }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const current = useRef(0)
  useEffect(
    () => () => {
      // A pending file read must not restore data after closing or switching markets.
      current.current++
    },
    [],
  )
  const [file, setFile] = useState(() => imports.get(market))
  const [day, setDay] = useState('')
  const [error, setError] = useState('')
  const dates = useMemo(() => (file ? [...file.dates.keys()].sort().reverse() : []), [file])
  const date = day || dates[0]
  const demo = !file && !real
  const links = useMemo(() => {
    if (file && (real ? file.example : !file.example)) return new Map<string, Quote>()
    return flowQuoteMap(rows, market, !real)
  }, [file, rows, market, real])
  const entries = useMemo(
    () => file?.dates.get(date) ?? (demo ? demoFlows(links) : []),
    [file, date, demo, links],
  )
  const linked = useMemo(
    () =>
      links.size ? entries.reduce((count, row) => count + Number(links.has(row.symbol)), 0) : 0,
    [entries, links],
  )
  const source = file
    ? file.example
      ? '示例 CSV · 模拟'
      : '自备 CSV · 未核验'
    : real
      ? '待导入主动成交'
      : '模拟成交'

  function replace(next?: FlowFile) {
    current.current++
    if (next) imports.set(market, next)
    else imports.delete(market)
    setFile(next)
    setDay('')
    setError('')
  }
  async function read(source: File) {
    const token = ++current.current
    try {
      if (!/\.csv$/i.test(source.name)) throw new FlowError('请选择 CSV 文件')
      if (source.size > flowFileLimit) throw new FlowError('CSV 文件上限为 2 MiB')
      const bytes = await source.arrayBuffer()
      if (current.current === token) replace(parseFlowFile(bytes, market))
    } catch (cause) {
      if (current.current !== token) return
      setError(cause instanceof FlowError ? cause.message : '无法读取文件，请检查文件是否可用')
    }
  }
  return (
    <section className="fund-flows" data-testid="fund-flows" aria-label="行业资金流向">
      <div className="ff-tools">
        <div role="status">
          <b>{source}</b>
          {dates.length > 1 ? (
            <select
              aria-label="资金流日期"
              value={date}
              onChange={(e) => setDay(e.currentTarget.value)}
            >
              {dates.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          ) : (
            date && <time>{date}</time>
          )}
          <span>
            {entries.length} 只 · {flowCurrency[market]}
          </span>
        </div>
        <div>
          <button onClick={() => download(market, true)}>
            <Download size={14} />
            示例 CSV
          </button>
          <button onClick={() => download(market, false)}>下载模板</button>
          <button className="ff-upload" onClick={() => input.current?.click()}>
            <Upload size={14} />
            导入 CSV
          </button>
          {file && <button onClick={() => replace()}>清除导入</button>}
          <input
            ref={input}
            type="file"
            hidden
            accept=".csv"
            data-testid="flow-input"
            aria-label="导入主动成交 CSV"
            onChange={({ currentTarget }) => {
              const selected = currentTarget.files?.[0]
              currentTarget.value = ''
              if (selected) void read(selected)
            }}
          />
        </div>
      </div>
      {error && <p role="alert">导入失败，{error}。原数据已保留。</p>}
      {entries.length ? (
        <>
          <Rankings entries={entries} key={date ?? 'simulated'} links={links} choose={choose} />
          <p className="ff-note">
            净额 = 主动买入额 − 主动卖出额。净占比 = 净额 ÷ 两者之和。
            {file
              ? '按文件行业分组，' + linked + ' 只可查看当前行情。'
              : '仅含模拟样本，' + (market === 'CRYPTO' ? '按资产类别分组。' : '不含 ETF。')}
          </p>
        </>
      ) : (
        <div className="ff-empty">
          <FileSpreadsheet size={26} aria-hidden="true" />
          <h3>{real ? '需要主动买卖成交额' : '当前没有模拟样本'}</h3>
          <p>
            价格和成交量无法确认成交方向。请导入有权使用的日汇总，或下载示例 CSV 体验两日行业排行。
          </p>
          <code>{flowHeader}</code>
          <code>{flowTemplate(market, true).split('\r\n')[1]}</code>
        </div>
      )}
      <details className="ff-help">
        <summary>统计口径与 CSV 格式</summary>
        <p>
          只展示样本内有方向的成交。净额反映主动买卖差额，不代表新增资金或投资收益。零成交时净占比留空。双向柱以本页行业最大绝对值为准。
        </p>
        <p>
          每次导入一个市场，按当地日期分组，加密资产用
          UTC。每只标的每天一行，使用相同统计时段和口径。金额用 {flowCurrency[market]}{' '}
          原币单位，最多两位小数。
        </p>
        <code>{flowHeader}</code>
        <p>
          填写模板中的日期和金额，删除未填行。UTF-8，最多 2 MiB、20,000
          条记录。示例文件始终标为模拟。成功导入替换本市场上一份数据，清除或刷新页面后移除，不上传，不记账。
        </p>
      </details>
    </section>
  )
}

export default function FundFlows(props: Props) {
  return <MarketFlows key={props.market} {...props} />
}
