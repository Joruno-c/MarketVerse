import { Fragment } from 'react'
import type { WorldItem } from '@marketverse/shared'
import {
  quantityText,
  supplyColumns,
  supplyFields,
  supplyRatio,
  tokenSupply,
  type SupplyFilter,
} from './supply'
import './supply.css'

export function SupplyHeaders({ filter }: { filter: SupplyFilter }) {
  return supplyColumns(filter).map((key) => <span key={key}>{supplyFields[key]}</span>)
}

// Prefer a line break after a thousands separator. A wbr inserts no
// character into selected text or the value announced by a screen reader.
function Quantity({ text }: { text: string }) {
  if (text.length < 11) return text
  return text.split(/(?<=,)/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ))
}

export function SupplyCells({ item, filter }: { item: WorldItem; filter: SupplyFilter }) {
  const supply = tokenSupply(item)
  return supplyColumns(filter).map((key) => {
    const text = quantityText(supply?.[key])
    return (
      <span key={key} title={text} aria-label={supplyFields[key] + ' ' + text}>
        <Quantity text={text} />
      </span>
    )
  })
}
function Ratio({ label, n, d }: { label: string; n: string; d: string }) {
  const value = supplyRatio(n, d)
  return (
    <div className="at-supply-ratio">
      <span>{label}</span>
      <b>{value}</b>
      <div aria-hidden="true">
        <i style={{ width: value.replace(/[<>]/g, '') }} />
      </div>
    </div>
  )
}
export function TokenSupply({ item }: { item: WorldItem }) {
  const data = tokenSupply(item)
  if (!data) return null
  const { circulating, total, max, asOf } = data
  return (
    <details className="at-supply" data-testid="token-supply">
      <summary>
        代币供应 <span>{item.symbol}</span>
      </summary>
      <small>
        CoinLore · {asOf.slice(0, 10)} {asOf.slice(11, 19)} UTC
      </small>
      <dl>
        {supplyColumns('supplyAll').map((k) => (
          <div key={k}>
            <dt>{supplyFields[k]}</dt>
            <dd>{data[k] ? <Quantity text={quantityText(data[k])} /> : '未提供'}</dd>
          </div>
        ))}
      </dl>
      {circulating && total && <Ratio label="流通量占总量" n={circulating} d={total} />}
      {total && max && <Ratio label="总量占上限" n={total} d={max} />}
      <p>
        按代币原生单位列示。数量来自目录快照，更新时间可能与报价不同。
        {!max && '未列上限不代表供应无限。'}
      </p>
    </details>
  )
}
