import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import {
  analysisInputIssue,
  chartReading,
  privateInput,
  type DottieRequest,
} from '@marketverse/shared'
import { selectedModel } from '../../../tools/dottie.mjs'
import {
  candleFocus,
  classificationInstruction,
  fixedFocus,
  lightIntelMac,
  LocalRuntime,
  type LocalModel,
  type StartupTiming,
} from './dottieRuntime'
import { installationSession } from './dottieInstall'

const question = z
  .string()
  .trim()
  .refine((text) => !analysisInputIssue(text))
const fact = z
  .string()
  .trim()
  .min(1)
  .max(600)
  .refine((s) => !privateInput(s) && !/\p{Cc}|https?:/iu.test(s))
const schema = z
  .strictObject({
    question,
    previous: question.optional(),
    market: z.array(fact).min(1).max(28),
    portfolio: z.array(fact).min(1).max(16).optional(),
  })
  .refine((s) => s.market.join('').length <= 1800 && (s.portfolio?.join('').length ?? 0) <= 900)
type Reading = NonNullable<ReturnType<typeof chartReading>>

// Only topic names and the question are needed for ranking. The program
// resolves the chosen index against this request's frozen evidence itself.
export function chartPrompt(input: DottieRequest, reading: Reading, retry: boolean) {
  const ids = reading.options.map((_, i) => i + 1)
  const labels = reading.options.map(({ label }, i) => i + 1 + '. ' + label).join('\n')
  const previous =
    !reading.focusLabel && !reading.resolvedQuestion && input.previous
      ? '上问：' + input.previous + '\n'
      : ''
  return {
    [fixedFocus]: !!reading.focusLabel,
    // Only an unambiguous chart period in the evidence counts. The question
    // can mention several charts or refer back to a previous portfolio.
    [candleFocus]:
      !retry &&
      !!reading.focusLabel &&
      !input.portfolio?.length &&
      input.market.filter((line) => /^(?:[日周月] K|分时) · /.test(line)).length === 1 &&
      input.market.some((line) => /^[日周] K · [1-9]\d* 根 · /.test(line)),
    messages: [
      {
        role: 'system',
        content: retry
          ? '根据问句分类，JSON 中只写最匹配的类别编号 id。'
          : classificationInstruction,
      },
      {
        role: 'user',
        content:
          labels +
          '\n' +
          previous +
          '问句：' +
          (reading.resolvedQuestion || input.question) +
          ' /no_think',
      },
    ],
    temperature: 0,
    top_p: 1,
    max_tokens: 24,
    stream: false,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'evidence',
        strict: true,
        schema: {
          type: 'object',
          required: ['id'],
          additionalProperties: false,
          properties: { id: { type: 'integer', enum: ids } },
        },
      },
    },
  }
}

// Do not coerce strings, exponents, prose or old unverified answer formats.
export function evidenceSelection(raw: string, reading: Reading) {
  // A scalar-only grammar can force the first digit before the CLI has
  // completed its JSON prefix. A named field leaves the choice to the model.
  const match = /^\{\s*"id"\s*:\s*([1-9])\s*\}$/.exec(raw.trim())
  if (!match) return
  const related = Number(match[1])
  if (related > reading.options.length) return
  return { focus: reading.focusLabel ? 1 : related, related }
}

async function requestBody(req: IncomingMessage, limit = 16384): Promise<unknown> {
  const size = Number(req.headers['content-length'])
  if (!Number.isSafeInteger(size) || size <= 0 || size > limit) return
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > size) return
    chunks.push(chunk)
  }
  if (total !== size) return
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
}

const actionBody = z.strictObject({ action: z.enum(['start', 'cancel']) })

export function createDottie(
  runtime: LocalModel = new LocalRuntime(),
  installer = installationSession(),
) {
  let closed = false
  let running: AbortController | undefined
  let checking: AbortController | undefined
  return {
    close() {
      closed = true
      installer.cancel()
      checking?.abort()
      running?.abort()
      runtime.close()
    },
    async handle(
      req: IncomingMessage,
      res: ServerResponse,
      send: (code: number, body: unknown) => void,
    ) {
      const reject = (status: number, code: string) => send(status, { code })
      if (
        req.headers['x-marketverse'] !== '1' ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
      )
        return reject(403, 'forbidden')
      if (req.url === '/api/dottie/status' && req.method === 'GET') {
        const state = { prepared: false }
        let installed: boolean
        try {
          installed = await runtime.installed(state)
        } catch {
          return reject(503, 'unavailable')
        }
        return send(200, {
          installed,
          ...(installed &&
            runtime.prepare &&
            !running &&
            !checking &&
            !installer.active() && {
              earlyCheck: true,
              ...(state.prepared && { prepared: true }),
            }),
          model: selectedModel.label,
          busy: !!running,
        })
      }
      const setup = req.url === '/api/dottie/install'
      if (setup && req.method === 'GET') return send(200, installer.status())
      const check = req.url === '/api/dottie/check'
      if (!setup && !check && req.url !== '/api/dottie/ask') return reject(404, 'missing')
      if (req.method !== 'POST') return reject(405, 'method')
      if (req.headers.origin !== 'http://127.0.0.1:' + req.socket.localPort)
        return reject(403, 'forbidden')
      if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? ''))
        return reject(415, 'invalid')
      if (check) {
        if (!runtime.prepare || process.env.MARKETVERSE_TEST === '1')
          return reject(403, 'forbidden')
        // Never accept a filename, digest, question or quote from this endpoint.
        const payload = await requestBody(req, 64).catch(() => undefined)
        if (!z.strictObject({}).safeParse(payload).success) return reject(400, 'invalid')
        if (closed || res.destroyed) return reject(503, 'unavailable')
        if (running || checking || installer.active()) return reject(429, 'busy')
        const ctrl = new AbortController()
        checking = ctrl
        const stop = () => ctrl.abort()
        res.once('close', stop)
        try {
          const start = performance.now()
          const signal = AbortSignal.any([ctrl.signal, AbortSignal.timeout(60000)])
          await runtime.prepare(signal)
          signal.throwIfAborted()
          return send(200, { checked: true, elapsedMs: Math.round(performance.now() - start) })
        } catch {
          if (!res.destroyed) return reject(503, 'unavailable')
          return
        } finally {
          res.off('close', stop)
          checking = undefined
        }
      }
      if (setup) {
        if (process.env.MARKETVERSE_TEST === '1') return reject(403, 'forbidden')
        const parsed = actionBody.safeParse(await requestBody(req, 128).catch(() => undefined))
        if (!parsed.success) return reject(400, 'invalid')
        if (closed || res.destroyed) return reject(503, 'unavailable')
        if (parsed.data.action === 'cancel') installer.cancel()
        else {
          if (running || checking) return reject(429, 'busy')
          if (!installer.status().supported) return reject(400, 'unsupported')
          installer.start()
        }
        return send(installer.active() ? 202 : 200, installer.status())
      }
      if (running || installer.active()) return reject(429, 'busy')
      const parsed = schema.safeParse(await requestBody(req).catch(() => undefined))
      if (!parsed.success) return reject(400, 'invalid')
      const input = parsed.data
      const reading = chartReading(input)
      if (!reading) return reject(400, 'invalid')
      if (reading.clarification) return reject(422, 'clarify')
      if (!(await runtime.installed())) return reject(503, 'not_installed')
      if (running || installer.active()) return reject(429, 'busy')
      if (closed) return reject(503, 'unavailable')
      if (res.destroyed) return
      // No ranking is possible with a single unambiguous observation.
      // Keep validation and the local-only contract, without loading the model.
      if (reading.direct) {
        const selection = { focus: 1, related: 1 }
        const answer = reading.render(selection)
        if (!answer) return reject(422, 'unverified')
        return send(200, {
          model: selectedModel.label,
          mode: 'snapshot',
          selection,
          inferenceMs: 0,
          answer,
        })
      }
      const controller = new AbortController()
      running = controller
      const abort = () => controller.abort()
      res.once('close', abort)
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(420000)])
      // Only an explicit local request may observe the Intel CLI boundaries.
      // The public response schema stays identical. No transcript or process
      // parameters are retained between requests or written to logs.
      const timingHeader = 'x-marketverse-dottie-timing'
      const startup: StartupTiming = { verifyMs: 0, loadMs: 0 }
      if (req.headers[timingHeader] === '1' && lightIntelMac()) startup.cliAttempts = []
      const reportAttempts = () => {
        if (startup.cliAttempts?.length && !res.destroyed && !res.headersSent)
          res.setHeader(timingHeader, JSON.stringify(startup.cliAttempts))
      }
      try {
        const started = performance.now()
        for (const retry of [false, true]) {
          signal.throwIfAborted()
          const raw = await runtime.complete(chartPrompt(input, reading, retry), signal, startup)
          signal.throwIfAborted()
          const pick = evidenceSelection(raw, reading)
          if (!pick) continue
          const verified = reading.render(pick)
          if (!verified) continue
          // Count retries in this request only. On CLI platforms the process
          // cannot report a separate load time, so it remains in generateMs.
          const inferenceMs = Math.max(1, Math.round(performance.now() - started))
          const verifyMs = Math.min(inferenceMs, Math.round(startup.verifyMs))
          const loadMs = Math.min(inferenceMs - verifyMs, Math.round(startup.loadMs))
          reportAttempts()
          return send(200, {
            model: selectedModel.label,
            mode: 'chart',
            selection: pick,
            inferenceMs,
            timing: { verifyMs, loadMs, generateMs: inferenceMs - verifyMs - loadMs },
            answer: verified,
          })
        }
        reportAttempts()
        return reject(422, 'unverified')
      } catch {
        reportAttempts()
        if (!res.destroyed) reject(503, signal.aborted ? 'timeout' : 'unavailable')
      } finally {
        res.off('close', abort)
        running = undefined
      }
    },
  }
}
