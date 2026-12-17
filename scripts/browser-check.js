// Optional browser acceptance checks on the synthetic preview. No production access.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright-core'

const origin = 'http://127.0.0.1:8787'
const server = spawn(process.execPath, ['scripts/preview.js'], { stdio: ['ignore', 'pipe', 'inherit'] })
let browser

async function check(width, height) {
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600,
    locale: 'fa-IR', serviceWorkers: 'block'
  })
  const unexpected = []
  const errors = []
  await context.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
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
  await upload('Data Analyst with three years of experience in SQL and Power BI')
  assert.doesNotMatch(await page.locator('#kc-preview').inputValue(), /حسابدار/)
  assert.match(await page.locator('#kc-list article h3').first().innerText(), /Data Analyst/i)
  await page.locator('#kc-edit').click()
  await page.locator('#kc-desk').click()
  const workspace = page.locator('.kc-workspace')
  const click = label => workspace.getByRole('button', { name: label, exact: true }).first().click()
  await click('ثبت یا ویرایش وضعیت')
  await workspace.locator('select').first().selectOption('2')
  await workspace.locator('textarea').last().fill('synthetic-note')
  await click('ذخیره در مرورگر')
  await click('ویرایش')
  await workspace.locator('select').first().selectOption('3')
  await click('ذخیره در مرورگر')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('karchin-workspace-1') || '{}').tracks?.[0]?.stage === 3)
  await fits()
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
} finally {
  server.kill()
  await browser?.close()
}
