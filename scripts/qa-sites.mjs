// Exercise the compiled ChatGPT Sites module in a local Chromium origin. The
// upstream network is replaced with synthetic jobs and pinned local PDF files.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import reader from '../dist/server/index.js'
import { sampleFeed } from './fixtures.js'

export async function checkSites(browser) {
  const origin = 'https://preview.example.org'
  const realFetch = globalThis.fetch
  const errors = [], calls = []
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, serviceWorkers: 'block'
  })
  let offline = false
  try {
    globalThis.fetch = async (target, options) => {
      const url = new URL(target)
      if (url.origin !== 'https://karchin.arshiaxbt.workers.dev' || url.search ||
          options.credentials !== 'omit' || options.method !== 'GET' || options.redirect !== 'error') {
        errors.push('Unexpected upstream request')
        throw Error()
      }
      calls.push(url.pathname)
      if (offline) throw Error('fixture outage')
      if (url.pathname === '/api/jobs') return Response.json(sampleFeed())
      if (['/assets/pdf.min.mjs','/assets/pdf.worker.min.mjs'].includes(url.pathname)) {
        const bytes = await readFile('node_modules/pdfjs-dist/build/' + url.pathname.split('/').pop())
        return new Response(bytes, {headers: {'content-type':'text/javascript'}})
      }
      errors.push('Non-public route')
      throw Error()
    }
    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url())
      if (url.origin !== origin || req.method() !== 'GET' || /SitesFixture|linkedin/.test(req.url())) {
        errors.push('Unexpected browser request')
        return route.abort()
      }
      const response = await reader.fetch(new Request(req.url()))
      await route.fulfill({ status:response.status, headers:Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer()) })
    })
    const page = await context.newPage()
    page.on('pageerror', () => errors.push('Sites UI error'))
    page.setDefaultTimeout(9000)
    const el = id => page.locator('#kc-' + id)
    const ready = page.waitForResponse(response => response.url() === origin + '/api/jobs')
    await page.goto(origin)
    await ready
    assert.equal(await page.locator('html').getAttribute('data-kc-sites'), 'true')
    await el('sample').click()
    await el('list').locator('article .kc-intro').first().click()
    assert.match(await el('introtext').inputValue(), /فروش/)
    await el('return').click()
    await el('edit').click()
    const print = await context.newPage()
    await print.setContent('<h1>Data Analyst</h1><p>SQL SitesFixture</p>')
    const buffer = await print.pdf()
    await print.close()
    await el('file').setInputFiles({ name:'demo.pdf', mimeType:'application/pdf', buffer })
    await page.waitForFunction(() => document.querySelector('#kc-preview').value.includes('SitesFixture'))
    assert.ok(calls.includes('/assets/pdf.min.mjs') && calls.includes('/assets/pdf.worker.min.mjs'))
    offline = true
    await el('sync').click()
    await el('offline').waitFor()
    assert.match(await el('preview').inputValue(), /SitesFixture/)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    assert.deepEqual(errors, [])
    console.log('Standalone Sites Chromium checks passed: sample, draft, verified PDF and outage recovery')
  } finally {
    globalThis.fetch = realFetch
    await context.close()
  }
}
