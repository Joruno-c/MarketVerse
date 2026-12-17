import { lazy, Suspense, useState } from 'react'
import { ArrowRight, Bot, SendHorizontal, Sparkles, Compass } from 'lucide-react'
import type { AnalysisContext } from './DottieAI'
import { cities } from './state'
import type { Quote } from '@marketverse/shared'
import {
  explain,
  matchTopic,
  mentionedQuote,
  topics,
  type Topic,
  type Context,
  type Destination,
} from './dottieGuide'
import './dottie.css'

const DottieAI = lazy(() => import('./DottieAI'))
type Props = Context & {
  rows: Quote[]
  navigate: (to: Destination, focus?: Quote) => void
  analysis: AnalysisContext
}
export default function Dottie(props: Props) {
  const [ai, choose] = useState(false)
  return (
    <div className={'dottie' + (ai ? ' ai-active' : '')} data-testid="dottie">
      <div className="dt-tabs" role="group" aria-label="Dottie 功能">
        <button aria-pressed={!ai} onClick={() => choose(false)}>
          <Compass size={16} />
          操作向导
        </button>
        <button aria-pressed={ai} onClick={() => choose(true)}>
          <Sparkles size={16} />
          AI 解读
        </button>
      </div>
      {ai ? (
        <Suspense fallback={<p>正在打开本机分析…</p>}>
          <DottieAI {...props} />
        </Suspense>
      ) : (
        <Guide {...props} />
      )}
    </div>
  )
}

function Guide(props: Props) {
  const [text, edit] = useState('')
  const [topic, setTopic] = useState<Topic | 'unknown'>()
  const { q, market, real, error, frozen, empire, navigate } = props
  const [requested, focus] = useState<string>()
  const found = props.rows.find((x) => x.id === requested)
  const reply =
    topic &&
    explain(
      topic === 'unknown' ? undefined : topic,
      found ? { ...props, q: found, frozen: false } : props,
    )
  const link = reply?.link
  const suggestions: Topic[] = empire
    ? ['replay', 'building', 'portfolio', 'privacy']
    : error || frozen
      ? ['feed', 'intraday', 'table']
      : ['start', 'chart', 'flow', 'watch', 'portfolio', 'camera']
  const next = reply?.related ?? suggestions
  return (
    <>
      <div className="dg-welcome">
        <i>
          <Bot size={27} />
        </i>
        <div>
          <strong>你好，我是 Dottie。</strong>
          <div>
            本机向导 · {empire ? '我的帝国' : cities[market][0] + (q ? ' · ' + q.symbol : '')} ·{' '}
            {real ? '真实行情' : '离线模拟'}
          </div>
        </div>
      </div>
      <div role="status" className="dg-reply">
        {reply ? (
          <>
            <b>{topic === 'unknown' ? '换个说法试试' : topic && topics[topic]}</b>
            <p>{reply.text}</p>
            {link && !requested && (
              <button type="button" onClick={() => navigate(link[0])}>
                {link[1]}
                <ArrowRight size={15} />
              </button>
            )}
            {requested &&
              (!found ? (
                <p>这只证券的报价已失效，请重新加载行情。</p>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      link && ['chart', 'intraday', 'watch'].includes(link[0]) ? link[0] : 'locate',
                      found,
                    )
                  }
                >
                  {found.symbol} ·{' '}
                  {link && ['chart', 'intraday', 'watch'].includes(link[0]) ? link[1] : '查看行情'}
                  <ArrowRight size={15} />
                </button>
              ))}
          </>
        ) : (
          <p>
            {empire
              ? '想回到第一笔持仓，看看这座城是怎么长起来的吗？'
              : error || frozen
                ? '有些报价还没有更新。我可以带你检查数据源。'
                : '想先了解今天的市场，还是走近一栋楼，看看它为什么变高了？'}
          </p>
        )}
      </div>
      <div className="dg-topics">
        {next.map((key) => (
          <button
            key={key}
            onClick={() => {
              setTopic(key)
              focus(undefined)
              edit('')
            }}
          >
            {topics[key]}
          </button>
        ))}
        {topic && (
          <button
            type="button"
            onClick={() => {
              setTopic(undefined)
              focus(undefined)
              edit('')
            }}
          >
            回到开始
          </button>
        )}
      </div>
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          const intent = matchTopic(text)
          const match =
            (!intent || ['table', 'chart', 'intraday', 'watch'].includes(intent)) &&
            mentionedQuote(text, props.rows)
          focus(match ? match.id : undefined)
          setTopic(intent ?? (match ? 'table' : 'unknown'))
          edit('')
        }}
      >
        <input
          aria-label="向 Dottie 提问"
          value={text}
          placeholder="问我怎么用 MarketVerse…"
          maxLength={120}
          onChange={(e) => edit(e.target.value)}
        />
        <button type="submit" aria-label="提问" disabled={!text.trim()}>
          <SendHorizontal size={17} />
        </button>
      </form>
      <small>本机匹配操作指南，不联网、不记录问题。请勿输入密码或密钥。</small>
    </>
  )
}
