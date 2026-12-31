/* global window, document, indexedDB, localStorage, performance, setTimeout, fetch, innerWidth */
// Test harness only. Run on freshly provisioned simulators, twice across an
// in-place reinstall. Never inspect a private database or forward its contents.
;(async function () {
  let phase = 'city-wait'
  const start = performance.now()
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const must = (what) => {
    if (!what) throw Error(phase)
  }
  const until = async (test) => {
    for (let i = 0; i < 180; i++) {
      const result = test()
      if (result) return result
      await wait(150)
    }
    throw Error(phase)
  }
  const query = (selector) => document.querySelector(selector)
  const id = (key) => query('[data-testid="' + key + '"]')
  // A canvas element can be present even if its backing buffer is empty.
  // Sample the rendered city itself without status bars, dialogs or labels.
  let pixelCheck
  const paintedCity = () => {
    const t = performance.now()
    const canvas = id('city').querySelector('canvas')
    pixelCheck = { width: canvas?.width ?? 0, height: canvas?.height ?? 0, shades: 0, readMs: -1 }
    must(canvas && canvas.width >= 100 && canvas.height >= 100)
    // Read the CPU city itself. WebKit can fail to allocate or composite
    // an extra canvas during startup. Never create a second target or use
    // interpolated colours as evidence of a painted city.
    phase = 'draw-context'
    const ctx = canvas.getContext('2d')
    must(ctx && !ctx.isContextLost?.())
    const width = Math.min(canvas.width, 1024)
    const height = Math.min(canvas.height, 1024)
    // Keep the exact 64 by 64 sample coordinates. Never allocate a full
    // screenshot in the WebView or accept partial coverage after an error.
    const left = Math.floor((canvas.width - width) / 2)
    const top = Math.floor((canvas.height - height) / 2)
    const shades = new Set()
    const rowAt = (y) => Math.floor(((y + 0.5) * height) / 64)
    pixelCheck.strips = 0
    for (let first = 0; first < 64; first += 8) {
      const from = rowAt(first)
      const rows = rowAt(first + 7) - from + 1
      phase = 'draw-read'
      let pixels
      try {
        pixels = ctx.getImageData(left, top + from, width, rows).data
      } catch (error) {
        // Never emit WebKit's exception text, stack, OS paths or origins.
        pixelCheck.failure = [
          'SecurityError',
          'InvalidStateError',
          'IndexSizeError',
          'RangeError',
        ].includes(error?.name)
          ? error.name
          : 'other'
        throw Error(phase)
      }
      must(pixels?.length === width * rows * 4)
      phase = 'draw-samples'
      for (let y = first; y < first + 8; y++) {
        const row = (rowAt(y) - from) * width
        for (let x = 0; x < 64; x++) {
          const i = (row + Math.floor(((x + 0.5) * width) / 64)) * 4
          if (pixels[i + 3] > 100)
            shades.add(
              ((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3),
            )
        }
      }
      pixelCheck.strips++
    }
    must(
      pixelCheck.strips === 8 &&
        !ctx.isContextLost?.() &&
        canvas === id('city').querySelector('canvas') &&
        canvas.width === pixelCheck.width &&
        canvas.height === pixelCheck.height,
    )
    pixelCheck.shades = shades.size
    pixelCheck.readMs = Math.round(performance.now() - t)
    must(shades.size >= 20)
    return [canvas.width, canvas.height, shades.size]
  }
  const request = (req) =>
    new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(Error(phase))
    })
  // Only fixed timing marks and booleans. Never include URLs, user text,
  // storage values, HTML, stack traces or model output in a simulator log.
  const time = (name) => Math.round(performance.getEntriesByName(name)[0]?.startTime ?? -1)
  const milestones = () =>
    ['city-modules', 'city-assets', 'city-app', 'city-mounted', 'city-first-draw'].map(time)
  const surface = () => {
    const data = id('city')?.dataset
    const state = data?.surface
    const retries = data?.repaintAttempts
    const issue = data?.surfaceIssue
    const elapsed = (value) => (/^\d{1,6}$/.test(value) ? Number(value) : -1)
    return {
      state: ['drawn', 'restricted', 'waiting', 'pending', 'unavailable'].includes(state)
        ? state
        : 'unknown',
      renewed: data?.canvasRenewed === 'true',
      lastIssue: ['size', 'lost', 'blank', 'uniform', 'read'].includes(issue) ? issue : 'none',
      queueMs: elapsed(data?.surfaceQueueMs),
      readMs: elapsed(data?.surfaceReadMs),
      retries: ['1', '2', '3'].includes(retries) ? Number(retries) : 0,
    }
  }
  const startupPhase = () => {
    if (document.getElementById('mv-view-title')) return 'recovery'
    if (time('city-modules') < 0) return 'modules'
    if (time('city-assets') < 0) return 'assets-wait'
    if (!id('city')) return 'mount'
    return 'canvas-wait'
  }
  try {
    await until(() => id('city')?.dataset.ready === 'true')
    phase = 'first-draw-mark'
    const ready = time('city-first-draw')
    const nav = performance.getEntriesByType('navigation')[0]
    const dom = Math.round(nav?.domContentLoadedEventStart ?? -1)
    const injected = Math.round(start)
    must(ready > 0)
    phase = 'layout'
    must(
      id('city').dataset.renderer === 'cpu' &&
        document.documentElement.scrollWidth <= innerWidth + 1,
    )
    must(query('canvas') && !query('dialog[open]'))
    phase = 'draw'
    const frame = paintedCity()
    const modules = performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.js'))
    phase = 'storage'
    const marker = 'marketverse.harness'
    const updated = localStorage.getItem(marker) === '1'
    const open = indexedDB.open(marker, 1)
    open.onupgradeneeded = () => open.result.createObjectStore('probe')
    const db = await request(open)
    if (updated)
      must((await request(db.transaction('probe').objectStore('probe').get('key'))) === 'preserved')
    const tx = db.transaction('probe', 'readwrite')
    tx.objectStore('probe').put('preserved', 'key')
    await new Promise((ok, err) => {
      tx.oncomplete = ok
      tx.onabort = err
      tx.onerror = err
    })
    db.close()
    localStorage.setItem(marker, '1')
    phase = 'download'
    await until(() => window.marketVerseCanSave?.())
    phase = 'assets'
    must((await fetch('/notices.txt')).ok)
    phase = 'noProxy'
    const denial = await fetch('/__feed/stock/usNOTLISTED999', { credentials: 'omit' })
    must(denial.status === 403)
    phase = 'dottie'
    const guide = query(
      'button[aria-label="跟 Dottie 三步上手"],button[aria-label="继续 Dottie 上手指引"]',
    )
    must(guide)
    guide.click()
    await until(() => id('dottie')?.textContent.includes('打开行情表'))
    must(window.marketVerseBack())
    await until(() => !query('dialog[open]'))
    // Observe the matching rendered market, not the previous ready flag.
    // Keep deliberate pauses out of click-to-draw timing. Record oversleep
    // separately to tell a blocked WebView from a slow canvas redraw.
    must(id('city')?.dataset.paintedMarket === 'US')
    const times = [],
      draws = [],
      pauses = [],
      events = [],
      paths = [],
      stages = []
    const waitForMarket = (key, market) =>
      new Promise((done, fail) => {
        const observer = new window.MutationObserver(check)
        const timer = setTimeout(() => {
          observer.disconnect()
          fail(Error(phase))
        }, 27000)
        function check() {
          const info = id('city')?.dataset
          if (
            id(key)?.getAttribute('aria-pressed') !== 'true' ||
            info?.ready !== 'true' ||
            info.paintedMarket !== market
          )
            return
          observer.disconnect()
          window.clearTimeout(timer)
          done(info)
        }
        observer.observe(document, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ['data-ready', 'data-painted-market', 'aria-pressed'],
        })
        check()
      })
    for (const m of ['HK', 'CN', 'CRYPTO', 'US']) {
      phase = m
      const t = performance.now()
      const key = 'market-' + m
      id(key).click()
      events.push(Math.round(performance.now() - t))
      const info = await waitForMarket(key, m)
      const shown = performance.now()
      const ms = Number(info.marketDrawMs)
      must(info.renderer === 'cpu' && ['timer', 'frame'].includes(info.marketDrawPath))
      must(Number.isSafeInteger(ms) && ms >= 0)
      const marks = info.marketDrawStages?.split(',').map(Number)
      must(
        marks?.length === 3 &&
          marks.every((n, i) => Number.isSafeInteger(n) && n >= (marks[i - 1] || 0) && n <= ms),
      )
      stages.push(marks)
      draws.push(ms)
      paths.push(info.marketDrawPath)
      times.push(Math.round(shown - t))
      await wait(200)
      pauses.push(Math.round(performance.now() - shown))
      must(id('city')?.dataset.paintedMarket === m)
    }
    phase = 'offline'
    must(
      performance
        .getEntriesByType('resource')
        .every((e) => !e.name.includes('/__feed/') || e.name.endsWith('usNOTLISTED999')),
    )
    window.__cityResult = JSON.stringify({
      ok: true,
      pixelCheck,
      surface: surface(),
      updated,
      ready,
      dom,
      injected,
      frame,
      modules: [
        modules.length,
        Math.round(Math.max(0, ...modules.map((e) => e.duration))),
        Math.round(Math.max(0, ...modules.map((e) => e.responseEnd))),
      ],
      phases: milestones(),
      layers: ['start', 'ground', 'street', 'towers', 'effects'].map((k) =>
        Math.round(performance.getEntriesByName('paint-' + k)[0]?.startTime ?? -1),
      ),
      ground: Object.fromEntries(
        [
          'layout',
          'blocks',
          'brushes',
          'coast',
          'asphalt',
          'paving',
          'gardens',
          'plots',
          'trees',
        ].map((k) => [
          k,
          Math.round(performance.getEntriesByName('paint-' + k)[0]?.startTime ?? -1),
        ]),
      ),
      pavedView: performance.getEntriesByName('paint-pavedView').length > 0,
      delayedFrame: performance.getEntriesByName('paint-fallback').length > 0,
      viewport: innerWidth,
      switchMs: times,
      switchEventMs: events,
      switchDrawMs: draws,
      switchPath: paths,
      switchStages: stages,
      switchPauseMs: pauses,
      elapsed: Math.round(performance.now() - start),
    })
  } catch {
    window.__cityResult = JSON.stringify({
      ok: false,
      pixelCheck,
      surface: surface(),
      phase: phase === 'city-wait' ? startupPhase() : phase,
      phases: milestones(),
      injected: Math.round(start),
      elapsed: Math.round(performance.now() - start),
      hidden: document.hidden,
      retry: !!document.getElementById('launch-help'),
      canvas: !!query('[data-testid="city"] canvas'),
      delayedFrame: time('paint-fallback') >= 0,
    })
  }
})()
