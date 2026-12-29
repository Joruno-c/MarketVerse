import type { chartReading, DottieRequest } from '@marketverse/shared'

type Plan = NonNullable<ReturnType<typeof chartReading>>

// Only surface literal observations that the user requested and every valid
// model selection must retain. Never predict the ranking, overview or advice.
export function confirmedObservations(plan: Plan, input: DottieRequest) {
  // A portfolio can change in another tab while inference is running.
  // Wait for the second ledger/consent check before showing a combined reply.
  if (input.portfolio) return
  const { focusLabels, options } = plan
  if (plan.direct || plan.clarification || !focusLabels.length || !options.length) return
  const facts = input.market
  const points = plan.render({ focus: 1, related: 1 })?.points
  if (!points || points.length !== focusLabels.length) return
  const seen = new Set<number>()
  for (const [i, { text, refs }] of points.entries()) {
    const ref = refs[0]
    if (
      refs.length !== 1 ||
      !Number.isSafeInteger(ref) ||
      ref < 1 ||
      ref > facts.length ||
      seen.has(ref) ||
      text !== facts[ref - 1] ||
      ref !== options[i]?.ref ||
      focusLabels[i] !== options[i]?.label
    )
      return
    seen.add(ref)
  }
  // chartReading caps this at nine choices. Check both selectors once at
  // submission, including selections a future model may send out of order.
  if (options.length > 9) return
  for (let focus = 1; focus <= options.length; focus++) {
    for (let related = 1; related <= options.length; related++) {
      if (focus === 1 && related === 1) continue
      const candidate = plan.render({ focus, related })?.points
      if (
        !candidate ||
        !points.every(
          ({ text, refs }, i) =>
            text === candidate[i]?.text &&
            candidate[i].refs.length === 1 &&
            refs[0] === candidate[i].refs[0],
        )
      )
        return
    }
  }
  return { label: focusLabels.join('、'), points }
}
