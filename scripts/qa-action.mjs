// Loopback only. All names, roles, URLs and candidate facts are synthetic.
// Nothing in this suite controls the host clipboard or contacts an employer.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { sampleFeed } from './fixtures.js'

const company = 'فناوری سبز پارس'
const other = 'شرکت آزمایشی آبی'
const title = 'کارشناس فروش تلفنی'
const marker = 'KCActionPrivate'
const cv = 'کارشناس فروش تلفنی در تهران. سابقهٔ کار با CRM برای ثبت درخواست مشتریان.' +
  '\n' + marker + ' · demo-candidate@example.org'

function actionFeed() {
  const payload = sampleFeed()
  const template = payload.jobs.find(job => job.title === title)
  const now = Date.now()
  payload.jobs = [company, company, other, 'نمونه یک', 'نمونه دو', 'نمونه سه', 'نمونه چهار'].map((org, i) => ({
    ...template, company: org, employerDisclosed: i !== 3, title: i === 1 ? 'کارشناس فروش تلفنی سازمانی' : title,
    sourceName: 'نمونه', skills: ['CRM', 'SQL', 'Excel'], requiredSkills: ['CRM', 'SQL'],
    preferredSkills: ['Excel'], url: 'https://jobs.example.org/action/' + (i + 1),
    lastSeen: new Date(now - (i + 1) * 60000).toISOString()
  }))
  return payload
}

async function exercise(browser, origin, width, height) {
  assert.equal(new URL(origin).hostname, '127.0.0.1')
  const mobile = width < 700
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: 'fa-IR',
    serviceWorkers: 'block', reducedMotion: 'reduce', acceptDownloads: true
  })
  try {
    await context.addInitScript(() => {
      const state = window.qaAction = { copies: [], sends: 0 }
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async text => {
          if (state.denyCopy) throw new DOMException('Clipboard blocked', 'NotAllowedError')
          state.copies.push(text)
        } }
      })
      document.addEventListener('submit', event => { state.sends++; event.preventDefault() }, true)
      window.open = () => { state.sends++; return null }
    })
    const errors = []
    const feed = actionFeed()
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url())
      const data = [url.href, request.postData(), JSON.stringify(request.headers())].join(' ')
      if (request.method() !== 'GET' || /KCActionPrivate|demo-candidate|example\.org\/action|KCManual/.test(data)) {
        errors.push('Unexpected private data, write or job navigation')
        return route.abort()
      }
      if (url.origin !== origin) {
        if (!['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) errors.push('Unexpected network origin')
        return route.abort()
      }
      if (url.pathname === '/api/jobs') return route.fulfill({ json: feed })
      if (!['/', '/favicon.ico'].includes(url.pathname)) {
        errors.push('Unknown local route')
        return route.abort()
      }
      return route.continue()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', () => errors.push('Unhandled browser error'))
    const el = id => page.locator('#kc-' + id)
    const cards = el('list').locator('article')
    const enter = locator => mobile ? locator.tap() : locator.press('Enter')
    const use = id => enter(el(id))
    const wait = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    const ready = async () => {
      const feedLoaded = page.waitForResponse(r => r.url().startsWith(origin + '/api/jobs'))
      await page.goto(origin)
      await feedLoaded
      await page.waitForFunction(() => document.querySelector('#kc-city').options.length > 1)
      await wait()
    }
    const geometry = async (name, locator, inView = true) => {
      await locator.waitFor()
      await wait()
      const view = await locator.evaluate(node => {
        const r = node.getBoundingClientRect()
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return {
          left: Math.floor(r.left), right: Math.ceil(r.right), top: Math.floor(r.top),
          bottom: Math.ceil(r.bottom), overflow: document.documentElement.scrollWidth - innerWidth,
          reachable: !!top && node.contains(top)
        }
      })
      console.log('Action layout', width, name, JSON.stringify(view))
      assert.ok(view.overflow <= 1 && view.left >= -1 && view.right <= width + 1, name + ' horizontal fit')
      if (inView) assert.ok(view.top >= -1 && view.bottom <= height + 1 && view.reachable, name + ' initial visibility')
    }
    // Retain only dimensions and a non-blank check. No screenshot files or uploads.
    const rendered = async (name) => {
      const shot = await page.screenshot({ type: 'png', scale: 'css', animations: 'disabled' })
      assert.equal(shot.readUInt32BE(16), width)
      assert.equal(shot.readUInt32BE(20), height)
      assert.ok(shot.length > 4000, name + ' unexpectedly blank')
      return shot
    }
    const storage = () => page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
    const tracks = () => page.evaluate(() => JSON.parse(localStorage.getItem('karchin-workspace-1') || '{}').tracks || [])
    const copies = () => page.evaluate(() => window.qaAction.copies)
    const intro = el('introtext'), follow = el('followtext')
    const first = cards.filter({ hasText: company }).first()
    const draftButton = first.locator('.kc-intro')
    await ready()
    await geometry('entry', el('go'))
    assert.ok(await el('go').isEnabled())
    const start = await rendered('entry')
    await geometry('sample', el('sample'), false)
    await use('sample')
    await first.waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-heading')
    assert.equal(await cards.count(), 5)
    assert.equal(await el('list').locator('.kc-rank').count(), 3)
    await geometry('sample result', first.locator('a').first())
    await geometry('draft action', draftButton, false)
    const results = await rendered('sample')
    assert.ok(!start.equals(results))
    await enter(draftButton)
    await intro.waitFor()
    assert.ok(!results.equals(await rendered('draft')))
    assert.ok((await intro.inputValue()).includes(company))
    assert.equal((await copies()).length, 0)
    assert.equal((await tracks()).length, 0)
    assert.equal(await page.evaluate(() => window.qaAction.sends), 0)
    await geometry('sample draft', intro, false)
    console.log('Action sample to personal draft in two activations', width)

    // Use a fresh session for the actual candidate so no sample claims can carry over.
    await ready()
    if (!await el('text').isVisible()) await use('textbtn')
    await el('text').fill(cv)
    await use('go')
    await first.waitFor()
    await use('target')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-role')
    await el('role').fill(title)
    await use('apply')
    await first.waitFor()
    assert.ok((await el('summary').innerText()).includes(title))
    await enter(first.locator('.kc-company'))
    assert.equal(await cards.count(), 2)
    assert.ok((await cards.allTextContents()).every(t => t.includes(company)))
    await use('companychip')
    await cards.filter({ hasText: other }).first().waitFor()
    await enter(draftButton)
    await intro.waitFor()
    const initial = await intro.inputValue()
    assert.ok(initial.includes(company) && /فروش تلفنی/.test(initial) && /CRM/i.test(initial))
    assert.doesNotMatch(initial, /SQL|Excel|KCActionPrivate|demo-candidate|@|[۰-۹0-9٪%]|سه سال|مدرک|افزایش فروش/i)
    assert.match(await el('evidence').innerText(), /CRM/i)
    assert.match(await el('evidence').innerText(), /SQL/i)
    assert.match(await el('destination').innerText(), /jobs\.example\.org/)
    assert.equal(await el('destination').locator('a, button, form').count(), 0)
    assert.equal(await el('workspace').locator('a[href^="mailto:"],a[href^="tel:"]').count(), 0)
    const proof = 'ثبت درخواست‌های گروه آزمایشی در CRM'
    await el('achievement').fill(proof)
    assert.equal(await intro.inputValue(), initial)
    await use('addproof')
    assert.ok((await intro.inputValue()).includes(proof))
    const edited = (await intro.inputValue()) + '\nKCManualIntro'
    await geometry('personal draft', intro, false)
    await intro.fill(edited)
    await use('followup')
    await follow.waitFor()
    assert.equal(await intro.inputValue(), edited)
    await geometry('follow-up', follow, false)
    assert.doesNotMatch(await follow.inputValue(), /SQL|KCActionPrivate|demo-candidate|@|سه سال/i)
    const next = 'پیگیری آزمایشی KCManualFollow'
    await follow.fill(next)
    assert.deepEqual(await copies(), [])
    if (!mobile) {
      await page.evaluate(() => { window.qaAction.denyCopy = true })
      await use('copyintro')
      assert.equal(await intro.evaluate(e => document.activeElement === e &&
        e.selectionStart === 0 && e.selectionEnd === e.value.length), true)
      assert.deepEqual(await copies(), [])
      await page.evaluate(() => { window.qaAction.denyCopy = false })
    }
    await use('copyintro')
    await use('copyfollow')
    assert.deepEqual(await copies(), [edited, next])
    assert.deepEqual(await tracks(), [])
    await el('followdate').fill('2034-07-08')
    await el('trackstage').selectOption('1')
    await use('savefollow')
    const saved = await tracks()
    assert.equal(saved.length, 1)
    assert.equal(saved[0].company, company)
    assert.equal(saved[0].stage, 1)
    assert.equal(saved[0].follow, '2034-07-08')
    assert.ok(!saved[0].dates?.[2], 'No inferred submission')
    assert.doesNotMatch(await storage(), /KCActionPrivate|demo-candidate|KCManual|گروه آزمایشی/)
    const pull = page.waitForEvent('download')
    await use('calendar')
    const download = await pull
    const calendar = await readFile(await download.path(), 'utf8')
    assert.match(calendar, /DTSTART;VALUE=DATE:20340708/)
    assert.match(calendar, /CLASS:PRIVATE/)
    assert.doesNotMatch(calendar, /KCManual|KCActionPrivate|فناوری سبز پارس|example\.org|ATTENDEE|ORGANIZER/)
    await download.delete()
    await el('trackstage').selectOption('6')
    await use('savefollow')
    assert.equal((await tracks())[0].stage, 6)
    assert.ok(!await el('calendar').isVisible() || await el('calendar').isDisabled())
    await use('return')
    await enter(cards.filter({ hasText: other }).first().locator('.kc-intro'))
    await intro.waitFor()
    assert.ok((await intro.inputValue()).includes(other))
    assert.doesNotMatch(await intro.inputValue(), /KCManual|گروه آزمایشی|فناوری سبز پارس/)
    await use('return')
    await enter(draftButton)
    assert.equal(await intro.inputValue(), edited)
    await use('return')
    const privateJob = cards.filter({ has: page.locator('a[href="https://jobs.example.org/action/4"]') })
    await privateJob.waitFor()
    assert.equal(await privateJob.locator('.kc-company').count(), 0)
    await enter(privateJob.locator('.kc-intro'))
    assert.match(await intro.inputValue(), /سلام به تیم جذب/)
    assert.doesNotMatch(await intro.inputValue(), /نمونه یک|فناوری سبز پارس|KCManual/)
    assert.match(await el('destination').innerText(), /نام کارفرما اعلام نشده/)
    assert.equal(await page.evaluate(() => window.qaAction.sends), 0)
    assert.equal(context.pages().length, 1)
    await ready()
    assert.equal((await tracks())[0].stage, 6)
    await page.locator('footer details').filter({has:el('wipe')}).locator('summary').click()
    page.once('dialog', dialog => dialog.accept())
    await use('wipe')
    assert.deepEqual(await tracks(), [])
    assert.deepEqual(errors, [])
    console.log('Action draft edits, evidence, company, no send, local stage, calendar, reply, wipe passed', width)
  } finally {
    await context.close()
  }
}

export async function checkAction(browser, origin) {
  const failures = []
  for (const [width, height] of [[360, 800], [390, 844], [1280, 900]]) {
    try { await exercise(browser, origin, width, height) }
    catch (error) { failures.push(error) }
  }
  if (failures.length) throw new AggregateError(failures, 'Job action checks failed')
}
