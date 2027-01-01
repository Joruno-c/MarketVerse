import { DottieMark } from '../DottieMark'
import { useState } from 'react'
import { referenceCode } from '@marketverse/market-engine'
import { ArrowRight, Landmark, SendHorizontal } from 'lucide-react'
import { Modal } from '../Controls'
import { landmarkGuide, type LandmarkGuide } from '../landmarkGuide'
import { matchTopic } from '../dottieGuide'
import { buildingQuestion } from '../buildingQuestion'
import type { LandmarkPoint } from '../marketReturn'
import { phoneBuild } from '../phone/runtime'
import { rankDate, rankLanding } from './landmarkRank'
import './LandmarkDottie.css'

type Venue = keyof typeof rankDate
export type Stop = {
  name: string
  symbol: string
  id: string
  rank: number
  companies: boolean
  amount: string
  height: number
  title: string
  origin: string
  story: string
  site: boolean
  canLookup: boolean
  choice: boolean
  model: boolean
  neighborhood?: { page: number; size: number; cross: boolean }
}
type Move =
  'gallery' | 'help' | 'origin' | 'scale' | 'price' | 'camera' | 'filter' | 'advice' | 'unknown'
type Edition = LandmarkPoint['edition']
type Command = 'gallery' | 'inspect' | 'focus' | 'lookup' | 'neighbors' | 'model' | 'compare'
type Answer = {
  edition?: Edition
  heading: string
  text: string
  command?: Command
  visit?: LandmarkGuide['choices']
}
type Props = {
  counts: Record<Edition, number>
  pickEdition: (value: Edition) => void
  close: () => void
  market: Venue
  current?: Stop
  jump: (id: string, market: Venue) => void
  act: (action: Command) => void
}
const prompts = [
  ['origin', '这栋楼的原型'],
  ['scale', '楼高和排名'],
  ['price', '查实际股价'],
  ['camera', '移动镜头'],
  ['gallery', '按楼找公司'],
  ['filter', '搜索与筛选'],
] as const
const commands = {
  gallery: '打开建筑图册',
  inspect: '打开建筑图鉴',
  focus: '聚焦这栋楼',
  lookup: '去真实行情表',
  neighbors: '带我回到所在街区',
  model: '等高看造型',
  compare: '恢复市值楼高',
}
const names = { US: '美股', CN: 'A 股', HK: '港股' }

// Use the on-screen counter and rank. No account, quote endpoint or
// stored question is needed to explain this historical directory.
function explain(move: Move, q?: Stop): Answer {
  if (move === 'advice')
    return {
      heading: '这是历史街区',
      text: '榜单只说明快照当时的相对规模，不能预测涨跌。我可以帮你查找建筑和行情入口，不提供买卖建议。',
    }
  if (move === 'gallery' && q)
    return {
      heading: '按楼找公司',
      text: '图册沿用当前市场和筛选。点放大镜搜公司、代码、建筑原型或 #排名，清空回到原页。也可以问我「六角大楼是哪家公司？」每页最多六栋。点图回到对应街区并打开图鉴，再按需查行情。缩略图楼高统一，市值大小要回街区看。',
      command: 'gallery',
    }
  if (move === 'camera')
    return {
      heading: '换一个角度',
      text:
        '在街区用方向键、WASD 或鼠标拖动来平移，按住 Shift 拖动可旋转。触屏用单指旋转，双指缩放。' +
        (q?.model
          ? '当前单独看造型，点「看市值」回到原来的比例。'
          : '选楼后邻楼淡至一半，点「重置视角」恢复。'),
      command: q?.model ? 'compare' : q ? 'focus' : undefined,
    }
  if (move === 'filter' || !q)
    return {
      heading: '找一家公司',
      text: '切换到相应市场，再按公司名称、代码、建筑或城市搜索。输入 #25 可直达第 25 名。在「全部造型」中选「双造型」，就能找到可切换实景取材和业务意象的楼。选「单造型」可看只有一种设计的楼。没有结果时先清空筛选。',
    }
  switch (move) {
    case 'origin':
      return {
        heading: q.name + ' · ' + q.title,
        text:
          (q.site ? '取材于' + q.origin + '。' : '当前是业务意象。') +
          q.story +
          (q.choice ? ' 在图鉴里还能切换另一种造型。' : ''),
        command: 'inspect',
      }
    case 'scale':
      return {
        heading: q.symbol + ' · ' + (q.companies ? '公司' : '挂牌') + '第 ' + q.rank + ' 名',
        text:
          '快照总市值为 ' +
          q.amount +
          '，街区里的相对高度是 ' +
          q.height.toFixed(2) +
          '。楼高按同市场市值做非线性缩放。' +
          (q.model
            ? '目前在看等高模型，屏幕上的高度不反映市值。'
            : '选「等高看造型」可单独看清立面，再点「看市值」切回原比例。') +
          '按公司只取该市场排名最高的股类，按挂牌会分别列出，请勿相加。',
        command: q.model ? 'compare' : 'model',
      }
    case 'price':
      return q.canLookup
        ? {
            heading: '核对 ' + q.symbol + ' 的股价',
            text:
              '这里展示历史市值。点下方按钮会联网并定位同一挂牌。' +
              (phoneBuild
                ? '点「查报价」才会请求公开日线。'
                : '再看价格、来源和时间，缺价时可点「查报价」。') +
              '通过「返回市值 500」回到当前街区。',
            command: 'lookup',
          }
        : referenceCode(q.id) === 'us' + q.symbol
          ? {
              heading: q.symbol + ' · 只读挂牌',
              text: '在图鉴里点「查挂牌参考价」，就能核对同一只证券的美元报价和日期。盘中数据会单独标明。这里的价格不会计入投资组合。',
              command: 'inspect',
            }
          : {
              heading: '这条记录只供参观',
              text: '该挂牌未接入单股查询。不会用另一股类、同名公司或历史市值代替最新股价。',
              command: 'inspect',
            }
    case 'unknown':
      return {
        heading: '还没找到匹配项',
        text: '可以问「干诺道中 50 号是哪家公司的楼」，也能输入公司名或完整代码，或问我怎么看楼高、查股价、移动视角。',
      }
    default:
      return {
        heading: q.title,
        text: q.site
          ? '取材于' + q.origin + '。想知道它为何这样设计，或是去看另一家公司？'
          : '这栋楼从公司业务取材。想了解它的造型、查股价，或去另一家公司的街区？',
        command: 'inspect',
      }
  }
}
function editionFilter(text: string): Edition | undefined {
  const target = text
    .replace(
      /^(?:请问|请|麻烦|帮我|我想|给我|带我|怎么|怎样|如何|哪里|能否|可以|只|筛选|找出|显示|查看|看|找|切换到|选|打开|恢复|返回|回到)+/,
      '',
    )
    .replace(/[吗呢吧?。!]+$/, '')
  if (/^(?:全部造型|所有造型|全部建筑|所有大楼|清空筛选|取消筛选|重置筛选)$/.test(target))
    return 'all'
  const form = target
    .replace(/^(?:有哪些|哪些)(?:大楼|楼|公司|建筑)?(?:可以|可|能够|能|支持|只有|有|是)?/, '')
    .replace(/(?:有哪些|在哪|怎么选)$/, '')
    .replace(/的?(?:大楼|楼|公司|建筑|列表)$/, '')
  if (/^(?:切换造型|换造型|两种造型|双造型)$/.test(form)) return 'both'
  if (/^(?:单造型|一种造型)$/.test(form)) return 'single'
}

function ask(raw: string, q?: Stop): Answer {
  const topic = matchTopic(raw)
  if (topic === 'safety') return explain('advice', q)
  const text = raw.normalize('NFKC').replace(/\s/g, '')
  if (
    /不要|别(?:带|打|开|看|帮|找|去|查|跳|切|给|选|显示|让|再)|不用|不需要|不想|除(?:去|了)|并非|不是|排除|不看|不去|不开|不切换/.test(
      text,
    )
  )
    return {
      heading: '请只说要看的那一栋',
      text: '我会保留当前视角。请再给我一个公司名称或股票代码。',
    }
  if (
    /^(?:请|能否|可以|我想|如何|怎么)?(?:帮我|带我)?(?:看一下|查看|看看?|回到|返回|回|去|定位到)?(?:(?:这栋楼|它|这家公司)的?)?(?:所在街区|原街区|周围的楼|旁边的楼|邻楼|附近排名|邻近排名|相邻排名|附近的公司|周围的公司|邻居)(?:有谁|有哪些|是谁|吗|呢|在哪)?[?。!]*$/.test(
      text,
    )
  ) {
    const area = q?.neighborhood
    if (!area || !q)
      return {
        heading: '看附近排名',
        text: '搜到一家公司后，可在结果下方看同一筛选范围内的附近排名。也可以点「重置视角」看整个街区。',
      }
    return {
      heading: q.symbol + ' · 第 ' + (area.page + 1) + ' 街区',
      text:
        '点下方按钮会清除搜索，保留市场、行业、造型和排名口径。' +
        (area.cross ? '跨排名抽样可能跳过这家公司，将切换到 ' + area.size + ' 栋一组。' : '') +
        '镜头会对准这栋楼，附近的楼会半透明。',
      command: 'neighbors',
    }
  }
  // A plain request applies to this model. Named issuers and negations
  // must still go through the regular building resolver.
  if (
    /^(?:请问|请|我想|怎么|怎样|如何|可以|帮我|带我|把|切换到|切到|打开|看看?|看清|查看|放大|单独|只){0,5}(?:(?:这栋楼?|这座楼?|当前建筑|当前公司|它)的?)?(?:等高(?:模型|展示|看造型)?|统一楼高(?:看造型)?|看造型|造型模式|单栋模型)(?:怎么用|怎么开|吗|呢)?[?。!]*$/.test(
      text,
    )
  ) {
    if (!q) return explain('filter')
    return {
      heading: q.symbol + ' · 等高看造型',
      text:
        (q.model ? '已经切到等高模型。' : '打开后只显示这栋建筑。') +
        '可以放大、旋转，或切换日夜查看细节。等高模型只用来看造型，市值和排名不会改变。点「看市值」回到原比例。',
      command: q.model ? 'compare' : 'model',
    }
  }
  if (
    /^(?:请|帮我|怎么|如何|我想)?(?:恢复|切回|回到|返回)(?:按)?(?:市值(?:比例|楼高|模式)?|原比例|真实楼高)(?:吗|呢)?[?。!]*$/.test(
      text,
    )
  ) {
    if (!q) return explain('filter')
    return q.model
      ? explain('scale', q)
      : { heading: q.symbol + ' · 市值比例', text: '当前楼高已按同市场的市值缩放。' }
  }
  // Keep named issuers and cross-market questions in the normal lookup.
  if (
    /^(?:请问|请|我想|怎样|如何|怎么|帮我|带我|能否|可以|打开|去|查看|看一下|看看?|使用){0,6}(?:(?:建筑|街区|公司|大楼)?图册|按(?:楼|建筑|外观)找公司|看图找公司|按图找楼)(?:怎么用|在哪里|在哪|怎么打开|吗|呢)?[?。!]*$/.test(
      text,
    )
  )
    return explain('gallery', q)
  // Only an explicit directory question can offer a filter. Keep a named
  // company, its single-model status and its own guide separate.
  const edition = editionFilter(text)
  if (edition)
    return {
      heading: { both: '同一家公司，两种设计', single: '只有一种设计的楼', all: '回到完整榜单' }[
        edition
      ],
      text:
        (edition === 'both'
          ? '在图鉴里切换「实景取材」和「业务意象」，比较同一家公司的两种造型。'
          : edition === 'single'
            ? '这些楼采用实景取材，图鉴里没有第二种造型。'
            : '将显示当前市场的全部建筑。') +
        '点下方按钮会清空搜索和行业筛选，保留市场与原始排名。',
      edition,
    }
  const hit = landmarkGuide(raw)
  if (hit && buildingQuestion(raw)) {
    if (q && hit.choices.length === 1 && hit.choices[0].id === q.id) {
      return { heading: q.name + ' · ' + q.symbol, text: hit.text, command: 'inspect' }
    }
    return { heading: '按原型找公司', text: hit.text, visit: hit.choices }
  }
  if (hit && (!q || hit.choices.length !== 1 || hit.choices[0].id !== q.id)) {
    const price = /股价|实时|价格|行情|报价|多少钱/.test(text)
    return {
      heading: '市值 500 · 查找建筑',
      text: hit.text + (price && hit.choices.length ? ' 选中后可检查是否支持单股查询。' : ''),
      visit: hit.choices,
    }
  }
  if (!hit && /[a-z]{2,}|\d{3,}/i.test(text.replace(/wasd|shift|500|3d/gi, '')))
    return explain('unknown', q)
  if (topic === 'closeup') {
    // A camera question about an unknown company must not silently attach
    // to the selected building. Strip only ordinary viewing vocabulary.
    const subject = text.replace(
      /请问|请|我想|能否|可以|怎么|怎样|如何|帮我|带我|把|放大|打开|查看|看清|看看?|这座|这栋楼?|当前|选中|建筑|模型|大楼|的|楼体标识|楼体|切换到|切到|在?手机上|图鉴里|一下|楼顶|屋顶|基座|特写|细节|不清|在哪|吗|呢|[?。!]/g,
      '',
    )
    if (!hit && subject) return explain('unknown', q)
    if (!q) return explain('filter')
    return {
      heading: q.symbol + ' · 建筑特写',
      text: '在图鉴里点模型右上角的放大按钮，选「楼顶」看轮廓，选「基座」看底部细节。横向拖动可旋转。试试切换日夜，或打开楼体标识。关闭特写后会回到原先的角度。',
      command: 'inspect',
    }
  }
  if (topic === 'camera' || topic === 'focus' || /转动|换角度|放大|缩小/.test(text))
    return explain('camera', q)
  // A named company outside this directory must not borrow the visible
  // building's price button or appear to share its tower.
  if (!hit && !/(?:这座|这只|这栋|当前|选中|这家|本楼|正在看)/.test(text)) {
    const subject = text.replace(
      /^(?:我想|请问|请|帮我|告诉我|能否|可以|怎么|怎样|如何|为什么|为啥|去哪里|在哪|查看|查询|看|查|找)+/,
      '',
    )
    if (
      !/^(?:楼|大楼|建筑|总部|原型|造型|设计|图鉴|实景|业务意象|市值|排名|股类|股价|价格|行情|报价|实时|多少钱|最新|现价|联网|实际|真实|筛选|搜索|街区|行业|挂牌|多高|多大|高度|体量|总值|换一)/.test(
        subject,
      )
    )
      return explain('unknown', q)
  }
  if (/股价|价格|报价|行情|实时|多少钱|查价|现价|最新|联网/.test(text)) return explain('price', q)
  if (/排名|市值|多高|多大|高低|高度|楼高|这么高|这么矮|总值|体量|挂牌|股类|高楼/.test(text))
    return explain('scale', q)
  if (/查找|筛选|搜索|换一|行业|街区/.test(text)) return explain('filter', q)
  if (hit || topic === 'landmarks' || /原型|来历|造型|设计|图鉴|这栋|实景/.test(text))
    return explain('origin', q)
  return explain('unknown', q)
}
export default function LandmarkDottie({
  close,
  current: q,
  market,
  jump,
  act,
  counts,
  pickEdition,
}: Props) {
  const [message, edit] = useState('')
  const [reply, set] = useState(() => explain('help', q))
  const [selected, choose] = useState<Move>()
  return (
    <Modal title="Dottie · 街区向导" close={close} className="lm-assistant">
      <div className="ld-meta">
        <DottieMark size={21} />
        <span>
          {names[market]}
          {q ? ' · ' + q.symbol : ''}
        </span>
        <span>{rankDate[market]} 收盘快照</span>
      </div>
      <div className="ld-keys" role="group" aria-label="街区操作索引">
        {prompts.map(([move, title]) => (
          <button
            key={move}
            aria-pressed={selected === move}
            disabled={!q && move !== 'camera' && move !== 'filter'}
            onClick={() => {
              edit('')
              choose(move)
              set(explain(move, q))
            }}
          >
            {title}
          </button>
        ))}
      </div>
      <section role="status" aria-atomic="true" className="ld-reply">
        <h3>{reply.heading}</h3>
        <p>{reply.text}</p>
        {reply.edition && (
          <button
            type="button"
            onClick={() => {
              if (reply.edition) pickEdition(reply.edition)
            }}
          >
            <Landmark size={16} />
            <span>
              查看{{ all: '全部造型', both: '双造型', single: '单造型' }[reply.edition]} ·{' '}
              {counts[reply.edition]} 栋
            </span>
            <ArrowRight size={16} />
          </button>
        )}
        {reply.command && (
          <button
            onClick={() => {
              if (reply.command) act(reply.command)
            }}
          >
            {commands[reply.command]}
            <ArrowRight size={16} />
          </button>
        )}
        {reply.visit?.map((c) => (
          <button
            key={c.id}
            onClick={() => {
              if (rankLanding(c.id, c.market)) jump(c.id, c.market)
            }}
          >
            <Landmark size={16} />
            <span>{c.label}</span>
            <ArrowRight size={15} />
          </button>
        ))}
      </section>
      <form
        className="ld-ask"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          if (!message.trim()) return
          set(ask(message, q))
          choose(undefined)
          edit('')
        }}
      >
        <input
          type="text"
          aria-label="向 Dottie 询问街区"
          placeholder="试试「带我看腾讯的总部」"
          maxLength={120}
          value={message}
          onChange={(e) => edit(e.target.value)}
        />
        <button type="submit" aria-label="向街区向导提问" disabled={!message.trim()}>
          <SendHorizontal size={17} />
        </button>
      </form>
      <small className="ld-note">在本机匹配图鉴和操作说明，提问不会联网或保存。</small>
    </Modal>
  )
}
