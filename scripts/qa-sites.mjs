// Exercise the compiled ChatGPT Sites module in a local Chromium origin. The
// upstream network is replaced with synthetic jobs and pinned local PDF files.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import reader from '../dist/server/index.js'
import { sampleFeed } from './fixtures.js'

export async function checkSites(browser) {
  const origin = 'https://preview.example.org'
  const realFetch = globalThis.fetch
  const errors = [], calls = [], fontResponses = []
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fa-IR', serviceWorkers: 'block'
  })
  let offline = false
  try {
    globalThis.fetch = async (target, options = {}) => {
      const url = new URL(target)
      if (url.origin !== 'https://karchin.arshiaxbt.workers.dev' ||
          (url.search && (url.pathname !== '/api/jobs' || url.search !== '?compact=1')) ||
          options.credentials !== 'omit' || options.method !== 'GET' || options.redirect !== 'error') {
        errors.push('Unexpected upstream request: ' + String(target))
        throw Error('unexpected upstream request')
      }
      calls.push(url.pathname)
      if (offline) throw Error('fixture outage')
      if (url.pathname === '/api/jobs') return Response.json(sampleFeed())
      if (['/assets/pdf.min.mjs', '/assets/pdf.worker.min.mjs'].includes(url.pathname)) {
        const bytes = await readFile('node_modules/pdfjs-dist/build/' + url.pathname.split('/').pop())
        return new Response(bytes, { headers: { 'content-type': 'text/javascript' } })
      }
      errors.push('Non-public route: ' + url.pathname)
      throw Error('non-public route')
    }

    // Direct standalone Worker check: /assets/vazirmatn.woff2 is embedded and triggers zero upstream calls.
    const directFont = await reader.fetch(new Request(origin + '/assets/vazirmatn.woff2'))
    assert.equal(directFont.status, 200)
    assert.equal(directFont.headers.get('content-type'), 'font/woff2')
    assert.ok((await directFont.arrayBuffer()).byteLength > 10000)
    assert.equal(calls.length, 0, 'Embedded Vazirmatn font must not perform upstream fetch')

    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url())
      const inspected = [req.url(), req.postData() || '', JSON.stringify(req.headers())].join(' ')
      if (/SitesFixture|linkedin/i.test(inspected)) {
        errors.push('Private fixture leaked in browser request')
        return route.abort()
      }
      if (url.protocol === 'blob:' || url.protocol === 'data:') return route.continue()
      if (url.origin !== origin || req.method() !== 'GET') {
        errors.push('Unexpected browser request: ' + req.method() + ' ' + req.url())
        return route.abort()
      }
      const callsBefore = calls.length
      const response = await reader.fetch(new Request(req.url()))
      if (url.pathname === '/assets/vazirmatn.woff2') {
        fontResponses.push({
          status: response.status,
          contentType: response.headers.get('content-type'),
          upstreamDelta: calls.length - callsBefore
        })
      }
      await route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: Buffer.from(await response.arrayBuffer())
      })
    })

    const page = await context.newPage()
    page.on('pageerror', e => errors.push('Sites UI error: ' + e.message))
    page.setDefaultTimeout(12000)
    const el = id => page.locator('#kc-' + id)
    const fits = async stage => assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'Sites horizontal overflow at 390x844 (' + stage + ')'
    )

    const ready = page.waitForResponse(r => r.url() === origin + '/api/jobs?compact=1' && r.status() === 200)
    await page.goto(origin)
    await ready
    await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)
    await page.evaluate(() => document.fonts.ready)

    assert.equal(await page.locator('html').getAttribute('data-kc-sites'), 'true')
    assert.notEqual(await page.locator('html').getAttribute('data-kc-linkedin'), 'enabled')
    assert.notEqual(await page.locator('html').getAttribute('data-kc-semantic'), 'enabled')
    assert.notEqual(await page.locator('html').getAttribute('data-kc-discover'), 'enabled')
    assert.ok(await el('ai-box').isHidden())
    assert.ok(fontResponses.length >= 1, 'Browser must load self-hosted /assets/vazirmatn.woff2')
    for (const f of fontResponses) {
      assert.equal(f.status, 200)
      assert.equal(f.contentType, 'font/woff2')
      assert.equal(f.upstreamDelta, 0)
    }
    assert.ok(!calls.includes('/assets/vazirmatn.woff2'))
    await fits('home')

    // V5 sample search -> shortlist -> #kc-edit back to Home
    await el('sample').click()
    const firstCard = el('list').locator('article').first()
    await firstCard.waitFor({ state: 'visible' })
    assert.match(await firstCard.locator('h3').innerText(), /فروش/)
    await fits('sample-results')
    await el('edit').click()
    await el('start').waitFor({ state: 'visible' })

    // Synthetic Chromium PDF upload -> verified PDF.js modules, visible #kc-file-pill, hidden #kc-preview
    const print = await context.newPage()
    await print.setContent('<h1>Data Analyst</h1><p>SQL SitesFixture</p>')
    const buffer = await print.pdf()
    await print.close()
    await el('file').setInputFiles({ name: 'demo.pdf', mimeType: 'application/pdf', buffer })
    await page.waitForFunction(() => document.querySelector('#kc-preview')?.value.includes('SitesFixture'), null, { timeout: 30000 })
    assert.ok(await el('file-pill').isVisible(), '#kc-file-pill must be visible after PDF upload')
    assert.ok(await el('preview').isHidden(), '#kc-preview must stay hidden after PDF upload')
    assert.match(await el('preview').inputValue(), /SitesFixture/)
    assert.ok(calls.includes('/assets/pdf.min.mjs') && calls.includes('/assets/pdf.worker.min.mjs'))
    await fits('pdf-pill')

    // Match with uploaded PDF before outage
    await el('go').click()
    await firstCard.waitFor({ state: 'visible' })
    assert.match(await firstCard.locator('h3').innerText(), /Data Analyst/i)

    // Simulated upstream outage: reader.fetch('/api/jobs') returns 503, browser reload surfaces #kc-offline, retry recovers
    offline = true
    const outageRes = await reader.fetch(new Request(origin + '/api/jobs'))
    assert.equal(outageRes.status, 503)
    await page.reload()
    await el('offline').waitFor({ state: 'visible' })
    assert.ok(await el('retry').isVisible())
    await fits('offline-banner')

    offline = false
    const retryReady = page.waitForResponse(r => r.url() === origin + '/api/jobs?compact=1' && r.status() === 200)
    await el('retry').click()
    await retryReady
    await el('offline').waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)
    await fits('recovered')

    assert.deepEqual(errors, [])
    console.log('Standalone Sites Chromium checks passed: self-hosted font, sample, verified PDF pill and outage recovery')
  } finally {
    globalThis.fetch = realFetch
    await context.close()
  }
}
