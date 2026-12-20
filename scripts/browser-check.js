// Optional browser acceptance checks on the synthetic preview. No production access.
import { checkSourceHealth } from './qa-source-health.mjs'
import { checkResume } from './qa-resume.mjs'
import { checkUX } from './qa-ux.mjs'
import { checkSites } from './qa-sites.mjs'
import { checkV5Journeys } from './qa-v5-journeys.mjs'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright-core'

const origin = 'http://127.0.0.1:8787'
const server = spawn(process.execPath, ['scripts/preview.js'], { stdio: ['ignore', 'pipe', 'inherit'],env:{...process.env,KARCHIN_CLOUD_TEST:'1'} })
let browser

// Public, read-only digest check. Never send application data to deployed endpoints.
async function checkAssets() {
  let failed = false
  for (const [filename, expected] of [
    ['pdf.min.mjs', 'J/wqBXoA+SpDNK0G4X29clmRKVTp+392QAvMpf0ZCpw='],
    ['pdf.worker.min.mjs', 'G6oYRMicgKWyeXyRbnWrKSVL5G2OnLU8tjZNeq2EvjY=']
  ]) {
    const response = await fetch('https://karchin.arshiaxbt.workers.dev/assets/' + filename,
      { redirect: 'error', signal: AbortSignal.timeout(30000) })
    console.log('Live module', filename, response.status, response.headers.get('x-pdf-source'))
    if (response.status !== 200) { failed = true; continue }
    assert.match(response.headers.get('content-type'), /javascript/)
    const bytes = Buffer.from(await response.arrayBuffer())
    assert.equal(createHash('sha256').update(bytes).digest('base64'), expected)
    console.log('Verified the deployed digest of ' + filename)
  }
  assert.equal(failed, false, 'Both deployed library modules must be available')
}

async function checkRemovedRoutes() {
  for (const path of ['/salary', '/salary/', '/post-job', '/post-job/']) {
    const res = await fetch(origin + path, { redirect: 'manual' })
    assert.equal(res.status, 302, path + ' must redirect to /')
    assert.equal(res.headers.get('location'), '/', path + ' Location header')
  }
  for (const path of ['/api/salary', '/api/post-job']) {
    const res = await fetch(origin + path, { redirect: 'manual' })
    assert.equal(res.status, 404, path + ' must return 404')
  }
  console.log('Verified removed routes redirect cleanly (/salary, /post-job -> 302 /, APIs -> 404)')
}

async function check(width, height) {
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600,
    locale: 'fa-IR', serviceWorkers: 'block'
  })
  const unexpected = []
  const privateText = 'SyntheticPrivateMarker'
  const errors = []
  await context.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if(url.href===origin+'/api/cloud'&&request.method()==='POST'&&request.postDataJSON().consent==='cloud-v1')return route.continue()
    if ([request.url(), request.postData() || '', JSON.stringify(request.headers())].some(v => v.includes(privateText))) {
      unexpected.push('private marker outside the page')
      return route.abort()
    }
    if (/^https?:$/.test(url.protocol) && (url.origin !== origin || request.method() !== 'GET')) {
      unexpected.push(request.method() + ' ' + url.origin)
      return route.abort()
    }
    return route.continue()
  })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', e => {console.error(e.message);errors.push(e.message)})
  const ready = page.waitForResponse(r => r.url().startsWith(origin + '/api/jobs') && r.status() === 200)
  const docResponse = await page.goto(origin)
  assert.equal(docResponse.status(), 200)
  assert.match(docResponse.headers()['cache-control'] || '', /no-store/)
  await ready
  const fits = async () => assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth + 1), 'Horizontal overflow at ' + width)
  await fits()
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl')
  assert.equal(await page.locator('html').getAttribute('lang'), 'fa')

  // V3/V4 removed-feature & single-CTA contract
  for (const removed of [
    '#kc-all', '#kc-desk', '#kc-workspace', '#kc-discover', '#kc-discoverOpt', '#kc-ask', '#kc-stage',
    '#kc-filepanel', '#kc-review', '#kc-reviewwrap', '#kc-extractionnote', '#kc-extractioninfo',
    '#kc-fixsource', '#kc-check', '#kc-wipe', '#kc-sync', '#kc-feedstate', '#kc-info'
  ]) {
    assert.equal(await page.locator(removed).count(), 0, removed + ' must be removed in v4')
  }
  assert.equal(await page.locator('#kc-preview').getAttribute('aria-hidden'), 'true')
  assert.ok(await page.locator('#kc-preview').isHidden())
  assert.ok(await page.locator('#kc-foot-mcp').isVisible())
  assert.equal(await page.locator('#kc-go').count(), 1)
  assert.ok(await page.locator('#kc-go').isHidden())
  assert.ok(await page.locator('#kc-drop').isVisible())
  assert.equal(await page.locator('#kc-tab-text').getAttribute('aria-expanded'), 'false')
  assert.equal(await page.locator('#kc-li-url,#kc-li-toggle').count(),0)
  const paper = await page.locator('.folio-stage').boundingBox()
  assert.ok(paper && paper.width > 100 && paper.height > 120, 'Visible résumé artwork at ' + width)
  assert.ok(await page.locator('#kc-pane-file').isVisible())
  assert.ok(await page.locator('#kc-pane-text').isHidden())

  assert.equal(await page.locator('#kc-sample,#kc-roast-usesample,#kc-ai-undo').count(),0)
  for(const href of ['https://x.com/0xarshia','https://github.com/arshiaxbt/karchin'])assert.ok(await page.locator('#kc-foot a[href="'+href+'"]').isVisible())
  await page.locator('#kc-tab-text').click()
  await page.locator('#kc-text').fill('کارشناس فروش تلفنی با CRM')
  await page.locator('#kc-go').press('Enter')
  await page.waitForURL('**/results')
  const card = page.locator('#kc-list article').first()
  const action = card.locator('a.kc-orig-link').first()
  assert.equal(new URL(page.url()).pathname, '/results')
  await action.waitFor()
  assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-heading')
  const title = await card.locator('h3').innerText()
  const name = await action.getAttribute('aria-label')
  assert.ok(name.includes(title) && name.includes('jobs.example.org'), 'Action aria-label must identify job and destination host')
  assert.equal(await page.locator('#kc-openfilter').getAttribute('aria-expanded'), 'false')
  const rect = await action.boundingBox()
  console.log('First action bottom at width', width, Math.ceil(rect.y + rect.height))
  assert.ok(rect.y >= 0 && rect.y + rect.height <= height, 'First action must fit on screen')
  const jobTitle = card.locator('h3 .folio-position')
  const jobURL = new URL(await jobTitle.getAttribute('href'), page.url())
  assert.equal(jobURL.origin, origin)
  assert.match(jobURL.pathname, /^\/job\/[a-z0-9_-]+$/i)
  await jobTitle.press('Enter')
  assert.equal(page.url(), jobURL.href)
  if (width >= 960) {
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-detail-pane')
    assert.ok(await page.locator('#kc-detail-pane .folio-terms').isVisible())
  } else {
    await page.locator('#kc-detail-sheet[open] .folio-terms').waitFor({ state: 'visible' })
    assert.equal(await page.locator('#kc-sheet-title').innerText(), title)
    await page.keyboard.press('Escape')
    await page.locator('#kc-detail-sheet').waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.activeElement.matches('#kc-list h3 .folio-position'))
  }
  await fits()

  // V3 modals from sample results (Roast + Share Card) and header MCP modal
  await page.locator('#kc-mcp-open').click()
  const mcpModal = page.locator('#kc-mcp-modal')
  await mcpModal.waitFor({ state: 'visible' })
  assert.equal(new URL(page.url()).pathname, '/connect')
  assert.ok((await page.locator('#kc-mcp-cursor').getAttribute('href')).startsWith('cursor://'))
  assert.ok((await page.locator('#kc-mcp-vscode').getAttribute('href')).startsWith('vscode:mcp/install'))
  assert.equal(await mcpModal.locator('.kc-mcp-tile svg').count(), 4)
  await fits()
  await page.locator('#kc-mcp-close').click()
  await mcpModal.waitFor({ state: 'hidden' })

  await page.locator('#kc-roast-open').click()
  const roastModal = page.locator('#kc-roast-modal')
  await roastModal.waitFor({ state: 'visible' })
  assert.equal(new URL(page.url()).pathname, '/review')
  assert.ok((await page.locator('#kc-roast-body').innerText()).trim().length > 20)
  assert.ok(await page.locator('#kc-roast-exact').isHidden())
  assert.ok(await roastModal.locator('.cv-report').isVisible())
  assert.ok(await roastModal.locator('.cv-tips li').count() <= 3)
  await fits()
  await page.locator('#kc-roast-close').click()
  await roastModal.waitFor({ state: 'hidden' })
  const reviewDetails = card.locator('details.extra').first()
  await reviewDetails.locator('summary').first().click()
  await reviewDetails.getByText('بررسی رزومه برای این شغل', { exact: true }).click()
  await roastModal.waitFor({ state: 'visible' })
  assert.ok(await page.locator('#kc-roast-target-label').innerText())
  await page.locator('#kc-roast-run').click()
  await roastModal.locator('.cv-report').waitFor()
  await fits()
  await page.locator('#kc-roast-close').click()
  await roastModal.waitFor({ state: 'hidden' })
  await reviewDetails.locator('summary').first().click()

  await page.locator('#kc-sharecard').click()
  const shareModal = page.locator('#kc-share-modal')
  await shareModal.waitFor({ state: 'visible' })
  assert.equal(new URL(page.url()).pathname, '/share')
  const dims = await page.locator('#kc-share-canvas').evaluate(c => [c.width, c.height])
  assert.deepEqual(dims, [1200, 630])
  await page.locator('#kc-share-theme-light').click()
  assert.equal(await page.locator('#kc-share-theme-light').getAttribute('aria-pressed'), 'true')
  await page.locator('#kc-share-theme-dark').click()
  assert.equal(await page.locator('#kc-share-theme-dark').getAttribute('aria-pressed'), 'true')
  await fits()
  await page.locator('#kc-share-close').click()
  await shareModal.waitFor({ state: 'hidden' })

  // Multi-role text entry via #kc-tab-text + #kc-text (replaces removed #kc-all)
  await page.locator('#kc-home').click()
  await page.locator('#kc-text').fill('کارشناس فروش تلفنی و حسابدار و Frontend Developer و DevOps Engineer و Data Analyst')
  await page.locator('#kc-go').click()
  const cards = page.locator('#kc-list article')
  await cards.first().waitFor()
  assert.equal(await cards.count(), 5)

  // Employment / Freelance / All switcher (#kc-typeseg)
  await page.locator('#kc-typeseg button[data-jobtype="employment"]').click()
  assert.equal(await page.locator('#kc-typeseg button[data-jobtype="employment"]').getAttribute('aria-pressed'), 'true')
  assert.equal(await cards.count(), 5)
  await page.locator('#kc-typeseg button[data-jobtype="freelance"]').click()
  assert.equal(await page.locator('#kc-typeseg button[data-jobtype="freelance"]').getAttribute('aria-pressed'), 'true')
  assert.equal(await cards.count(), 0)
  await page.locator('#kc-typeseg button[data-jobtype="all"]').click()
  assert.equal(await page.locator('#kc-typeseg button[data-jobtype="all"]').getAttribute('aria-pressed'), 'true')
  await cards.first().waitFor()

  // City filter, details preservation, bookmark save/remove via #kc-saved
  await page.locator('#kc-openfilter').click()
  await page.locator('#kc-city').selectOption({ label: 'تهران' })
  await page.locator('#kc-citymode').selectOption('must')
  await page.locator('#kc-apply').click()
  const count = await cards.count()
  assert.ok(count > 0 && count < 5)
  await card.locator('.pin').click()
  assert.equal(await card.locator('.pin').getAttribute('aria-pressed'), 'true')
  assert.equal((await page.locator('#kc-savedcount').innerText()).trim(), '۱')
  await card.locator('summary').first().click()
  await page.waitForFunction(() => document.querySelector('#kc-list details')?.open)
  await page.locator('#kc-saved').click()
  assert.equal(await page.locator('#kc-altbody article').count(), 1)
  await page.locator('#kc-back').click()
  assert.equal(await cards.count(), count)
  assert.ok(await card.locator('details').first().evaluate(d => d.open))
  await card.locator('.pin').click()
  assert.equal(await card.locator('.pin').getAttribute('aria-pressed'), 'false')
  assert.equal((await page.locator('#kc-savedcount').innerText()).trim(), '')
  await page.locator('#kc-openfilter').click()
  assert.equal(await page.locator('#kc-city').inputValue(), 'تهران')
  await page.locator('#kc-reset').click()
  await page.locator('#kc-home').click()
  await page.locator('#kc-text').fill('')
  await page.locator('#kc-tab-text').click()
  assert.ok(await page.locator('#kc-drop').isVisible())

  if (width === 1440) {
    const print = await context.newPage()
    await print.setContent('<p>Data Analyst with SQL and Power BI</p><p>Three years of experience</p>')
    const buffer = await print.pdf()
    const verified = ['pdf.min.mjs', 'pdf.worker.min.mjs'].map(filename =>
      page.waitForResponse(response => response.url() === origin + '/assets/' + filename, { timeout: 45000 }))
    await print.close()
    await page.locator('#kc-file').setInputFiles({ name: 'synthetic.pdf', mimeType: 'application/pdf', buffer })
    for (const response of await Promise.all(verified)) {
      assert.equal(response.status(), 200)
      if (process.env.KARCHIN_OFFLINE === '1') assert.equal(response.headers()['x-pdf-source'], 'd1')
    }
    await page.waitForFunction(() => document.querySelector('#kc-preview').value.includes('Data Analyst'),
      null, { timeout: 50000 })
    assert.ok(await page.locator('#kc-file-pill').isVisible(), 'Uploaded file pill must be visible')
    assert.ok(await page.locator('#kc-file-pill-meta').isVisible(), 'Uploaded file pill meta must be visible')
    assert.ok((await page.locator('#kc-file-pill-meta').innerText()).trim().length > 0)
    assert.ok(await page.locator('#kc-preview').isHidden(), 'Raw preview must stay hidden on PDF upload')
    assert.equal(await page.locator('#kc-filepanel').count(), 0, 'Raw file panel must stay removed')
    assert.equal((await page.locator('#kc-file-pill-name').innerText()).trim(), 'synthetic.pdf')
    assert.ok((await page.locator('#kc-preview').evaluate(el => el.value)).includes('SQL'))
    await page.locator('#kc-file-pill-rm').click()
    assert.ok(await page.locator('#kc-drop').isVisible())
    assert.equal(await page.locator('#kc-preview').evaluate(el => el.value), '')
    console.log('Parsed synthetic Chromium PDF through both same-origin modules with sleek pill UI')
  }

  async function upload(text, name = 'synthetic.txt', mimeType = 'text/plain') {
    await page.locator('#kc-file').setInputFiles({
      name, mimeType, buffer: Buffer.from(text, 'utf8')
    })
    await page.waitForFunction(prefix =>
      document.querySelector('#kc-preview').value.includes(prefix) &&
      !document.querySelector('#kc-go').disabled, text.split(' ')[0])
    await page.locator('#kc-file-pill').waitFor({ state: 'visible' })
    assert.ok(await page.locator('#kc-file-pill-meta').isVisible())
    assert.equal((await page.locator('#kc-file-pill-name').innerText()).trim(), name)
    assert.ok(await page.locator('#kc-preview').isHidden(), 'Raw preview stays hidden on upload: ' + name)
    assert.equal(await page.locator('#kc-review').count(), 0)
    await page.locator('#kc-go').click()
    await page.locator('#kc-list article h3').first().waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-heading')
    await fits()
  }
  await upload('حسابدار با سه سال تجربه حسابداری و تسلط بر Excel در تهران')
  assert.match(await page.locator('#kc-list article h3').first().innerText(), /حسابدار/)
  await page.locator('#kc-home').click()
  await upload('Data Analyst with three years of experience in SQL and Power BI ' + privateText)
  assert.doesNotMatch(await page.locator('#kc-preview').evaluate(el => el.value), /حسابدار/)
  assert.match(await page.locator('#kc-list article h3').first().innerText(), /Data Analyst/i)
  await page.locator('#kc-home').click()
  assert.ok((await page.locator('#kc-preview').evaluate(el => el.value)).includes(privateText))
  assert.ok(await page.evaluate(marker =>
    !JSON.stringify(localStorage).includes(marker) && !JSON.stringify(sessionStorage).includes(marker), privateText))
  await page.locator('#kc-file-pill-rm').click()
  assert.equal(await page.locator('#kc-preview').evaluate(el => el.value), '')
  assert.equal(await page.locator('#kc-text').evaluate(el => el.value), '')
  assert.ok(await page.locator('#kc-drop').isVisible())

  if (width === 1440) {
    await upload('DevOps Engineer with Docker and Kubernetes in Tehran', 'synthetic.md', 'text/markdown')
    assert.match(await page.locator('#kc-list article h3').first().innerText(), /DevOps/i)
    await page.locator('#kc-home').click()
    await page.locator('#kc-file-pill-rm').click()
    console.log('Verified Markdown (.md) resume upload pill and matching')
  }

  assert.deepEqual(unexpected, [])
  assert.deepEqual(errors, [])
  await context.close()
  console.log('Passed browser checks at ' + width + 'x' + height)
}

try {
  let listening = false
  server.stdout.on('data', chunk => { if (String(chunk).includes(origin)) listening = true })
  for (let i = 0; i < 100 && !listening && server.exitCode === null; i++) await sleep(100)
  assert.ok(listening && server.exitCode === null, 'The preview needs an available loopback port 8787')
  await checkRemovedRoutes()
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' })
  for (const [width, height] of [[320, 800], [360, 800], [390, 844], [768, 1024], [1280, 860], [1440, 900]]) await check(width, height)
  const failures = []
  for (const exercise of [checkSourceHealth, checkResume, checkUX, checkSites, checkV5Journeys]) {
    try { await exercise(browser, origin) }
    catch (error) { console.error(error); failures.push(error) }
  }
  if (failures.length) throw new AggregateError(failures, 'Browser acceptance checks failed')
} finally {
  server.kill()
  await browser?.close()
  if (process.env.GITHUB_ACTIONS === 'true' || process.env.CHECK_LIVE_ASSETS === '1') await checkAssets()
}
