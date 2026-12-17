// Additional acceptance checks on the loopback preview only. No production traffic.
import assert from 'node:assert/strict'
import { sampleFeed } from './fixtures.js'

export async function checkUX(browser, origin) {
  assert.equal(origin, 'http://127.0.0.1:8787')
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 },
    locale: 'fa-IR', serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: 'light' })
  const errors = []
  try {
    const rows = sampleFeed().jobs
    const sales = rows.find(j => j.title === 'کارشناس فروش تلفنی')
    assert.ok(sales)
    const longTitle = 'Frontend Developer (React + TypeScript) — برنامه‌نویس رابط کاربری برای سامانه گزارش‌گیری سازمانی'
    const extra = Array.from({length: 9}, (_, i) => ({
      ...sales, url: 'https://jobs.example.org/qa/' + i,
      title: i === 0 ? longTitle : i === 1 ? 'QA' : 'کارشناس امور اداری ' + i,
      company: 'شرکت آزمون ' + i, skills: [], requiredSkills: [], preferredSkills: []
    }))
    await ctx.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (req.method() !== 'GET' || url.origin !== origin) {
        if (req.method() !== 'GET') errors.push('Unexpected ' + req.method())
        return route.abort()
      }
      if (url.pathname !== '/api/jobs') return route.continue()
      // Keep server serialization for the fixtures, then extend just this browser's response.
      const response = await route.fetch({ maxRedirects: 0 })
      assert.equal(response.status(), 200)
      const payload = await response.json()
      const target = payload.jobs.find(j => j.title === sales.title)
      assert.ok(target)
      Object.assign(target, { requiredSkills: ['CRM', 'SQL'], preferredSkills: ['Excel', 'Python'],
        skills: ['CRM', 'SQL', 'Excel', 'Python'] })
      await route.fulfill({ json: { ...payload, jobs: [...extra, ...payload.jobs] } })
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', e => errors.push(e.message))
    const q = s => page.locator(s)
    const cards = q('#kc-list article')
    const enter = id => q('#kc-' + id).press('Enter')
    const settle = () => page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))
    const fits = async label => {
      await settle()
      const layout = await page.evaluate(() => ({
        width: innerWidth, scroll: document.documentElement.scrollWidth,
        clipped: [...document.querySelectorAll('#kc-list h3')].filter(e =>
          e.offsetWidth && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2)).length
      }))
      console.log('UX layout', label, layout)
      assert.ok(layout.scroll <= layout.width + 1 && !layout.clipped, label + ' reflow')
    }
    const ready = page.waitForResponse(r => r.url().startsWith(origin + '/api/jobs'))
    await page.goto(origin)
    await ready
    await page.waitForFunction(() => document.querySelector('#kc-city').options.length > 1)
    for (const colorScheme of ['light','dark']) {
      await page.emulateMedia({colorScheme})
      await settle()
      const ratio = await q('#kc-go').evaluate(e => {
        const lum = rgb => rgb.match(/\d+(\.\d+)?/g).slice(0,3).map(x => Number(x)/255)
          .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4)
          .reduce((sum,x,i) => sum + x*[.2126,.7152,.0722][i],0)
        const style = getComputedStyle(e)
        const a = lum(style.color), b = lum(style.backgroundColor)
        return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
      })
      console.log('UX primary text contrast', colorScheme, ratio.toFixed(2))
      assert.ok(ratio >= 4.5, 'Primary button text contrast')
    }
    await page.emulateMedia({colorScheme:'light'})
    await enter('all')
    await cards.first().waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-heading')
    assert.equal(await q('#kc-total').getAttribute('role'), 'status')
    await page.keyboard.press('Tab')
    assert.ok(await page.evaluate(() => document.activeElement.matches('button,a,input,summary,select') &&
      document.activeElement.matches(':focus-visible')), 'Keyboard reaches visible results control')
    await enter('openfilter')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-role')
    await q('#kc-city').selectOption({label:'تهران'})
    await q('#kc-citymode').selectOption('must')
    await enter('apply')
    assert.equal(await q('#kc-openfilter').getAttribute('aria-expanded'), 'false')
    await enter('more')
    assert.equal(await cards.count(), 10)
    const titles = await cards.locator('h3').allTextContents()
    assert.ok(titles.includes(longTitle) && titles.includes('QA'), 'Long mixed and short titles')
    assert.equal(await cards.filter({hasText:longTitle}).locator('h3').getAttribute('dir'), 'auto')
    await fits('360 RTL')
    // Text-only enlargement and equivalent CSS viewport of a 720 px window at 200%.
    // This does not exercise the browser toolbar zoom control.
    const base = await page.evaluate(() => document.documentElement.style.fontSize)
    await page.evaluate(() => { document.documentElement.style.fontSize='200%' })
    await fits('360 enlarged root type')
    await page.evaluate(v => { document.documentElement.style.fontSize=v },base)
    const detail = cards.nth(7).locator('details').first()
    await detail.locator('summary').first().press('Enter')
    await page.waitForFunction(() => document.querySelectorAll('#kc-list article')[7]?.querySelector('details')?.open)
    await settle()
    await detail.evaluate(e => e.scrollIntoView({block:'center',behavior:'instant'}))
    await settle()
    const y = await page.evaluate(() => scrollY)
    assert.ok(y > 300)
    // The header is not sticky. Avoid Playwright autoscrolling the viewport before
    // the click so this probes the application's saved offset, not Playwright's.
    await q('#kc-saved').evaluate(e => e.click())
    await enter('back')
    await settle()
    const delta = await page.evaluate(before => Math.abs(scrollY-before), y)
    console.log('UX saved return', {y,delta})
    assert.ok(delta <= 4, 'Scroll offset restored')
    assert.deepEqual(await cards.locator('h3').allTextContents(), titles)
    assert.ok(await detail.evaluate(e => e.open))
    assert.equal(await q('#kc-city').inputValue(),'تهران')
    await enter('edit')
    await enter('sample')
    const hit = cards.filter({hasText:sales.title}).first()
    await hit.locator('summary').first().press('Enter')
    const proof = await hit.innerText()
    for (const re of [/الزامی با شاهد در رزومه.*CRM/i,/الزامی، در متن شواهد کافی نیست.*SQL/i,
      /مزیت مشترک.*Excel/i,/مزیت بدون شاهد.*Python/i,/حقوق اعلام نشده/]) assert.match(proof,re)
    await enter('openfilter')
    await q('#kc-strict').check()
    await enter('apply')
    assert.equal(await cards.count(),0)
    assert.match(await q('#kc-list').innerText(),/با این شرط/)
    await enter('openfilter')
    await enter('reset')
    await hit.waitFor()
    await enter('edit')
    await enter('textbtn')
    await q('#kc-text').fill('تدریس ویولن کلاسیک و نوازندگی موسیقی برای هنرجویان کودک')
    await enter('go')
    assert.equal(await cards.count(),0)
    assert.match(await q('#kc-list').innerText(),/شواهد کافی/)
    await enter('edit')
    await enter('all')
    // Fresh server fixtures can be newer than the synthetic extensions.
    if (!await cards.filter({ hasText: longTitle }).count()) await enter('more')
    const unknown = cards.filter({hasText:longTitle}).first()
    await unknown.locator('summary').first().press('Enter')
    assert.match(await unknown.innerText(),/مهارت الزامی ثبت نشده/)
    await enter('edit')
    await enter('sample')
    await hit.locator('summary').first().press('Enter')
    await hit.getByRole('button',{name:/پیگیری و آمادگی/}).click()
    const work = q('#kc-workspace')
    const click = text => work.getByRole('button',{name:text,exact:true}).first().click()
    const line = 'پاسخ به مشتریان در فروشگاه و ثبت سفارش'
    await work.locator('textarea').first().fill(line)
    await click('مرتب‌سازی و بررسی خوانایی')
    await click('تأیید')
    await click('نامهٔ معرفی')
    const letter = await work.locator('textarea').first().inputValue()
    assert.ok(letter.includes(line))
    // The draft may cite a requirement as an employer question. It cannot turn that
    // reference into the candidate's skill or invent the sample's prior experience.
    const claims = letter.split('\n').filter(x => !x.includes('در آگهی به')).join('\n')
    assert.doesNotMatch(claims,/CRM|SQL|Excel|Python|سه سال|[0-9۰-۹]+\s*سال/i)
    assert.ok(!await page.evaluate(t => JSON.stringify(localStorage).includes(t),line))
    assert.deepEqual(errors,[])
    console.log('UX checks passed: keyboard, evidence, strict recovery, no matches, workspace fidelity')
  } finally {
    await ctx.close()
  }
}
