import { z } from 'zod'
import type { DividendCalendar } from '@marketverse/shared'

const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const day = z.iso.date()
const positiveAmount = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,13})(?:\.\d{1,24})?$/)
  .refine((s) => /[1-9]/.test(s))
const sharesPerTen = z
  .string()
  .regex(/^(?:0|[1-9]\d?)(?:\.\d{1,6})?$/)
  .refine((s) => /[1-9]/.test(s))
const row = z
  .object({
    exDate: day,
    specialOnly: z.literal(true).optional(),
    recordDate: day.optional(),
    payDate: day.optional(),
    perUnit: positiveAmount.optional(),
    currency: z.enum(['HKD', 'CNY']).optional(),
    reported: z
      .object({
        amount: positiveAmount.refine((s) => s.split('.')[0].length <= 6),
        currency: z.enum(['CNY', 'USD', 'HKD']),
        equivalentOmitted: z.literal(true).optional(),
        additionalSpecial: positiveAmount.refine((s) => s.split('.')[0].length <= 6).optional(),
        scripOptional: z.literal(true).optional(),
      })
      .strict()
      .optional(),
    sharesPerTen: z
      .object({
        bonus: sharesPerTen.optional(),
        transfer: sharesPerTen.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
const response = z
  .object({
    id: z.string(),
    referenceDate: day,
    checkedAt: z.iso.datetime(),
    source: z
      .object({
        provider: z.literal('AlphaDojo · 分红日历'),
        href: z.literal('https://huggingface.co/datasets/AlphaDojo/dojo_event_remind'),
      })
      .strict(),
    reminders: z.array(row).max(20),
    scheduled: z.array(row).min(1).max(20).optional(),
  })
  .strict()

// Never feed this schema to the receipt editor: no event ID, no settlement,
// no currency conversion, and no multiplication by the current position.
export function validateCalendar(
  raw: unknown,
  id: string,
  referenceDate: string,
  now = Date.now(),
): DividendCalendar {
  const parsed = response.safeParse(raw)
  const invalid = () => new Error('分红日历与证券、日期或金额不符，请刷新市场目录后重试。')
  if (!parsed.success) throw invalid()
  const data = parsed.data
  const checked = Date.parse(data.checkedAt)
  const us = /^(?:NASDAQ|NYSE|NYSEAMERICAN):stock:[A-Z]{1,6}(?:\.[A-Z])?:USD$/.test(id)
  const hk = /^HKEX:stock:(?:\d{4}|[1-9]\d{4})\.HK:HKD$/.test(id)
  const mainland = /^(?:SSE:stock:6\d{5}\.SH|SZSE:stock:[03]\d{5}\.SZ):CNY$/.test(id)
  if (!us && !hk && !mainland) throw invalid()
  const today = us ? eastern.format(now) : new Date(now + 8 * 3600000).toISOString().slice(0, 10)
  if (
    data.id !== id ||
    data.referenceDate !== referenceDate ||
    referenceDate > today ||
    !Number.isFinite(checked) ||
    checked > now + 60000 ||
    now - checked > 13 * 3600000
  )
    throw invalid()
  const start = new Date(today)
  start.setUTCFullYear(start.getUTCFullYear() - 2)
  const since = start.toISOString().slice(0, 10)
  const until = new Date(Date.parse(today) + 30 * 86400000).toISOString().slice(0, 10)
  function check(rows: z.infer<typeof row>[], scheduled: boolean) {
    let previous = ''
    for (const item of rows) {
      if (
        scheduled &&
        (item.exDate <= today ||
          item.exDate > until ||
          (previous && previous >= item.exDate) ||
          (mainland
            ? !item.perUnit ||
              !item.recordDate ||
              item.recordDate > today ||
              item.recordDate >= item.exDate ||
              Date.parse(item.exDate) - Date.parse(item.recordDate) > 14 * 86400000 ||
              item.currency !== 'CNY' ||
              !!item.payDate
            : !item.reported))
      )
        throw invalid()
      if (
        (!scheduled &&
          (item.exDate > today || item.exDate < since || (previous && previous <= item.exDate))) ||
        (item.payDate &&
          (item.payDate < item.exDate || (item.recordDate && item.payDate < item.recordDate))) ||
        Boolean(item.perUnit) !== Boolean(item.currency) ||
        (mainland && item.currency === 'HKD') ||
        ((hk || us) && (item.perUnit || item.recordDate || !item.payDate)) ||
        (item.specialOnly &&
          (item.sharesPerTen ||
            item.reported?.additionalSpecial ||
            (mainland
              ? !item.perUnit ||
                !item.recordDate ||
                item.recordDate >= item.exDate ||
                Date.parse(item.exDate) - Date.parse(item.recordDate) > 14 * 86400000
              : !item.reported))) ||
        (item.reported?.scripOptional && (!hk || !!item.reported.additionalSpecial)) ||
        (item.reported &&
          (mainland ||
            (us && item.reported.currency !== 'USD') ||
            (item.reported.equivalentOmitted && (!hk || item.reported.currency === 'HKD')) ||
            !item.payDate ||
            Date.parse(item.payDate) - Date.parse(item.exDate) > 180 * 86400000)) ||
        (item.sharesPerTen &&
          (!mainland ||
            !item.recordDate ||
            item.recordDate >= item.exDate ||
            Date.parse(item.exDate) - Date.parse(item.recordDate) > 14 * 86400000 ||
            !item.perUnit ||
            item.currency !== 'CNY' ||
            (!item.sharesPerTen.bonus && !item.sharesPerTen.transfer))) ||
        (us && item.exDate === item.payDate)
      )
        throw invalid()
      previous = item.exDate
    }
  }
  check(data.reminders, false)
  if (data.scheduled) check(data.scheduled, true)
  return data
}
