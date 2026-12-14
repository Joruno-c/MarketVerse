import { quoteDate } from '../world/quoteDate'
import { useMemo, useState, type FormEvent } from 'react'
import { useUniverseQuotes } from '../world/assets'
import type { Offer } from '../corporate/data'
import { ReceiptSelector, verifyCredit } from '../corporate/Receipt'
import {
  defaultThresholds,
  type Portfolio,
  type Holding,
  type Operation,
  type Transaction,
} from '@marketverse/portfolio-engine'
import type { Quote, Currency, FxRates } from '@marketverse/shared'
import { Modal } from '../Controls'
import { assetLabel, names, transaction, newCity, plain } from './model'

export type EditMode = 'new' | 'rename' | 'levels' | 'add' | 'edit' | 'remove' | 'record'
export type EditorState = {
  mode: EditMode
  id?: string
  dividendSource?: string
  notice?: Offer
  staged?: boolean
}
const titles = {
  new: '新建城市',
  rename: '城市名称',
  levels: '建筑等级',
  add: '添加持仓',
  edit: '编辑持仓',
  remove: '移除持仓',
  record: '记录交易',
}
type Props = {
  independentOnly?: boolean
  conflict?: boolean
  editor: EditorState
  data: Quote[]
  rates: FxRates
  real: boolean
  p: Portfolio
  holdings: Holding[]
  close: () => void
  save: (p: Portfolio, focus?: string) => Promise<void>
}
export function localTime(now = new Date()) {
  return new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 23)
}
export function instant(stamp: string) {
  const d = new Date(stamp)
  // A native datetime-local picker has no offset. Refuse gaps and overlaps
  // instead of posting a silent DST correction to the user's audit trail.
  if (!Number.isFinite(+d) || localTime(d) !== new Date(stamp + 'Z').toISOString().slice(0, 23))
    throw new Error('该本地时间不存在，请核对日期和时区。')
  const offset = new Date(+d + 86400000).getTimezoneOffset() - d.getTimezoneOffset()
  if (offset > 0 && localTime(new Date(+d + offset * 60000)) === localTime(d))
    throw new Error('该本地时间对应两个时刻，请用带时区的 CSV 录入。')
  return d.toISOString()
}
export function Editor({
  editor: { mode, id, dividendSource, notice, staged },
  independentOnly = false,
  conflict = false,
  data,
  rates,
  real,
  p,
  holdings,
  close,
  save,
}: Props) {
  const choices =
    mode === 'add' ? data.filter((q) => !holdings.some((h) => h.quote.id === q.id)) : data
  const first =
    id || dividendSource ? choices.find((q) => q.id === (dividendSource ?? id)) : choices[0]
  const h = holdings.find((h) => h.quote.id === id)
  const [name, setName] = useState(mode === 'new' ? '' : p.name)
  const [separate, setSeparate] = useState(independentOnly)
  const [freshName, rename] = useState('')
  const [cash, setCash] = useState('0')
  const [op, setOp] = useState<Operation>(
    dividendSource ? 'dividend' : mode === 'record' ? (first ? 'buy' : 'deposit') : 'set',
  )
  const [payer, choosePayer] = useState(dividendSource ?? '')
  const [offer, chooseOffer] = useState(notice)
  const [confirmed, confirm] = useState(false)
  const universe = useUniverseQuotes()
  const sources = useMemo(() => {
    if (op !== 'dividend') return []
    const owned = new Set(
      p.transactions
        .filter((t) => t.type === 'buy' || (t.type === 'set' && /[1-9]/.test(t.quantity)))
        .map((t) => t.assetId),
    )
    const all = new Map([...universe, ...data].map((q) => [q.id, q]))
    return Array.from(all.values()).filter(
      (q) => owned.has(q.id) && (q.kind === 'stock' || q.kind === 'etf'),
    )
  }, [op, p, universe, data])
  const [assetId, setAsset] = useState(first?.id)
  const asset = choices.find((q) => q.id === assetId)
  const [qty, setQty] = useState(h?.quantity || '1')
  const [price, setPrice] = useState(
    dividendSource
      ? ''
      : h?.avgPrice || (first && Number.isFinite(first.price) ? plain(first.price) : ''),
  )
  const [fee, setFee] = useState('0')
  const [currency, setCurrency] = useState<Currency>(first?.currency ?? 'USD')
  const initialRate = rates[first?.currency ?? 'USD']
  const [rate, setRate] = useState(
    h?.avgFx || (Number.isFinite(initialRate) ? plain(initialRate) : ''),
  )
  const [stamp, setStamp] = useState(localTime)
  const [levels, setLevels] = useState(p.thresholds.map(String))
  const [error, fail] = useState('')
  const [busy, lock] = useState(false)
  const shares =
    ['set', 'buy', 'sell'].includes(op) && ['add', 'edit', 'remove', 'record'].includes(mode)
  const unavailable = shares && !asset
  function changeCurrency(c: Currency) {
    setCurrency(c)
    setRate(Number.isFinite(rates[c]) ? plain(rates[c]) : '')
  }
  function changeAsset(q: Quote) {
    setAsset(q.id)
    setPrice(Number.isFinite(q.price) ? plain(q.price) : '')
    changeCurrency(q.currency)
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || unavailable) return
    lock(true)
    try {
      if (mode === 'new') {
        const fresh = newCity(name, cash)
        if (fresh.transactions[0]) fresh.transactions[0].timestamp = instant(stamp)
        await save(fresh)
      } else if (mode === 'rename') await save({ ...p, name: name.trim() })
      else if (mode === 'levels') await save({ ...p, thresholds: levels.map(Number) })
      else {
        const row: Transaction = {
          ...transaction(op, price, shares ? asset : undefined, shares ? qty : '1', rate),
          currency,
          fxRate: rate,
        }
        if (mode === 'remove') row.quantity = '0'
        if (op === 'dividend' && payer) row.assetId = payer
        if (op === 'buy' || op === 'sell') row.fee = fee
        if (mode === 'record' || mode === 'add' || separate) row.timestamp = instant(stamp)
        if (offer) row.id = verifyCredit(offer, row, p.transactions, confirmed)
        const dest = separate ? newCity(freshName, '0') : p
        const copy = { ...dest, transactions: [...dest.transactions, row] }
        await save(copy, mode === 'remove' ? '' : (row.assetId ?? 'cash'))
      }
      close()
    } catch (err) {
      fail(err instanceof Error ? err.message : '无法保存，请检查输入。')
      lock(false)
    }
  }
  const number = { required: true, type: 'number', min: '0', step: 'any' } as const
  return (
    <Modal title={titles[mode]} close={close}>
      <form className="editor" onSubmit={submit}>
        {staged && (
          <>
            <label>
              记入城市
              <select
                data-testid="world-destination"
                value={separate ? 'new' : 'current'}
                onChange={(e) => setSeparate(e.target.value === 'new')}
              >
                <option value="current" disabled={independentOnly}>
                  {p.name} · {h ? '更新已有持仓' : '新增持仓'}
                </option>
                <option value="new">新建独立城市</option>
              </select>
            </label>
            {independentOnly && (
              <p>
                {conflict
                  ? '相同代码的证券识别号或代币符号与历史持仓不符。请核验资料，或改用独立城市记录。'
                  : '本城有待核对的价格或拆股口径，请使用独立城市。'}
              </p>
            )}
            {separate && (
              <label>
                城市名称
                <input
                  data-testid="world-city-name"
                  required
                  maxLength={32}
                  value={freshName}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
            )}
          </>
        )}
        {mode === 'new' || mode === 'rename' ? (
          <>
            <label>
              城市名称
              <input
                data-testid="city-name"
                required
                maxLength={32}
                placeholder="为城市起个名字"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {mode === 'new' && (
              <label>
                初始现金（USD）
                <input
                  data-testid="initial-cash"
                  {...number}
                  value={cash}
                  onChange={(e) => setCash(e.target.value)}
                />
              </label>
            )}
          </>
        ) : mode === 'levels' ? (
          <>
            <p>
              每座城市按固定的美元价值门槛和档内对数曲线计算楼高。填写进入各档的最低价值，不影响持仓与损益。
            </p>
            <div className="pairs">
              {levels.map((v, i) => (
                <label key={i}>
                  Lv.{i + 2}
                  <input
                    {...number}
                    min="0.01"
                    step=".01"
                    value={v}
                    onChange={(e) =>
                      setLevels(levels.map((n, j) => (i === j ? e.target.value : n)))
                    }
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              className="outline-btn"
              onClick={() => setLevels(defaultThresholds.map(String))}
            >
              恢复默认门槛
            </button>
          </>
        ) : unavailable ? (
          <p role="alert">该资产的报价或汇率暂不可用。请等待行情恢复，或取消后重新选择资产。</p>
        ) : mode === 'remove' ? (
          <p>
            从城市中移除 {assetLabel(asset!.id, asset!.symbol)} 的全部 {qty}{' '}
            份持仓？该操作按成本记录资产转出，保留历史记录，现金不变。
          </p>
        ) : (
          <>
            {mode === 'record' && (
              <label>
                流水类型
                <select
                  data-testid="operation"
                  value={op}
                  onChange={(e) => {
                    const next = e.target.value as Operation
                    setOp(next)
                    choosePayer('')
                    chooseOffer(undefined)
                    confirm(false)
                    setFee('0')
                    setQty('1')
                    if (next === 'buy' || next === 'sell') changeAsset(asset ?? choices[0])
                    else {
                      changeCurrency('USD')
                      setPrice('')
                    }
                  }}
                >
                  {(Object.keys(names) as Operation[])
                    .filter(
                      (k) =>
                        k !== 'set' &&
                        k !== 'split' &&
                        (choices.length || !['buy', 'sell'].includes(k)),
                    )
                    .map((k) => (
                      <option value={k} key={k}>
                        {names[k]}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {op === 'dividend' && (
              <>
                <label>
                  分红来源
                  <select
                    data-testid="dividend-source"
                    value={payer}
                    onChange={(e) => {
                      const id = e.target.value
                      choosePayer(id)
                      chooseOffer(undefined)
                      confirm(false)
                      setPrice('')
                      const c = sources.find((q) => q.id === id)?.currency
                      changeCurrency(c ?? 'USD')
                    }}
                  >
                    <option value="">不关联资产 · 仅记现金股息</option>
                    {sources.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.symbol} · {q.name}
                        {holdings.some((h) => h.quote.id === q.id) ? '' : '（已清仓）'}
                      </option>
                    ))}
                  </select>
                </label>
                <ReceiptSelector
                  payer={payer}
                  sourceName={data.find((q) => q.id === payer)?.source}
                  rows={p.transactions}
                  offer={offer}
                  confirmed={confirmed}
                  confirm={confirm}
                  select={(n) => {
                    chooseOffer(n)
                    confirm(false)
                    setPrice('')
                  }}
                />
                <p className="dividend-note">
                  只填写已到账的股息总额，按实际收款币种和入账汇率记录。预计分红请等到账后再填。
                </p>
              </>
            )}
            {shares ? (
              <label>
                资产
                <select
                  data-testid="asset"
                  disabled={mode === 'edit' || staged}
                  value={assetId}
                  onChange={(e) => changeAsset(data.find((q) => q.id === e.target.value)!)}
                >
                  {choices.map((q) => (
                    <option value={q.id} key={q.id}>
                      {assetLabel(q.id, q.symbol)} · {q.name} ({q.currency})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                币种
                <select
                  value={currency}
                  onChange={(e) => changeCurrency(e.target.value as Currency)}
                >
                  {(Object.keys(rates) as Currency[])
                    .filter((c) => op === 'dividend' || (Number.isFinite(rates[c]) && rates[c] > 0))
                    .map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                </select>
              </label>
            )}
            <div className={shares ? 'pairs' : ''}>
              {shares && (
                <label>
                  {op === 'set' ? '持仓数量' : '交易数量'}
                  <input
                    data-testid="quantity"
                    {...number}
                    min="0.000000000001"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                  />
                </label>
              )}
              <label>
                {shares
                  ? op === 'set'
                    ? '平均成本'
                    : '成交单价'
                  : op === 'dividend'
                    ? '已到账总额'
                    : '金额'}
                （{currency}）
                <input
                  data-testid="price"
                  {...number}
                  min="0.000000000001"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </label>
            </div>
            {['buy', 'sell'].includes(op) && (
              <label>
                手续费（{currency}）
                <input
                  data-testid="fee"
                  {...number}
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                />
              </label>
            )}
            {currency !== 'USD' && (
              <label>
                汇率（每 1 {currency} 对应 USD）
                <input
                  {...number}
                  min="0.000000000001"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                />
              </label>
            )}
            {mode === 'record' ? (
              <>
                <p>流水按时间记账，现金统一以美元结算。仅作本地记录，无法下单。</p>
              </>
            ) : (
              <p>
                {!separate && holdings.some((h) => h.quote.id === assetId)
                  ? '将替换现有的持仓数量和平均成本。'
                  : '按成本录入已有持仓。'}
                成本差额记为外部资金流，现金不变。买卖请用“记录交易”。
              </p>
            )}
            {real &&
              shares &&
              asset &&
              (!Number.isFinite(asset.price) || !Number.isFinite(rates[asset.currency])) && (
                <p className="quote-ref">
                  未取得完整报价或汇率。请按实际凭证填写成本与入账汇率。保存后可回放账面成本，当前估值须等完整行情。
                </p>
              )}
            {real && shares && asset && Number.isFinite(asset.price) && (
              <p className="quote-ref">
                {asset.source} · {quoteDate(asset) && quoteDate(asset) + ' · '}
                {asset.mode === 'delayed' ? '延时' : '实时'}参考价 {plain(asset.price)}{' '}
                {asset.currency}。请按实际成交记录填写成本
                {currency !== 'USD' ? '和交易汇率' : ''}。
              </p>
            )}
          </>
        )}
        {(mode === 'record' ||
          mode === 'add' ||
          separate ||
          (mode === 'new' && Number(cash) > 0)) && (
          <label>
            {mode === 'new'
              ? '初始入金时间（本地）'
              : mode === 'add'
                ? '持仓录入时间（本地）'
                : '本地时间'}
            <input
              required
              data-testid="event-time"
              type="datetime-local"
              step="0.001"
              value={stamp}
              onChange={(e) => setStamp(e.target.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="outline-btn" onClick={close}>
            取消
          </button>
          <button
            type="submit"
            disabled={busy || unavailable || (!!offer && !confirmed)}
            className="primary"
            data-testid="save"
          >
            {mode === 'remove' ? '确认移除' : op === 'dividend' ? '确认股息到账' : '保存'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
