import { useDirectoryBatch } from './useDirectoryBatch'
import { FileText, X } from 'lucide-react'
import type { FilingCapitalReport, WorldItem } from '@marketverse/shared'
import { filingPayload } from './data'
import { filingIndex, secIndex } from './filingReport'

export function useFilings(
  cursor: number | undefined,
  lookup: ReadonlyMap<string, WorldItem>,
  automatic = false,
) {
  const batch = useDirectoryBatch(
    cursor ? 'US/' + cursor : undefined,
    async (signal) => {
      if (!cursor) throw new Error('请先加载美股目录')
      const data = await filingPayload(cursor, signal)
      signal.throwIfAborted()
      const reports = filingIndex(data, cursor, lookup)
      let different = 0
      for (const row of reports.values()) if (row.issued !== row.outstanding) different++
      return { reports, different }
    },
    automatic,
  )
  if (!batch) return
  return { ...batch, reports: batch.value?.reports, different: batch.value?.different }
}
export type FilingControl = NonNullable<ReturnType<typeof useFilings>>

function FilingData({ row }: { row: FilingCapitalReport }) {
  return (
    <>
      <p>
        <b>{row.issuer}</b>
        <br />
        {row.form} · {row.filed} 申报 · {row.quarter.toUpperCase()} 申报批次
      </p>
      <ol>
        <li>
          <div>
            <span>已发行</span>
            <b>{row.issued.toLocaleString('en-US')} 股</b>
          </div>
        </li>
        <li>
          <div>
            <span>发行在外</span>
            <b>{row.outstanding.toLocaleString('en-US')} 股</b>
          </div>
        </li>
      </ol>
      <p>
        报告期末约在 {row.periodMonth}
        ，数据源将日期归到月末。发行在外股数与可交易的流通股数口径不同。这两项只用于查阅，不参与换手率或估值。
      </p>
      <p>
        <a href={secIndex(row)} target="_blank" rel="noreferrer">
          核对 SEC 申报原文
        </a>{' '}
        ·{' '}
        <a
          href="https://huggingface.co/datasets/CyberMax-tools/figurewell-sec-xbrl-financials"
          target="_blank"
          rel="noreferrer"
        >
          Figurewell 汇编
        </a>
      </p>
    </>
  )
}

export function FilingPanel({ id, control }: { id: string; control: FilingControl }) {
  const { reports, error, load, loading, close } = control
  const row = reports?.get(id)
  if (!loading && !error && !reports)
    return (
      <div className="at-cal-launch">
        <button className="at-history" data-testid="filing-open" onClick={load}>
          <FileText size={15} />
          开启财报股本
        </button>
        <p>首次约 12 MB，读取本批美股的已发行和发行在外股数。切换市场后关闭。</p>
      </div>
    )
  return (
    <section className="at-calendar" aria-label="美股财报股本" data-testid="filing-panel">
      <div className="at-cal-heading">
        <FileText size={16} />
        <strong>财报股本</strong>
        <span>报告期末 · 普通股</span>
        <button title="关闭财报股本" onClick={close}>
          <X size={17} />
        </button>
      </div>
      {loading ? (
        <p role="status">正在读取公开财报，首次加载可能需要一些时间…</p>
      ) : error ? (
        <>
          <p role="status">{error}</p>
          <button className="at-history" data-testid="filing-retry" onClick={load}>
            重试
          </button>
        </>
      ) : row ? (
        <FilingData row={row} />
      ) : (
        <p role="status">本批财报中未找到身份和两项股数均可核实的记录。</p>
      )}
    </section>
  )
}
