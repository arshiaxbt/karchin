// Local-only checks. An explicit stub records composer intentions without
// opening another application, sending mail, or touching the host clipboard.
import assert from 'node:assert/strict'
import { sampleFeed } from './fixtures.js'

async function scenario(browser, origin, width, height) {
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700,
    serviceWorkers: 'block', locale: 'fa-IR', reducedMotion: 'reduce'
  })
  const feed = sampleFeed(), errors = []
  let offline = false
  try {
    await context.addInitScript(() => {
      window.actions = []
      window.open = (url, frame, flags) => { window.actions.push([url,frame,flags]); return null }
      document.addEventListener('submit', event => { event.preventDefault(); window.actions.push(['submit']) }, true)
      Object.defineProperty(navigator, 'clipboard', { value: {writeText: async () => {}} })
    })
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url())
      if (req.method() !== 'GET' || /KCExample|contact-fixture|TestHistory|linkedin|example\.org|mail\.google/i.test(
        [req.url(),req.postData(),JSON.stringify(req.headers())].join(' '))) {
        errors.push('Unexpected data, upload, composer or profile request')
        return route.abort()
      }
      if (url.origin !== origin) {
        if (!['fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname)) errors.push('External network')
        return route.abort()
      }
      if (url.pathname === '/api/jobs') return offline ? route.abort() : route.fulfill({ json: feed })
      if (!['/', '/favicon.ico'].includes(url.pathname)) { errors.push('Unexpected route'); return route.abort() }
      return route.continue()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(6500)
    page.on('pageerror', () => errors.push('Unhandled page error'))
    const el = id => page.locator('#kc-' + id)
    const use = async id => width < 700 ? el(id).tap() : el(id).press('Enter')
    const cards = el('list').locator('article')
    const first = cards.first()
    const active = () => page.evaluate(() => window.actions)
    const tracks = () => page.evaluate(() => JSON.parse(localStorage.getItem('karchin-workspace-1') || '{}').tracks || [])
    const storage = () => page.evaluate(() => JSON.stringify([localStorage,sessionStorage]))
    const fit = async stage => {
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert.ok(extra <= 1, stage + ' overflow at ' + width)
    }
    const start = async () => {
      const ready = page.waitForResponse(r => r.url().startsWith(origin + '/api/jobs'))
      await page.goto(origin)
      await ready
      await page.waitForFunction(() => document.querySelector('#kc-city').options.length > 1)
    }
    await start()
    await use('linkbtn')
    await el('link').fill('https://www.linkedin.com/in/contact-fixture')
    assert.ok(!await el('linkfetch').isVisible())
    await el('linktools').locator('summary').first().click()
    const csv = (name, text) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) })
    await el('linkpair').setInputFiles([
      csv('Positions.csv','Company Name,Title,Description,Started On,Finished On\nTestHistory,Data Analyst,KCExample,Jan 2021,Feb 2024'),
      csv('Skills.csv','Name\nSQL\nPython')
    ])
    await el('linkdraft').waitFor()
    const proposal = await el('linkdraft').inputValue()
    assert.match(proposal, /Data Analyst/)
    assert.match(proposal, /SQL/)
    assert.doesNotMatch(proposal, /KCExample/)
    assert.equal(await el('text').inputValue(), '')
    await fit('paired files')
    await use('linkaccept')
    assert.match(await el('text').inputValue(), /SQL/)
    assert.doesNotMatch(await storage(), /KCExample|contact-fixture|TestHistory/)
    assert.deepEqual(errors, [])
    console.log('Assistant paired local profile review, no provider calls', width)

    await start()
    await use('ask')
    await el('asktext').fill('کارشناس فروش تلفنی در تهران می‌خواهم. فقط دورکاری.')
    await use('understand')
    await el('intentrole').waitFor()
    assert.match(await el('intentrole').inputValue(), /فروش/)
    assert.match(await el('intentcity').inputValue(), /تهران/)
    assert.equal(await el('intentmode').inputValue(), 'remote')
    assert.ok(!await el('results').isVisible())
    await fit('coach')
    await el('intentrole').fill('کارشناس فروش تلفنی')
    await use('confirmgoal')
    await first.waitFor()
    assert.match(await first.locator('h3').innerText(), /فروش/)
    assert.ok(await cards.count() === 1)
    await fit('confirmed goal')
    console.log('Assistant local coach editable role, city, remote and confirmation', width)

    await start()
    await use('sample')
    await first.waitFor()
    await el('dailywrap').locator('summary').first().click()
    const daily = name => page.locator('[data-daily-action="' + name + '"]')
    const seen = daily('seen')
    const picks = await seen.count()
    assert.ok(picks >= 1 && picks <= 3)
    assert.equal(await page.evaluate(() => localStorage.getItem('kc-daily-v1')), null)
    await seen.first().click()
    assert.equal(await page.evaluate(() => localStorage.getItem('kc-daily-v1')), null)
    await daily('remember').click()
    const record = await page.evaluate(() => localStorage.getItem('kc-daily-v1'))
    assert.ok(record && !/example\.org|فروش|کرمان|TestHistory/.test(record))
    const news = page.locator('[data-daily="signals"]')
    assert.match(await news.innerText(), /تضمین استخدام نیست/)
    assert.equal(await news.locator('article,.kc-intro').count(), 0)
    assert.ok(await news.locator('a').evaluateAll(links => links.every(a =>
      a.protocol === 'https:' && a.rel.includes('noopener') && a.referrerPolicy === 'no-referrer')))
    await fit('daily choices')
    await daily('forget').click()
    assert.equal(await page.evaluate(() => localStorage.getItem('kc-daily-v1')), null)
    console.log('Assistant daily choices, local opt-in, deletion and separate news', width)
    await el('dailywrap').locator('summary').first().click()
    await first.locator('.kc-intro').click()
    await use('email-open')
    const recipient = 'contact-fixture@example.org'
    await el('email-to').fill(recipient)
    await use('gmail')
    assert.deepEqual(await active(), [])
    await el('email-review').check()
    await el('introtext').fill('KCExample draft')
    assert.equal(await el('email-review').isChecked(), false)
    await use('mailto')
    assert.deepEqual(await active(), [])
    await el('email-review').check()
    await use('gmail')
    await use('mailto')
    const opened = await active()
    assert.deepEqual(opened.map(item => item[0]), ['https://mail.google.com/mail/?view=cm&fs=1','mailto:' + recipient])
    assert.ok(opened.every(row => row[1] === '_blank' && row[2].includes('noopener') && row[2].includes('noreferrer')))
    await use('confirm-sent')
    assert.deepEqual(await tracks(), [])
    await fit('email preparation')
    await el('email-sent').check()
    await use('confirm-sent')
    const sent = (await tracks())[0]
    assert.equal(sent.stage, 2)
    const days = key => (Date.parse(sent[key]) - Date.parse(sent.dates[2])) / 86400000
    assert.deepEqual([days('follow'),days('nextFollow')],[4,8])
    assert.doesNotMatch(await storage(), /KCExample|contact-fixture/)
    await use('reply-open')
    await el('reply-text').fill('Please schedule an interview. KCExample')
    await use('analyze-reply')
    assert.equal(await el('reply-kind').inputValue(), 'interview')
    assert.equal((await tracks())[0].stage, 2)
    await fit('manual reply')
    await use('confirm-reply')
    const reply = (await tracks())[0]
    assert.equal(reply.stage, 6)
    assert.ok(!reply.follow && !reply.nextFollow && !reply.dates[3])
    assert.doesNotMatch(await storage(), /KCExample|contact-fixture|Please schedule/)
    assert.equal(await el('reply-text').inputValue(), '')
    assert.deepEqual(await active(), opened)
    assert.equal(context.pages().length, 1)
    assert.deepEqual(errors, [])
    console.log('Assistant mock composer, manual confirmation, +4/+8, local reply and reminder cancellation', width)

    feed.jobs = ['تست پذیرش نرم افزار','پردازش متن با یادگیری ماشین'].map((skill,i) => ({
      ...feed.jobs[3], title:'Software Engineer', company:'نمونه '+i, url:'https://jobs.example.org/match/' + i,
      skills:[skill], skillEvidence:[{skill,kind:'mentioned'}]
    }))
    await start()
    await use('textbtn')
    await el('text').fill('Software Engineer\nDeveloped an LLM for support tickets')
    await use('go')
    await first.waitFor()
    assert.equal(await cards.count(), 2)
    const toggle = el('semantic-toggle')
    assert.ok(await toggle.isVisible())
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
    assert.match(await first.textContent(), /علم داده و یادگیری ماشین/)
    await use('semantic-toggle')
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
    const order = () => cards.evaluateAll(items => items.map(item => item.querySelector('a').href))
    const initialOrder = await order()
    assert.ok(initialOrder[0].endsWith('/0'))
    await use('semantic-toggle')
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
    assert.ok((await order())[0].endsWith('/1'))
    assert.match(await first.textContent(), /علم داده و یادگیری ماشین/)
    await fit('semantic')
    await use('semantic-toggle')
    assert.deepEqual(await order(), initialOrder)
    offline = true
    await use('sync')
    await el('offline').waitFor()
    await use('semantic-toggle')
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
    assert.ok((await order())[0].endsWith('/1'))
    assert.deepEqual(errors, [])
    console.log('Assistant semantic order, rationale, base restore and offline reuse', width)
  } finally {
    await context.close()
  }
}

export async function checkAssistant(browser, origin) {
  for (const [width,height] of [[360,800],[1280,900]]) await scenario(browser, origin, width, height)
}
