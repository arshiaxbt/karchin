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

    await ctx.addInitScript(() => {
      const ai = window.fixtureAI = {calls:0,sent:[],mode:'unavailable'}
      Object.defineProperty(window,'LanguageModel',{configurable:true,value:{
        availability:async()=>{ai.calls++;return ai.mode},
        create:async()=>({
          prompt:(text,{signal})=>new Promise((resolve,reject)=>{
            ai.sent.push(text)
            signal.addEventListener('abort',()=>reject(new DOMException('Stopped','AbortError')),{once:true})
          }),
          destroy(){}
        })
      }})
      const alerts=window.fixtureAlert={permissions:0,hits:0,deliveries:[]}
      Object.defineProperty(window,'Notification',{configurable:true,value:class {
        static permission='default'
        static async requestPermission(){
          alerts.permissions++
          this.permission=alerts.permissions===1?'denied':'granted'
          return this.permission
        }
        constructor(title, options){alerts.deliveries.push([title,options.body])}
      }})
      document.addEventListener('DOMContentLoaded',()=>{
        const target=document.querySelector('#kc-notice')
        if(target)new MutationObserver(()=>{
          if(target.textContent.includes('یادآور آزمون'))alerts.hits++
        }).observe(target,{childList:true,subtree:true,characterData:true})
      })
    })
    let outage=false, added=0
    await ctx.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (/KCPrivateMarker|kc-synthetic-fixture|linkedin\.com/i.test([req.url(),req.postData(),JSON.stringify(req.headers())].join(' '))) {
        errors.push('Private marker or LinkedIn request attempted')
        return route.abort()
      }
      if (req.method() !== 'GET' || url.origin !== origin) {
        if (req.method() !== 'GET') errors.push('Unexpected ' + req.method())
        return route.abort()
      }
      if (url.pathname !== '/api/jobs') return route.continue()
      // Keep server serialization for the fixtures, then extend just this browser's response.
      if (outage) return route.abort('internetdisconnected')
      const response = await route.fetch({ maxRedirects: 0 })
      assert.equal(response.status(), 200)
      const payload = await response.json()
      const target = payload.jobs.find(j => j.title === sales.title)
      assert.ok(target)
      Object.assign(target, { requiredSkills: ['CRM', 'SQL'], preferredSkills: ['Excel', 'Python'],
        skills: ['CRM', 'SQL', 'Excel', 'Python'] })
      await route.fulfill({ json: { ...payload, jobs: [...extra, ...payload.jobs, ...Array.from({length:added},(_,i)=>({...target,company:"جدید "+i,url:"https://jobs.example.org/new/"+i}))] } })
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
    await textContrast(page,'home')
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
    await zoomChecks(page,fits,origin)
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

    // Verify both consent and failure paths with deterministic local test doubles.
    // Neither a real model download nor a real OS notification is allowed here.
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#kc-city').options.length>1)
    await enter('linkbtn')
    await q('#kc-link').fill('https://www.linkedin.com/in/kc-synthetic-fixture/')
    await page.waitForFunction(()=>document.querySelector('#kc-openprofile')?.href==='https://www.linkedin.com/in/kc-synthetic-fixture/')
    assert.equal(await q('#kc-openprofile').getAttribute('target'),'_blank')
    await enter('go')
    assert.ok(await q('#kc-text').isVisible())
    assert.equal(await cards.count(),0)
    const cv = 'کارشناس فروش تلفنی مسلط به CRM و Excel\nKCPrivateMarker'
    await q('#kc-text').fill(cv)
    await enter('go')
    await hit.waitFor()
    await enter('openfilter')
    await q('#kc-city').selectOption({label:'تبریز'})
    await q('#kc-citymode').selectOption('prefer')
    await q('#kc-strict').check()
    await enter('apply')
    assert.equal(await cards.count(),0)
    await q('#kc-chips button').filter({hasText:'الزام'}).first().press('Enter')
    await hit.waitFor()
    assert.match(await q('#kc-chips').innerText(),/تبریز/)
    await hit.locator('summary').first().press('Enter')
    assert.match(await hit.innerText(),/تفاوت با ترجیحات.*شهر|شهر.*(متفاوت|برآورده|ناهماهنگ)/)
    await textContrast(page,'filtered details')
    const heading = await hit.locator('h3').innerText()
    outage=true
    await enter('sync')
    await q('#kc-offline').waitFor({state:'visible'})
    await q('#kc-retry').waitFor()
    assert.equal(await q('#kc-text').inputValue(),cv)
    assert.match(await q('#kc-chips').innerText(),/تبریز/)
    outage=false
    await enter('retry')
    await q('#kc-offline').waitFor({state:'hidden'})
    await hit.waitFor()
    assert.equal(await hit.locator('h3').innerText(),heading)
    assert.equal(await q('#kc-text').inputValue(),cv)
    assert.equal(await q('#kc-city').inputValue(),'تبریز')
    assert.equal(await q('#kc-citymode').inputValue(),'prefer')
    await q('#kc-aimodule summary').press('Enter')
    assert.ok((await q('#kc-aisummary').innerText()).length>0)
    assert.doesNotMatch(await q('#kc-aisummary').innerText(),/KCPrivateMarker|kc-synthetic-fixture/i)
    assert.equal(await page.evaluate(()=>window.fixtureAI.calls),0)
    await enter('ai')
    await page.waitForFunction(()=>!document.querySelector('#kc-ai').disabled)
    assert.match(await q('#kc-aires').innerText(),/آماده نیست|دسترس نیست/)
    assert.equal(await page.evaluate(()=>window.fixtureAI.sent.length),0)
    await page.evaluate(()=>{window.fixtureAI.mode='available'})
    await enter('ai')
    await page.waitForFunction(()=>window.fixtureAI.sent.length===1)
    await enter('aistop')
    assert.match(await q('#kc-aires').innerText(),/متوقف/)
    await enter('ai')
    await page.waitForFunction(()=>document.querySelector('#kc-aires').innerText.includes('زمان پاسخ مدل تمام شد'),null,{timeout:16000})
    assert.ok(await q('#kc-ai').isEnabled())
    const prompts=await page.evaluate(()=>window.fixtureAI.sent)
    assert.equal(prompts.length,2)
    assert.ok(prompts.every(t=>!(/KCPrivateMarker|kc-synthetic-fixture/i.test(t))))
    assert.equal(await hit.locator('h3').innerText(),heading)
    console.log('UX isolated LinkedIn handoff, preference removal, retry, AI opt-in, unavailable, cancellation and timeout passed')
    await enter('desk')
    await click('جست‌وجوهای من')
    await click('افزودن جست‌وجو')
    await work.locator('input[type=text]').nth(0).fill('یادآور آزمون')
    await work.locator('input[type=text]').nth(1).fill('فروش')
    const frequency=work.locator('select').filter({has:page.locator('option[value=poll]')}).first()
    assert.equal(await frequency.inputValue(),'off')
    await frequency.selectOption('poll')
    await click('ذخیره در مرورگر')
    await work.getByRole('button',{name:'توقف یادآوری'}).first().waitFor()
    const poll = async () => {
      const res=page.waitForResponse(r=>r.url().startsWith(origin+'/api/jobs')&&r.status()===200)
      await enter('sync')
      await res
      await page.waitForFunction(()=>!document.querySelector('#kc-sync').disabled)
      await settle()
    }
    assert.equal(await page.evaluate(()=>window.fixtureAlert.permissions),0)
    await enter('notify')
    await page.waitForFunction(()=>document.querySelector('#kc-notice').textContent.includes('اجازهٔ اعلان داده نشد'))
    assert.equal(await q('#kc-notify').getAttribute('aria-pressed'),'false')
    await enter('notify')
    await page.waitForFunction(()=>document.querySelector('#kc-notify').getAttribute('aria-pressed')==='true')
    await page.bringToFront()
    added=1
    await poll()
    assert.match(await q('#kc-notice').innerText(),/یادآور آزمون.*۱/)
    await poll()
    assert.equal(await page.evaluate(()=>window.fixtureAlert.hits),1)
    await click('توقف یادآوری')
    added=2
    await poll()
    const alertStats=await page.evaluate(()=>window.fixtureAlert)
    assert.deepEqual([alertStats.hits,alertStats.permissions,alertStats.deliveries.length],[1,2,1])
    assert.doesNotMatch(JSON.stringify(alertStats.deliveries),/یادآور آزمون|فروش|KCPrivateMarker/)
    await enter('notify')
    assert.equal(await q('#kc-notify').getAttribute('aria-pressed'),'false')
    await click('ویرایش')
    await frequency.selectOption('poll')
    await click('ذخیره در مرورگر')
    await work.getByRole('button',{name:'توقف یادآوری'}).first().waitFor()
    added=3
    await poll()
    // The saved search is active again. In-page results continue, OS alerts stay off.
    const resumed=await page.evaluate(()=>window.fixtureAlert)
    assert.deepEqual([resumed.hits,resumed.permissions,resumed.deliveries.length],[2,2,1])
    console.log('UX mock browser alerts: denied then consented; unique generic delivery, repeat suppressed, pause and opt-out')
    assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(localStorage)),/KCPrivateMarker|kc-synthetic-fixture/)
    console.log('UX explicit local alert, no duplicates, pause, no unsolicited permission request')
    assert.deepEqual(errors,[])
    console.log('UX checks passed: keyboard, evidence, strict recovery, no matches, workspace fidelity')
  } finally {
    await ctx.close()
  }
}

// Contrast for normal-size text over solid backgrounds. Do not guess the color
// behind gradients, translucent layers or photos. Report measured scope only.
async function textContrast(page, state) {
  for (const colorScheme of ['light','dark']) {
    await page.emulateMedia({colorScheme})
    const sample = await page.evaluate(() => {
      const lum = rgb => rgb.match(/\d+(\.\d+)?/g).slice(0,3).map(x => Number(x)/255)
        .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4)
        .reduce((sum,x,i) => sum + x*[.2126,.7152,.0722][i],0)
      const ratios = [], failures = []
      for (const e of document.querySelectorAll('#karchin :is(p,button,summary,a,label,h3,span)')) {
        const style = getComputedStyle(e)
        if (!e.offsetWidth || !e.offsetHeight || e.matches(':disabled') ||
          !e.innerText.trim() || parseFloat(style.fontSize)>=24 ||
          !style.color.startsWith('rgb(') || style.visibility!=='visible' ||
          !e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue
        let bg
        for(let node=e;node;node=node.parentElement) {
          const s = getComputedStyle(node)
          if (s.backgroundImage!=='none' || s.opacity!=='1') break
          if (s.backgroundColor==='rgba(0, 0, 0, 0)') continue
          if (s.backgroundColor.startsWith('rgb(')) bg=s.backgroundColor
          break
        }
        if (!bg) continue
        const a=lum(style.color), b=lum(bg)
        const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05)
        ratios.push(ratio)
        if (ratio < 4.5) failures.push([e.id || e.className, style.color,bg,ratio])
      }
      return {n:ratios.length, min:Math.min(...ratios), failures}
    })
    console.log('UX normal contrast',state,colorScheme,sample.n,sample.min.toFixed(2))
    assert.ok(sample.n > 0)
    assert.deepEqual(sample.failures,[], state+' '+colorScheme+' contrast')
  }
  await page.emulateMedia({colorScheme:'light'})
}

async function zoomChecks(page, fits, origin) {
  const session = await page.context().newCDPSession(page)
  try {
    await session.send('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:1,mobile:true})
    await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:2})
    const pinch = await page.evaluate(() => visualViewport.scale)
    assert.ok(Math.abs(pinch-2)<.05)
    console.log('UX measured visual viewport scale (pinch)',pinch)
    await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:1})
    await session.send('Emulation.setDeviceMetricsOverride',{
      width:640,height:450,deviceScaleFactor:2,mobile:false
    })
    assert.deepEqual(await page.evaluate(() => [innerWidth,devicePixelRatio]),[640,2])
    await fits('1280x900 at 200% emulated desktop reflow')
  } finally {
    await session.send('Emulation.clearDeviceMetricsOverride')
    await session.detach()
  }
  // A disposable empty profile is required for browser-wide UI settings.
  // Do not use the caller's profile or read any other settings.
  const {chromium} = await import('playwright-core')
  const fresh = await chromium.launchPersistentContext('',{
    executablePath:process.env.CHROME_PATH || '/usr/bin/google-chrome',
    viewport:null, serviceWorkers:'block',args:['--window-size=1440,980']
  })
  try {
    await fresh.route('**/*',route=>{
      const req=route.request(), u=new URL(req.url())
      return req.method()==='GET' && [origin,'chrome:','chrome-untrusted:'].includes(
        u.protocol.startsWith('chrome') ? u.protocol : u.origin) ? route.continue() : route.abort()
    })
    const target=await fresh.newPage()
    target.setDefaultTimeout(5000)
    await target.goto(origin)
    await target.locator('#kc-sample').press('Enter')
    await target.locator('#kc-list article').first().waitFor()
    const metrics=()=>target.evaluate(()=>[innerWidth,devicePixelRatio,document.documentElement.scrollWidth])
    const before=await metrics()
    const settings=await fresh.newPage()
    settings.setDefaultTimeout(3500)
    let changed=false
    try {
      await settings.goto('chrome://settings/appearance',{waitUntil:'domcontentloaded'})
      const zoom=settings.locator('select').filter({has:settings.locator('option',{hasText:/^200\s*%$/})}).first()
      await zoom.waitFor({state:'visible'})
      const option=zoom.locator('option',{hasText:/^200\s*%$/}).first()
      await zoom.selectOption({index:await option.evaluate(e=>e.index)})
      changed=true
    } catch (e) {
      console.log('UX browser zoom control unavailable in this Chrome build:', e.name)
    }
    if (changed) {
      await target.bringToFront()
      await target.waitForFunction(d=>devicePixelRatio >= d*1.9,before[1])
      const after=await metrics()
      console.log('UX browser settings 200% verified',before,after)
      assert.ok(Math.abs(after[1]/before[1]-2)<.05 && Math.abs(2*after[0]-before[0])<6)
      assert.ok(after[2]<=after[0]+1)
      await target.locator('#kc-openfilter').press('Enter')
      assert.ok(await target.locator('#kc-role').isVisible())
      assert.ok(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
  } finally { await fresh.close() }
}
