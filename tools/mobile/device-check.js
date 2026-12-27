/* global window, document, indexedDB, localStorage, performance, setTimeout, fetch, innerWidth */
// Test harness only. Run on freshly provisioned simulators, twice across an
// in-place reinstall. Never inspect a private database or forward its contents.
;(async function () {
  let phase = 'page'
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
  const request = (req) =>
    new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(Error(phase))
    })
  try {
    await until(() => id('city')?.dataset.ready === 'true')
    const ready = Math.round(performance.getEntriesByName('city-first-draw')[0]?.startTime ?? -1)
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
      updated,
      ready,
      dom,
      injected,
      viewport: innerWidth,
      switchMs: times,
      elapsed: Math.round(performance.now() - start),
    })
  } catch {
    window.__cityResult = JSON.stringify({ ok: false, phase })
  }
})()
