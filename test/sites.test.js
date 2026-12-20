import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import site from '../dist/server/index.js'
import { sampleFeed } from '../scripts/fixtures.js'

const request = (path, opts = {}) => site.fetch(new Request('https://site.example.org' + path, opts))

test('Sites serves the real Persian page with local-only input and no privileged routes', async t => {
  const spy = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected network') })
  const response = await request('/')
  const html = await response.text()
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  assert.match(response.headers.get('content-security-policy'), /connect-src 'self'/)
  assert.match(html, /data-kc-sites="true"/)
  assert.match(html, /id="kc-file"/)
  assert.match(html, /id="kc-go"/)
  assert.doesNotMatch(html, /<iframe|fonts\.googleapis\.com|\/admin\/|data-kc-(?:linkedin|semantic|discover)="enabled"/)
  const code = await readFile('dist/server/index.js', 'utf8')
  assert.doesNotMatch(code, /OWNER_DB|KC_SESSION_KEY|__Host-karchin-admin|handleLinkedIn\(|handleSemantic\(|handleDiscover\(|@cf\/baai\/bge-m3/)
  assert.equal(await (await request('/', { method: 'HEAD' })).text(), '')
  assert.match(await (await request('/assets/pdfjs-license.txt')).text(), /Apache License/)
  for (const path of ['/api/jobs?preview=1', '/admin', '/admin/login', '/api/linkedin', '/api/semantic', '/api/discover',
    '/mcp', '/assets/other.mjs', '//outside.example.org/api/jobs', '/api%2Fjobs']) {
    assert.equal((await request(path)).status, 404)
  }
  for (const path of ['/', '/api/jobs', '/admin', '/api/linkedin', '/api/semantic', '/api/discover', '/mcp']) {
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
      assert.equal((await request(path, { method })).status, 405)
    }
  }
  assert.equal(spy.mock.callCount(), 0)
})

test('Sites uses fixed upstream reads with no browser headers or arbitrary destinations', async t => {
  const sample = sampleFeed()
  const spy = t.mock.method(globalThis, 'fetch', async () => Response.json(sample, {
    headers: { 'Set-Cookie': 'demo=ignored', 'X-Private-Fixture': 'ignored' }
  }))
  const response = await request('/api/jobs', { headers: {
    'Cookie': 'demo=local', 'Authorization': 'Demo', 'X-Private-Fixture': 'local'
  } })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('set-cookie'), null)
  assert.equal(response.headers.get('x-private-fixture'), null)
  assert.deepEqual(await response.json(), { jobs: sample.jobs })
  assert.equal(spy.mock.callCount(), 1)
  const [target, options] = spy.mock.calls[0].arguments
  assert.equal(target, 'https://karchin.arshiaxbt.workers.dev/api/jobs')
  assert.equal(options.method, 'GET')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.redirect, 'error')
  assert.deepEqual(Object.keys(options.headers), ['Accept'])
  assert.equal(options.body, undefined)
})

test('Compact feed accepts only the fixed public route and keeps compact hydration', async t => {
  const spy = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, 'https://karchin.arshiaxbt.workers.dev/api/jobs?compact=1')
    return Response.json({ jobs: [], ignored: 'untrusted' })
  })
  for (const path of ['/api/jobs?compact=1&x=1', '/api/jobs?compact=0', '/assets/vazirmatn.woff2?compact=1']) {
    assert.equal((await request(path)).status, 404)
  }
  assert.deepEqual(await (await request('/api/jobs?compact=1')).json(), {jobs:[],compact:true})
  assert.equal(spy.mock.calls.length, 1)
})

test('Sites rejects a redirect, malformed feed, network outage and a substituted PDF reader', async t => {
  const spy = t.mock.method(globalThis, 'fetch', async () => Response.redirect('https://example.org/'))
  assert.equal((await request('/api/jobs')).status, 503)
  spy.mock.mockImplementation(async () => Response.json({ other: [] }))
  assert.equal((await request('/api/jobs')).status, 503)
  for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
    const result = await request('/assets/' + file)
    assert.equal(result.status, 503)
    assert.equal(await result.text(), 'Public data unavailable')
  }
  spy.mock.mockImplementation(async () => { throw Error('offline') })
  assert.equal((await request('/api/jobs')).status, 503)
  assert.equal((await request('/')).status, 200)
})

test('installer preserves a separate manifest and the standalone Worker rebuilds without dependencies', async t => {
  const target = await mkdtemp(join(tmpdir(), 'karchin-sites-'))
  t.after(() => rm(target, { recursive: true, force: true }))
  const install = (...args) => execFileSync(process.execPath, ['sites/build.mjs', '--target', target, ...args],
    { stdio: 'pipe' })
  await mkdir(join(target, '.openai'))
  const path = join(target, '.openai', 'hosting.json')
  const saved = JSON.stringify({ project_id: 'synthetic-only', d1: null })
  await writeFile(path, saved)
  install()
  assert.equal(await readFile(path, 'utf8'), saved)
  assert.throws(() => install('--project-id', 'other-fixture'))
  const built = join(target, 'dist', 'server', 'index.js')
  const publicCode = await readFile('dist/server/index.js', 'utf8')
  assert.equal(await readFile(built, 'utf8'), publicCode)
  assert.ok(!publicCode.includes('synthetic-only'))
  await rm(built)
  execFileSync(process.execPath, ['build-karchin.mjs'], { cwd: target })
  assert.equal(await readFile(built, 'utf8'), publicCode)
  await writeFile(path, JSON.stringify({ project_id: 'synthetic-only', static: { directory: 'dist' } }))
  assert.throws(() => install())
  await rm(path)
  install('--project-id', 'synthetic-only')
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), { project_id: 'synthetic-only' })
})

test('the single-file download is byte-for-byte the tested standalone Worker', async () => {
  const output = await readFile('dist/server/index.js')
  const portable = await readFile('sites/karchin-worker.mjs')
  assert.ok(output.equals(portable), 'Regenerate the download with npm run package:sites')
})
