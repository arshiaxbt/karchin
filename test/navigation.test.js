import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker from '../dist/worker.js'
import site from '../dist/server/index.js'

const base = 'https://karchin.example'
const paths = ['/results', '/results?city=Tehran&type=freelance', '/job/kc_ab0123', '/saved', '/compare', '/history', '/review', '/share', '/connect']
for (const [name, handler] of [['public', worker], ['standalone', site]]) {
  test(name + ' serves the app for direct view URLs, including reloads', async () => {
    for (const path of paths) {
      const r = await handler.fetch(new Request(base + path), {})
      assert.equal(r.status, 200, path)
      assert.match(r.headers.get('content-type'), /text\/html/)
      if (name === 'public') assert.match(r.headers.get('x-robots-tag'), /noindex/)
      const html = await r.text()
      assert.match(html, /id="kc-list"/)
      assert.match(html, /function routeToLocation\(/)
      assert.doesNotMatch(html, /KARCHIN_NAVIGATION|__Host-karchin-admin/)
      const head = await handler.fetch(new Request(base + path, { method:'HEAD' }), {})
      assert.equal(head.status, 200)
      assert.equal(await head.text(), '')
    }
  })
  test(name + ' rejects unsupported routes and methods', async () => {
    for (const path of ['/job/', '/job/abc/apply', '/job/a%2Fb', '/results/missing', '/saved-secret']) {
      const r = await handler.fetch(new Request(base + path), {})
      assert.equal(r.status, 404, path)
    }
    assert.equal((await handler.fetch(new Request(base + '/results', {method:'POST'}), {})).status, 405)
  })
}

test('public documents reuse the same primary navigation in the same order', async () => {
  for (const path of ['/', '/pricing', '/mcp-guide']) {
    const html = await (await worker.fetch(new Request(base + path), {})).text()
    const header = html.match(/<header\b[^>]*id="kc-mast"[^>]*>[\s\S]*?<\/header>/)?.[0] || ''
    assert.deepEqual(header.match(/id="kc-(home|saved|mcp-open|theme)"/g), ['id="kc-home"', 'id="kc-saved"', 'id="kc-mcp-open"', 'id="kc-theme"'])
    assert.doesNotMatch(html, /href="\/results"|همهٔ آگهی‌ها|سازنده <|گیت‌هاب کارچین|تحلیل ابری/)
    assert.match(html, /href="https:\/\/x.com\/0xarshia"/)
    assert.match(html,/aria-label="گیت‌هاب"/)
    assert.doesNotMatch(html,/ویرایش رزومه|ویرایش متن و جزئیات|حریم خصوصی|id="kc-edit"|id="kc-privacy"/)
    const social=html.match(/<div class="kc-social"[^>]*>([\s\S]*?)<\/div>/)[1]
    assert.equal(social.replace(/<[^>]+>/g,'').trim(),'')
    assert.equal(social.match(/<svg /g).length,2)
    if(path==='/')assert.match(html,/id="kc-caption">تحلیل با AI</)
    if (path !== '/') {
      assert.match(header, /href="\/connect"/)
      assert.match(header, /href="\/saved"/)
    }
  }
})
