import { useState } from 'react'
import { useEarnings, type EarningsRecord } from './useEarnings'
import './earnings.css'

const zones = { US: '纽约', HK: '香港', CN: '上海' }

export function EarningsNote({ id, market }: { id: string; market: EarningsRecord['market'] }) {
  const { item, active, error, save } = useEarnings(id)
  const [message, setMessage] = useState('')
  const problem =
    error || (item && item.market !== market ? '记录与当前市场不匹配，已保留原始数据。' : '')
  return (
    <details className="earnings-note" data-testid="earnings">
      <summary>
        本机财报记录
        <small>
          {problem
            ? '无法读取'
            : item
              ? (active ? '已到提醒日 · ' : '待提醒 · ') + item.day
              : '添加日期'}
        </small>
      </summary>
      {problem ? (
        <p role="alert">{problem}</p>
      ) : (
        <>
          <p>
            按{zones[market]}
            当地日期记录。当天起，选中这栋楼可在楼牌上查看提醒。日期由你填写，仅存本机，未联网核实。
          </p>
          <form
            key={JSON.stringify(item)}
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault()
              const fields = new FormData(e.currentTarget)
              const failure = save({
                version: 1,
                id,
                market,
                day: String(fields.get('day')),
                source: String(fields.get('source')),
              })
              setMessage(failure || '已保存到本机。')
            }}
            onChange={() => setMessage('')}
          >
            <label>
              财报日期
              <input
                type="date"
                name="day"
                min="1900-01-01"
                max="2099-12-31"
                required
                defaultValue={item?.day}
              />
            </label>
            <label>
              来源说明
              <input
                type="text"
                name="source"
                maxLength={96}
                required
                spellCheck={false}
                placeholder="例如，公司投资者关系日历"
                defaultValue={item?.source}
              />
            </label>
            <div>
              <button type="submit">{item ? '更新记录' : '保存记录'}</button>
              {item && (
                <button type="button" onClick={() => setMessage(save() || '已删除本机记录。')}>
                  删除记录
                </button>
              )}
            </div>
          </form>
          {message && <p role="status">{message}</p>}
        </>
      )}
    </details>
  )
}
