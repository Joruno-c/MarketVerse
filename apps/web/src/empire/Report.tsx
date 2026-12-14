import { PieChart, Pie, Cell } from 'recharts'
import {
  compareTimestamps,
  concentration,
  type Portfolio,
  type Summary,
} from '@marketverse/portfolio-engine'
import { Modal } from '../Controls'
import { sign } from '../state'
import { assetLabel, dollars, names } from './model'
export const palette = [
  '#569bff',
  '#70d6cc',
  '#b598ff',
  '#fdb56c',
  '#f87597',
  '#4ebadf',
  '#90cc8f',
  '#9dadca',
]
export function breakdown(s: Summary) {
  const slices = s.holdings.map((h) => ({
    id: h.quote.id,
    name: assetLabel(h.quote.id, h.quote.symbol),
    value: h.value,
  }))
  if (s.cash > 0) slices.push({ id: 'cash', name: '现金', value: s.cash })
  return slices.map((t, i) => ({
    ...t,
    fill: palette[i % palette.length],
    percent: (s.total ? (t.value / s.total) * 100 : 0).toFixed(1) + '%',
  }))
}
export function Report({
  p,
  s,
  label,
  close,
  replayDividend,
}: {
  p: Portfolio
  s?: Summary
  label: string
  close: () => void
  replayDividend: (id: string) => void
}) {
  const slices = s ? breakdown(s) : []
  const risk = s ? concentration(s) : undefined
  const largest = slices.filter((v) => v.id !== 'cash').sort((a, b) => b.value - a.value)[0]
  const labels = new Map(p.instruments?.map((i) => [i.id, assetLabel(i.id, i.symbol)]))
  return (
    <Modal title={s ? '组合报告 · USD' : '交易流水'} close={close} wide>
      {s ? (
        <>
          <div className="summary">
            <div>
              总资产<strong>{dollars(s.total)}</strong>
            </div>
            <div>
              累计投资损益
              <strong data-testid="profit" className={sign(s.profit)}>
                {dollars(s.profit)}
              </strong>
            </div>
          </div>
          <div className="report-body">
            <div className="allocation">
              {s.total > 0 && (
                <PieChart width={160} height={160}>
                  <Pie
                    data={slices}
                    dataKey="value"
                    innerRadius={50}
                    outerRadius={75}
                    startAngle={90}
                    endAngle={-270}
                    stroke="#101929"
                    isAnimationActive={false}
                  >
                    {slices.map((r) => (
                      <Cell key={r.id} fill={r.fill} />
                    ))}
                  </Pie>
                </PieChart>
              )}
              <div className="weights">
                {slices.map((r) => (
                  <div key={r.id}>
                    <i style={{ background: r.fill }} />
                    {r.name}
                    <span>{r.percent}</span>
                  </div>
                ))}
              </div>
            </div>
            <dl className="stats">
              {(
                [
                  ['累计投入', s.contributions],
                  ['累计转出', s.withdrawals],
                  ['已实现价差', s.realized],
                  ['未实现价差', s.unrealized],
                  ['汇率损益', s.fx],
                  ['股息', s.dividends],
                  ['费用', s.fees],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{dollars(v)}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p>
            持仓调整按成本计入资金流。累计投资损益等于总资产减去投入再加转出，已扣除费用。{label}。
          </p>
        </>
      ) : (
        <p>缺少完整报价或汇率，暂不计算组合总额和损益。</p>
      )}
      {risk?.symbol && (
        <p>
          持仓集中度（不含现金） · 最大持仓 {largest?.name ?? risk.symbol} 占{' '}
          {risk.largest.toFixed(1)}%，前三大合计 {risk.top3.toFixed(1)}%，赫芬达尔指数{' '}
          {risk.hhi.toFixed(0)} / 10000。
        </p>
      )}
      <h3>交易流水 · {p.transactions.length}</h3>
      <div className="ledger">
        <table>
          <thead>
            <tr>
              {['本地时间', '类型', '资产', '数量', '单价 / 金额', '费用', '币种', '兑美元'].map(
                (h) => (
                  <th key={h}>{h}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {p.transactions
              .slice()
              .reverse()
              .sort((a, b) => compareTimestamps(b.timestamp, a.timestamp))
              .map((t) => (
                <tr key={t.id}>
                  <td>{new Date(t.timestamp).toLocaleString('zh-CN', { hour12: false })}</td>
                  <td>
                    {t.split ? (t.split.mode === 'demo' ? '模拟拆股' : '拆股') : names[t.type]}
                  </td>
                  <td>
                    {(t.assetId && labels.get(t.assetId)) ||
                      t.assetId?.split(':')[2] ||
                      (t.type === 'dividend' ? '未关联' : '现金')}
                    {t.type === 'dividend' && t.assetId && (
                      <button
                        type="button"
                        className="dividend-jump"
                        data-testid="dividend-jump"
                        onClick={() => replayDividend(t.id)}
                      >
                        定位分红
                      </button>
                    )}
                  </td>
                  <td>
                    {t.split
                      ? '1 拆 ' + t.split.factor + (t.split.quantityAdjusted ? '（已调整）' : '')
                      : t.assetId && t.type !== 'dividend'
                        ? t.quantity
                        : '—'}
                  </td>
                  <td>{t.split ? '编号 ' + t.split.id : t.price}</td>
                  <td>{t.split ? '—' : t.fee}</td>
                  <td>{t.currency}</td>
                  <td>{t.split ? '—' : t.fxRate}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </Modal>
  )
}
