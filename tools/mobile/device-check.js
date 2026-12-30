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
    const t=performance.now()
    const canvas = id('city').querySelector('canvas')
    pixelCheck={width:canvas?.width??0,height:canvas?.height??0,shades:0,readMs:-1}
    must(canvas && canvas.width >= 100 && canvas.height >= 100)
    const card = document.createElement('canvas')
    card.width = card.height = 64
    const ctx = card.getContext('2d',{willReadFrequently:true})
    must(ctx)
    ctx.drawImage(canvas, 0, 0, 64, 64)
    const pixels = ctx.getImageData(0, 0, 64, 64).data
    const shades = new Set()
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] > 100)
        shades.add(((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3))
    }
    pixelCheck.shades=shades.size
    pixelCheck.readMs=Math.round(performance.now()-t)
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
    const times = []
    for (const m of ['HK', 'CN', 'CRYPTO', 'US']) {
      phase = m
      const t = performance.now()
      const key = 'market-' + m
      id(key).click()
      await until(
        () =>
          id(key)?.getAttribute('aria-pressed') === 'true' && id('city')?.dataset.ready === 'true',
      )
      await wait(200)
      must(id('city')?.dataset.renderer === 'cpu')
      times.push(Math.round(performance.now() - t))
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
        ['layout', 'blocks', 'brushes', 'coast', 'asphalt', 'paving', 'gardens', 'plots', 'trees'].map((k) => [
          k,
          Math.round(performance.getEntriesByName('paint-' + k)[0]?.startTime ?? -1),
        ]),
      ),
      pavedView: performance.getEntriesByName('paint-pavedView').length > 0,
      delayedFrame: performance.getEntriesByName('paint-fallback').length > 0,
      viewport: innerWidth,
      switchMs: times,
      elapsed: Math.round(performance.now() - start),
    })
  } catch {
    window.__cityResult = JSON.stringify({
      ok: false,
      pixelCheck,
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
