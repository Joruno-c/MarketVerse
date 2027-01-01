import { studyDimensions } from './studyScale'
import { building, type Piece } from './architecture'
import type { Tower } from './layout'
import type { Prism } from './studyDepth'
import { finishStudy } from './studyFinish'

export function aligned(a: Piece[], b: Piece[]) {
  return (
    a.length === b.length &&
    a.every((p, i) => {
      const q = b[i]
      return (
        p.mount === q.mount &&
        p.attr[0] === q.attr[0] &&
        p.paint === q.paint &&
        p.yaw === q.yaw &&
        p.ring === q.ring &&
        p.round === q.round &&
        p.stage === q.stage &&
        !!p.leanX === !!q.leanX &&
        !!p.profile === !!q.profile
      )
    })
  )
}

export function surfacePlan(t: Tower, reverse: boolean, source: Piece[]) {
  // Design at the same fixed scale as the model viewer. Only transfer the
  // finish if the real wall, its role and the order of the parts all agree.
  const study = { ...t, ...studyDimensions }
  const reference = building(study, true, reverse, false)
  return aligned(source, reference)
    ? { front: study, parts: reference }
    : { front: t, parts: source }
}

// The software renderer already has the exact outlines and depth masks.
// Use the original piece index even when depth sorting changes their order.
export function streetBrush(
  ctx: CanvasRenderingContext2D,
  t: Tower,
  day: boolean,
  reverse: boolean,
) {
  let source: Piece[] | undefined
  let plan: ReturnType<typeof surfacePlan> | undefined
  return (actual: Piece, shape: Prism, parts: Piece[]) => {
    if (source !== parts || !plan) {
      source = parts
      plan = surfacePlan(t, reverse, parts)
    }
    const p = plan.parts[parts.indexOf(actual)]
    if (!p || p.mount !== 'body' || p.stage || p.panel || p.paint === 'strip') return
    // Keep the underlying glass colour and its shading visible.
    ctx.save()
    try {
      if (p.paint === 'glass' && !p.leanX) ctx.globalAlpha *= 0.56
      finishStudy(ctx, plan.front, p, shape, day)
    } finally {
      ctx.restore()
    }
  }
}
