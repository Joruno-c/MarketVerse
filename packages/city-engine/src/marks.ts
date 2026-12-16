import { markVectors } from './marks-vectors'
import { matchesCoin, matchesListing } from './markIdentity'
import { plaque } from './plaque'
import { seedOf } from './layout'
import { stockBadge } from './stockBadges'

// Each ticker has its own legible alternative even when a vector is removed.
type Badge = [label: string, background: string, ink?: string]
const dark = '#101931'
const white = '#ffffff'

// prettier-ignore
const stocks: Record<string, Badge> = {
  NVDA: ['NV', '#151d0d', '#92d600'], AAPL: ['A', '#f3f5fb', '#10131b'], MSFT: ['MS', white, dark], AVGO: ['AV', '#c01537'],
  GOOGL: ['G', white, '#2459c2'], META: ['M', '#f9fbff', '#0467df'], NFLX: ['N', '#120910', '#ff2737'], DIS: ['D', '#3241ab'],
  AMZN: ['a', '#172436', '#ffb229'], TSLA: ['T', '#cd122c'], MCD: ['M', '#bc1024', '#ffdc36'], HD: ['HD', '#d94b04'],
  JPM: ['JP', '#153b71'], V: ['V', '#1a1f71'], BAC: ['BA', white, '#173f9b'], GS: ['GS', '#15508a'],
  LLY: ['L', '#c71827'], JNJ: ['JJ', '#be1527'], UNH: ['U', '#09448c'], ABBV: ['AB', '#071d49'],
  XOM: ['X', '#cb1835'], CVX: ['CV', '#0071b3'], COP: ['CP', '#971733'], SLB: ['SL', '#024eca'],
  GE: ['GE', '#1267bb'], CAT: ['C', '#ffcf19', '#181818'], BA: ['B', '#1d439c'], UPS: ['UP', '#351c12', '#ffcc53'],
  WMT: ['W', '#0057ba', '#ffdd52'], COST: ['CO', '#bb1c34'], PG: ['PG', '#094295'], KO: ['K', '#ce0b19'],
  PLD: ['PL', '#00644e'], AMT: ['AT', '#183e83'], EQIX: ['EQ', '#be2639'], SPG: ['S', '#1f2843'],
  NEE: ['NE', '#00796d'], DUK: ['D', '#006f80'], SO: ['SO', '#2473ac'], AEP: ['AE', '#b72d37'],
  LIN: ['Li', '#146099'], NEM: ['N', '#184473', '#ffe18d'], FCX: ['F', '#96451f'], SHW: ['SW', '#006094'],
  VOO: ['VO', '#8c1232'], SPY: ['SP', '#123f65'], QQQ: ['Q', '#324ace'], VTI: ['VT', '#8c1232'],

  '0700.HK': ['腾', '#045bd5'], '0941.HK': ['移', '#0063ab'], '9999.HK': ['易', '#c72a3d'], '1024.HK': ['快', white, '#f34908'],
  '9988.HK': ['阿', '#ff791c', '#182038'], '3690.HK': ['美', '#ffda16', '#121723'], '9618.HK': ['JD', '#c5122b'], '9888.HK': ['百', '#2932e1'],
  '1810.HK': ['米', white, '#f45b06'], '0981.HK': ['芯', '#174e99'], '0992.HK': ['L', '#cc1b1b'], '2382.HK': ['舜', '#096394'],
  '0005.HK': ['汇', white, '#db0011'], '0939.HK': ['建', '#155591'], '1398.HK': ['工', '#be142c'], '0388.HK': ['港', '#144989'],
  '1299.HK': ['AIA', '#b9113d'], '2318.HK': ['平', '#fe941d', dark], '2628.HK': ['寿', '#00705e'], '2601.HK': ['太', '#0068a5'],
  '1211.HK': ['BYD', '#bd173d'], '0175.HK': ['吉', '#102537'], '2015.HK': ['理', '#0b6f61'], '9868.HK': ['鹏', '#163346'],
  '0883.HK': ['海', '#065896'], '0857.HK': ['油', '#c31926', '#ffdf47'], '0386.HK': ['化', '#bf1c2a'], '1088.HK': ['神', '#026a8d'],
  '0016.HK': ['基', '#1e4689'], '1113.HK': ['长', '#005e83'], '0823.HK': ['领', '#066995'], '1109.HK': ['润', '#185886'],
  '2269.HK': ['药', '#045a8b'], '1177.HK': ['生', '#1d6c90'], '1093.HK': ['石', '#04639e'], '6618.HK': ['健', '#c11f42'],
  '2020.HK': ['安', '#c70e20'], '2331.HK': ['宁', '#b11e2e'], '9992.HK': ['泡', '#db1035'], '1876.HK': ['威', '#8c1d38'],
  '0002.HK': ['电', '#087078'], '0003.HK': ['气', '#1571a0'], '0006.HK': ['能', '#7e3c83'], '0066.HK': ['铁', '#ab1942'],
  '2800.HK': ['盈', '#0b584c'], '2828.HK': ['恒', '#90522a'], '3033.HK': ['南', '#5748b7'], '3067.HK': ['硕', '#1d395d'],

  '600519.SH': ['茅', '#b91522', '#ffebad'], '000858.SZ': ['五', '#aa142f'], '600887.SH': ['伊', '#12698c'], '603288.SH': ['天', '#ab152d'],
  '688981.SH': ['芯', '#174e99'], '002475.SZ': ['立', '#1963ac'], '603501.SH': ['豪', '#0d4d6a'], '688256.SH': ['寒', '#513bac'],
  '300750.SZ': ['宁', '#0864ac'], '002594.SZ': ['BYD', '#bd173d'], '601012.SH': ['隆', '#ae182a'], '300274.SZ': ['阳', '#faa530', dark],
  '601398.SH': ['工', '#be142c'], '600036.SH': ['招', '#b31326'], '601318.SH': ['平', '#fe941d', dark], '601288.SH': ['农', '#006b5d'],
  '600941.SH': ['移', '#0063ab'], '601728.SH': ['信', '#12519f'], '600050.SH': ['联', '#b9222f'], '000063.SZ': ['ZTE', '#006da3'],
  '601766.SH': ['车', '#b0122c'], '600031.SH': ['三', '#c71928'], '601668.SH': ['建', '#154584'], '601919.SH': ['远', '#0a5c9d'],
  '601857.SH': ['油', '#c31926', '#ffdf47'], '600028.SH': ['化', '#bf1c2a'], '601088.SH': ['神', '#026a8d'], '600938.SH': ['海', '#065896'],
  '000333.SZ': ['美', '#0076af'], '000651.SZ': ['格', '#195993'], '600690.SH': ['尔', '#0d5fba'], '601888.SH': ['免', '#9c243d'],
  '600276.SH': ['恒', '#0a656c'], '300760.SZ': ['瑞', '#9c1630'], '603259.SH': ['药', '#0669ac'], '000538.SZ': ['白', '#83212b', '#fce9ad'],
  '601899.SH': ['紫', '#713775', '#ffe29b'], '600309.SH': ['万', '#1365a4'], '600019.SH': ['钢', '#0e486b'], '600547.SH': ['金', '#ffc851', dark],
  '600900.SH': ['江', '#016c93'], '600886.SH': ['投', '#07668e'], '601985.SH': ['核', '#12417c'], '600011.SH': ['华', '#c22036'],
  '510300.SH': ['300', '#0a5c97'], '510050.SH': ['50', '#3762b6'], '510500.SH': ['500', '#6751b8'], '159915.SZ': ['创', '#127367'],
}

// prettier-ignore
const coins: Record<string, Badge> = {
  BTC: ['₿', '#f7931a'], ETH: ['Ξ', '#18245a'], SOL: ['S', '#100f1b', '#60efd7'], XRP: ['X', '#162637'],
  BNB: ['B', '#ffce23', '#11192a'], ADA: ['A', '#1250c8'], AVAX: ['A', '#d12838'], SUI: ['S', '#86d4fa', '#071e37'],
  AAVE: ['A', '#7043c4'], UNI: ['U', '#df067b'], CRV: ['CV', '#1965ae'], COMP: ['C', '#12daac', dark],
  LTC: ['Ł', '#345d9d'], BCH: ['₿', '#26c79c', dark], XLM: ['X', white, '#111423'], TRX: ['T', '#d5122b'],
  ARB: ['A', '#133455'], OP: ['OP', '#d91a32'], POL: ['P', '#733eca'], STRK: ['ST', '#231852', '#ffac7d'],
  DOT: ['D', '#d20278'], ATOM: ['A', '#252854'], ZRO: ['Z', white, dark], W: ['W', '#29203c', '#fdbd7e'],
  LINK: ['L', '#265adb'], GRT: ['G', '#5943cd'], PYTH: ['P', '#382659', '#e4dcff'], BAND: ['B', '#4646c9'],
  FIL: ['F', '#006abc'], AR: ['a', white, dark], STORJ: ['S', '#005cf3'], BTT: ['BT', '#1c2348'],
  TAO: ['τ', '#141923'], RENDER: ['R', '#d43422'], FET: ['F', '#2c365b'], AKT: ['A', '#d72139'],
  DOGE: ['Ð', '#ffd354', '#443412'], SHIB: ['SH', '#ff8823', dark], PEPE: ['P', '#348943'], BONK: ['BK', '#ffe252', '#652c19'],
  SAND: ['S', '#0076b5'], MANA: ['M', '#bf2658'], AXS: ['AX', '#244bd9'], GALA: ['G', white, dark],
  USDT: ['₮', '#008469'], USDC: ['$', '#1768bf'], DAI: ['D', '#ffb731', dark], PYUSD: ['P', '#0e4691'],
  USD: ['$', '#00704f'], HKD: ['HK', '#af263a'], CNY: ['¥', '#b91c2a', '#ffed9e'],
}

/** Paint one self-contained tile. Every graphic is local, including on the first offline load. */
export function drawMark(
  ctx: CanvasRenderingContext2D,
  symbol: string,
  name: string,
  x: number,
  y: number,
  size: number,
  kind?: string,
  id?: string,
  market?: string,
): void {
  if (![x, y, size].every(Number.isFinite) || size <= 0) return
  const key = symbol.trim().toUpperCase()
  const cash = ['USD', 'CNY', 'HKD'].includes(key)
  const coin =
    Object.hasOwn(coins, key) &&
    (!kind ||
      (cash
        ? kind === 'cash'
        : kind === 'crypto' && (!market || market === 'CRYPTO') && matchesCoin(key, id)))
  const listed = !coin && Object.hasOwn(stocks, key) && matchesListing(key, kind, id, market)
  const emblem =
    coin || (listed && Object.hasOwn(markVectors, key))
      ? undefined
      : stockBadge(key, kind, id, market)
  const generated = coin || listed ? undefined : plaque(key, name, seedOf(id ?? key))
  const badge: Badge = generated
    ? [generated.label, generated.background]
    : coin
      ? coins[key]
      : stocks[key]
  const circle = coin || kind === 'crypto'
  const [label, background, ink = white] = badge
  ctx.save()
  try {
    ctx.translate(x + size / 2, y + size / 2)
    ctx.scale(size / 128, size / 128)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = emblem?.image ? white : (emblem?.icon?.background ?? background)
    const plate = typeof Path2D === 'function' ? new Path2D() : null
    if (plate) {
      if (circle) plate.arc(0, 0, 59, 0, Math.PI * 2)
      else if (typeof plate.roundRect === 'function') plate.roundRect(-59, -59, 118, 118, 25)
      else plate.rect(-59, -59, 118, 118)
      ctx.fill(plate)
      ctx.strokeStyle = 'rgba(238,247,255,0.78)'
      ctx.lineWidth = 3
      ctx.stroke(plate)
    } else {
      ctx.fillRect(-59, -59, 118, 118)
    }
    const vector =
      plate && (coin || listed) && Object.hasOwn(markVectors, key) ? markVectors[key] : null
    if (vector) {
      const { width = 24, height = 24, layers } = vector
      // Fit diagonal strokes inside the circular rim without stretching the artwork.
      const scale = (vector.side ?? (coin ? 128 : 96)) / Math.max(width, height)
      ctx.scale(scale, scale)
      ctx.translate(-width / 2, -height / 2)
      for (const layer of layers) {
        ctx.fillStyle = layer.fill ?? ink
        ctx.fill(new Path2D(layer.path), layer.evenOdd ? 'evenodd' : 'nonzero')
      }
    } else if (emblem?.image) {
      ctx.drawImage(emblem.image, emblem.x, emblem.y, 48, 48, -50, -50, 100, 100)
    } else if (plate && emblem?.icon) {
      ctx.scale(4, 4)
      ctx.translate(-12, -12)
      ctx.fillStyle = emblem.icon.ink
      ctx.fill(new Path2D(emblem.icon.path), 'evenodd')
    } else {
      if (generated?.code) {
        ctx.textAlign = 'center'
        ctx.textBaseline = 'alphabetic'
        ctx.font = '900 29px Arial, "Microsoft YaHei", sans-serif'
        ctx.fillStyle = generated.accent
        ctx.fillText(generated.code, 0, 42, 96)
        ctx.translate(0, -16)
      }
      ctx.fillStyle = ink
      ctx.font = '900 92px "Arial Black", Arial, "Microsoft YaHei", "PingFang SC", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      const bounds = ctx.measureText(label)
      const ascent = bounds.actualBoundingBoxAscent ?? 66
      const descent = bounds.actualBoundingBoxDescent ?? 0
      const height = ascent + descent
      const scale = Math.min(
        94 / Math.max(1, bounds.width),
        (generated?.code ? 56 : 79) / Math.max(1, height),
        circle ? 104 / Math.max(1, Math.hypot(bounds.width, height)) : Infinity,
      )
      ctx.scale(scale, scale)
      ctx.fillText(label, 0, (ascent - descent) / 2)
    }
  } finally {
    ctx.restore()
  }
}
