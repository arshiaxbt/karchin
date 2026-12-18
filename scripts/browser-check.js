// Optional browser acceptance checks on the synthetic preview. No production access.
import { checkSourceHealth } from './qa-source-health.mjs'
import { checkBilingual } from './qa-bilingual.mjs'
import { checkResume } from './qa-resume.mjs'
import { checkAssistant } from './qa-assistant.mjs'
import { checkSites } from './qa-sites.mjs'
import { checkAction } from './qa-action.mjs'
import { checkWorkflows } from './qa-workflows.mjs'
import { checkUX } from './qa-ux.mjs'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright-core'

const origin = 'http://127.0.0.1:8787'
const server = spawn(process.execPath, ['scripts/preview.js'], { stdio: ['ignore', 'pipe', 'inherit'] })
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
    if ([request.url(), request.postData() || '', JSON.stringify(request.headers())].some(v => v.includes(privateText))) {
      unexpected.push('private marker outside the page')
      return route.abort()
    }
    if (/^https?:$/.test(url.protocol) && (url.origin !== origin || request.method() !== 'GET')) {
      if (!['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname) || request.method() !== 'GET') {
        unexpected.push(request.method() + ' ' + url.origin)
      }
      return route.abort()
    }
    return route.continue()
  })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', e => errors.push(e.message))
  const ready = page.waitForResponse(r => r.url().startsWith(origin + '/api/jobs') && r.status() === 200)
  await page.goto(origin)
  await ready
  const fits = async () => assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth + 1), 'Horizontal overflow at ' + width)
  await fits()
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl')
  await page.locator('#kc-sample').press('Enter')
  const card = page.locator('#kc-list article').first()
  const action = card.locator('a').first()
  await action.waitFor()
  assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-heading')
  const title = await card.locator('h3').innerText()
  const name = await action.getAttribute('aria-label')
  assert.ok(name.includes(title) && name.includes('شرکت نمونه') && name.includes('jobs.example.org'))
  assert.equal(await page.locator('#kc-openfilter').getAttribute('aria-expanded'), 'false')
  const rect = await action.boundingBox()
  console.log('First action bottom at width', width, Math.ceil(rect.y + rect.height))
  assert.ok(rect.y >= 0 && rect.y + rect.height <= height, 'First action must fit on screen')
  await fits()
  await page.locator('#kc-edit').click()
  await page.locator('#kc-all').click()
  await page.locator('#kc-openfilter').click()
  await page.locator('#kc-city').selectOption({ label: 'تهران' })
  await page.locator('#kc-citymode').selectOption('must')
  await page.locator('#kc-apply').click()
  const cards = page.locator('#kc-list article')
  const count = await cards.count()
  assert.ok(count > 0 && count < 5)
  await card.locator('summary').first().click()
  await page.waitForFunction(() => document.querySelector('#kc-list details')?.open)
  await page.locator('#kc-saved').click()
  await page.locator('#kc-back').click()
  assert.equal(await cards.count(), count)
  assert.ok(await card.locator('details').first().evaluate(d => d.open))
  await page.locator('#kc-openfilter').click()
  assert.equal(await page.locator('#kc-city').inputValue(), 'تهران')
  await page.locator('#kc-reset').click()
  await page.locator('#kc-edit').click()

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
    assert.ok((await page.locator('#kc-preview').inputValue()).includes('SQL'))
    console.log('Parsed synthetic Chromium PDF through both same-origin modules')
  }

  async function upload(text) {
    await page.locator('#kc-file').setInputFiles({
      name: 'synthetic.txt', mimeType: 'text/plain', buffer: Buffer.from(text, 'utf8')
    })
    await page.waitForFunction(prefix =>
      document.querySelector('#kc-preview').value.includes(prefix) &&
      !document.querySelector('#kc-go').disabled, text.split(' ')[0])
    await page.locator('#kc-profile').waitFor({ state: 'visible' })
    const review = page.locator('#kc-review')
    if (await review.isVisible()) await review.check()
    await page.locator('#kc-go').click()
    await page.locator('#kc-list article h3').first().waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-heading')
    await fits()
  }
  await upload('حسابدار با سه سال تجربه حسابداری و تسلط بر Excel در تهران')
  assert.match(await page.locator('#kc-list article h3').first().innerText(), /حسابدار/)
  await page.locator('#kc-edit').click()
  await upload('Data Analyst with three years of experience in SQL and Power BI ' + privateText)
  assert.doesNotMatch(await page.locator('#kc-preview').inputValue(), /حسابدار/)
  assert.match(await page.locator('#kc-list article h3').first().innerText(), /Data Analyst/i)
  await page.locator('#kc-edit').click()
  assert.ok((await page.locator('#kc-preview').inputValue()).includes(privateText))
  assert.ok(await page.evaluate(marker =>
    !JSON.stringify(localStorage).includes(marker) && !JSON.stringify(sessionStorage).includes(marker), privateText))
  await page.locator('#kc-clear').click()
  assert.equal(await page.locator('#kc-preview').inputValue(), '')
  assert.equal(await page.locator('#kc-text').inputValue(), '')
  await page.locator('#kc-desk').click()
  const workspace = page.locator('.kc-workspace')
  const click = label => workspace.getByRole('button', { name: label, exact: true }).first().click()
  await click('ثبت یا ویرایش وضعیت')
  await workspace.locator('select').first().selectOption('2')
  await workspace.locator('textarea').last().fill('synthetic-note')
  await click('ذخیره در مرورگر')
  await workspace.locator('[data-board-card]').getByRole('button',{name:/^ویرایش برای .+ · .+ · .+/}).click()
  await workspace.locator('select').first().selectOption('3')
  await click('ذخیره در مرورگر')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('karchin-workspace-1') || '{}').tracks?.[0]?.stage === 3)
  await fits()
  await workspace.locator('[data-board-card]').getByRole('button',{name:/^آمادگی برای .+ · .+ · .+/}).click()
  const statement = 'تهیه گزارش فروش ماهانه'
  await workspace.locator('textarea').first().fill(statement)
  await click('مرتب‌سازی و بررسی خوانایی')
  const approved = workspace.locator('textarea[readonly]')
  assert.equal(await approved.inputValue(), '')
  await click('تأیید')
  assert.equal(await approved.inputValue(), statement)
  await click('رد')
  assert.equal(await approved.inputValue(), '')
  await click('داده‌های من')
  page.once('dialog', dialog => dialog.accept())
  await click('حذف همهٔ پیگیری‌ها، جست‌وجوها و تمرین‌ها')
  assert.equal(await page.evaluate(() => localStorage.getItem('karchin-workspace-1')), null)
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
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' })
  for (const [width, height] of [[360, 800], [390, 844], [1440, 900]]) await check(width, height)
  const failures = []
  for (const exercise of [checkSourceHealth, checkBilingual, checkWorkflows, checkAssistant, checkSites, checkAction, checkResume, checkUX]) {
    try { await exercise(browser, origin) }
    catch (error) { failures.push(error) }
  }
  if (failures.length) throw new AggregateError(failures, 'Browser acceptance checks failed')
} finally {
  server.kill()
  await browser?.close()
  if (process.env.GITHUB_ACTIONS === 'true' || process.env.CHECK_LIVE_ASSETS === '1') await checkAssets()
}
