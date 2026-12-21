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
      ...sales, id:'ux-'+i,url: 'https://jobs.example.org/qa/' + i,
      title: i === 0 ? longTitle : i === 1 ? 'QA' : 'کارشناس امور اداری ' + i,
      company: 'شرکت آزمون ' + i, skills: [], requiredSkills: [], preferredSkills: []
    }))

    let all=[];let outage = false
    await ctx.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if(url.href===origin+'/api/cloud'&&req.method()==='POST'){
        const {text='Frontend StreamTest آزمون رزومه',consent}=req.postDataJSON()
        assert.equal(consent,'cloud-v1')
        const profile={role:'فروش',skills:['CRM'],summary:'تحلیل ساختگی سوابق فروش تلفنی',tips:[],evidence:[]}
        const matches=all.filter(j=>!text.includes('ویولن')&&(text.includes('CRM')?j.title===sales.title:j.title!==rows[0].title)).map(j=>({
          id:j.id,score:96,why:'QA',role:{direct:true},hit:[],reqHit:j.title===sales.title?['CRM']:[],reqGap:j.title===sales.title?['SQL']:[],prefHit:j.title===sales.title?['Excel']:[],prefGap:j.title===sales.title?['Python']:[]}))
        const scan=text.includes('Frontend')?{semantic:{topics:['طراحی','حسابداری'],order:all.map((j,i)=>[j.id,i%2]).reverse()},
          compared:all.length,coverage:all.length,reviewed:matches.length,reviewedIds:matches.map(m=>m.id)}:{}
        if(text.includes('StreamTest')){
          const {resumeIds=[]}=req.postDataJSON()
          const ids=all.map(j=>j.id)
          const batch=ids.slice(resumeIds.length,resumeIds.length+6)
          assert.equal(req.headers().accept,'application/x-ndjson')
          if(resumeIds.length){
            assert.deepEqual(resumeIds,ids.slice(0,resumeIds.length))
            assert.equal(req.postDataJSON().text,undefined)
            assert.ok(req.postDataJSON().continuation)
          }
          const events=[{meta:{profile,continuation:{until:Date.now()+60000}}},
            {start:{coverage:ids.length,compared:ids.length,semantic:scan.semantic},retained:resumeIds},
            {ids:batch,listings:[],matches:matches.filter(m=>batch.includes(m.id))}]
          if(resumeIds.length===12)events.push({supplement:true,matches:[matches[0]],listings:[]})
          // Simulate a dropped connection on the first attempt.
          if(resumeIds.length)events.push({end:{more:resumeIds.length===6,reviewed:batch.length}})
          return route.fulfill({contentType:'application/x-ndjson',body:events.map(e=>JSON.stringify(e)+'\n').join('')})
        }
        return route.fulfill({json:{profile,matches,...scan}})
      }
      const inspected = [req.url(), req.postData() || '', JSON.stringify(req.headers())].join(' ')
      if (/KCPrivateMarker/i.test(inspected)) {
        errors.push('Private marker request attempted')
        return route.abort()
      }
      if (/linkedin\.com/i.test(url.hostname)) {
        errors.push('External LinkedIn request attempted: ' + url.origin)
        return route.abort()
      }
      if (url.origin === origin && url.pathname === '/api/linkedin-public') {
        errors.push('Unsupported /api/linkedin-public route called')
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
      all=[...extra,...payload.jobs];await route.fulfill({ json: { ...payload, jobs: all } })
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

    // V3 explicit theme switcher cycle (system -> dark -> light -> system)
    const themeStates = []
    for (let i = 0; i < 3; i++) {
      await enter('theme')
      themeStates.push(await page.evaluate(() => document.documentElement.dataset.theme || 'system'))
    }
    assert.deepEqual(themeStates, ['dark', 'light', 'system'])

    // V3/V4 removed-feature & single-CTA guards
    for (const removed of [
      '#kc-all', '#kc-desk', '#kc-discoverOpt',
      '#kc-filepanel', '#kc-review', '#kc-reviewwrap', '#kc-extractionnote', '#kc-extractioninfo',
      '#kc-fixsource', '#kc-check', '#kc-wipe', '#kc-sync', '#kc-feedstate', '#kc-info'
    ]) {
      assert.equal(await q(removed).count(), 0, removed + ' must be absent in v4')
    }

    await enter('tab-text')
    await q('#kc-text').fill('Frontend StreamTest آزمون رزومه')
    await enter('go')
    await q('#kc-recheck').waitFor()
    assert.match(await q('#kc-scan-count').innerText(),/۶ بررسی دقیق/)
    await enter('recheck')
    await page.waitForFunction(()=>document.querySelector('#kc-scan-count').textContent.includes('۱۴ بررسی دقیق'))
    assert.ok(await q('#kc-partial').isHidden())
    assert.equal(await cards.count(),10)
    await fits('resumed review')
    await enter('home')

    // Enter multi-role text via #kc-tab-text to populate 11 Tehran jobs (replaces #kc-all)
    if (!await q('#kc-text').isVisible()) await q('#kc-tab-text').press('Enter')
    await q('#kc-text').fill('کارشناس فروش تلفنی و امور اداری و برنامه‌نویس رابط کاربری (Frontend React TypeScript) و QA')
    await enter('go')
    await cards.first().waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-heading')
    assert.equal(await q('#kc-total').getAttribute('role'), 'status')
    await page.keyboard.press('Tab')
    assert.ok(await page.evaluate(() => document.activeElement.matches('button,a,input,summary,select') &&
      document.activeElement.matches(':focus-visible')), 'Keyboard reaches visible results control')
    await textContrast(page,'results')
    assert.match(await q('#kc-scan-count').innerText(),/۱۴ از ۱۴/)
    await enter('nearest')
    assert.equal(await cards.count(),10)
    assert.equal(await cards.first().locator('h3').innerText(),all.at(-1).title)
    await enter('rank-next')
    assert.equal(await cards.count(),4)
    assert.ok(await q('#kc-rank-next').isDisabled())
    await enter('rank-prev')
    await q('#kc-page-number').fill('۲')
    await q('#kc-page-number').press('Enter')
    assert.equal(await cards.count(),4)
    await q('#kc-topic').selectOption({label:'طراحی'})
    assert.equal(await cards.count(),7)
    assert.ok(await q('#kc-rank-pages').isHidden())
    await q('#kc-topic').selectOption('')
    await q('#kc-unseen').check()
    assert.equal(await cards.count(),1)
    assert.equal(await cards.first().locator('h3').innerText(),rows[0].title)
    await q('#kc-unseen').uncheck()
    await enter('picks')
    const tier=q('.kc-tier').first()
    await tier.click()
    assert.equal(await tier.getAttribute('aria-pressed'),'true')
    assert.ok(await q('.kc-tier').last().isDisabled())
    await tier.click()
    assert.equal(await tier.getAttribute('aria-pressed'),'false')
    await enter('openfilter')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-role')
    await q('#kc-city').selectOption({label:'تهران'})
    await q('#kc-citymode').selectOption('must')
    await enter('apply')
    assert.equal(await q('#kc-openfilter').getAttribute('aria-expanded'), 'false')
    assert.equal(await cards.count(), 10)
    assert.match(await q('#kc-more').innerText(),/۱ فرصت بعدی از ۱۱/)
    await enter('more')
    assert.equal(await cards.count(), 11)
    assert.ok(await q('#kc-more').isHidden())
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

    // Scroll restoration across #kc-saved -> #kc-back
    const detail = cards.nth(7).locator('details').first()
    await detail.locator('summary').first().press('Enter')
    await page.waitForFunction(() => document.querySelectorAll('#kc-list article')[7]?.querySelector('details')?.open)
    await settle()
    await detail.evaluate(e => e.scrollIntoView({block:'center',behavior:'instant'}))
    await settle()
    const y = await page.evaluate(() => scrollY)
    assert.ok(y > 300)
    await q('#kc-saved').evaluate(e => e.click())
    await enter('back')
    await settle()
    const delta = await page.evaluate(before => Math.abs(scrollY-before), y)
    console.log('UX saved return', {y,delta})
    assert.ok(delta <= 4, 'Scroll offset restored')
    assert.deepEqual(await cards.locator('h3').allTextContents(), titles)
    assert.ok(await detail.evaluate(e => e.open))
    assert.equal(await q('#kc-city').inputValue(),'تهران')

    // Compare two roles side-by-side via #kc-compare -> #kc-decision
    await cards.nth(0).locator('.kc-compare').click()
    await cards.nth(1).locator('.kc-compare').click()
    await enter('compare')
    const grid = q('#kc-decision')
    await grid.waitFor()
    assert.ok(await grid.locator('th[scope="col"]').count() >= 3)
    await enter('back')
    await cards.first().waitFor()

    // Sample evidence, strict filter recovery, no-match copy, and missing-skill honesty
    await enter('home')
    await q('#kc-text').fill('CRM Excel');await enter('go');await cards.first().waitFor()
    const hit = cards.filter({hasText:sales.title}).first()
    await hit.locator('summary').first().press('Enter')
    const proof = await hit.innerText()
    for (const re of [/الزامی با شاهد.*CRM/i,/الزامی بی‌شاهد.*SQL/i,
      /مزیت مشترک.*Excel/i,/مزیت بی‌شاهد.*Python/i,/حقوق اعلام نشده/]) assert.match(proof,re)
    await enter('openfilter')
    await q('#kc-strict').check()
    await enter('apply')
    assert.equal(await cards.count(),0)
    assert.match(await q('#kc-list').innerText(),/با این فیلترها|با این شرط/)
    await enter('openfilter')
    await enter('reset')
    await hit.waitFor()
    await enter('home')
    if (!await q('#kc-text').isVisible()) await q('#kc-tab-text').press('Enter')
    await q('#kc-text').fill('تدریس ویولن کلاسیک و نوازندگی موسیقی برای هنرجویان کودک')
    await enter('go')
    await q('#kc-heading').waitFor()
    assert.equal(await cards.count(),0)
    assert.match(await q('#kc-list').innerText(),/شواهد کافی/)
    assert.equal(await q('#kc-list a[href="/results"]').count(),0)
    assert.ok(await q('#kc-list').getByRole('button',{name:'بازگشت به خانه'}).isVisible())

    // Unlisted required skills must not fabricate required-skill claims
    await enter('home')
    if (!await q('#kc-text').isVisible()) await q('#kc-tab-text').press('Enter')
    await q('#kc-text').fill('Frontend Developer (React + TypeScript) — برنامه‌نویس رابط کاربری')
    await enter('go')
    await cards.first().waitFor()
    const unknown = cards.filter({hasText:longTitle}).first()
    await unknown.locator('summary').first().press('Enter')
    const unknownText = await unknown.innerText()
    assert.match(unknownText,/حقوق اعلام نشده/)
    assert.doesNotMatch(unknownText,/الزامی با شاهد|الزامی بی‌شاهد/)

    // Profile import disabled, preference removal, contrast on filtered details, modals, and offline retry
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#kc-city').options.length>1)
    assert.equal(new URL(page.url()).pathname, '/results')
    await q('#kc-heading').waitFor({state:'visible'})
    assert.equal(await q('#kc-text').inputValue(), '', 'Reload must not restore raw resume text')
    await enter('home')
    assert.equal(new URL(page.url()).pathname, '/')
    assert.equal(await q('#kc-li-toggle,#kc-li-url,#kc-li-fallback').count(),0)

    const cv = 'کارشناس فروش تلفنی مسلط به CRM و Excel\nKCPrivateMarker'
    if (!await q('#kc-text').isVisible()) await q('#kc-tab-text').press('Enter')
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
    assert.match(await hit.innerText(),/تفاوت\s*·\s*شهر|تفاوت با ترجیحات.*شهر|شهر.*(متفاوت|برآورده|ناهماهنگ)/)
    await textContrast(page,'filtered details')
    const heading = await hit.locator('h3').innerText()

    // V3/V4 MCP, Roast & Share Card modal checks + focus return
    await enter('mcp-open')
    await q('#kc-mcp-modal').waitFor({ state: 'visible' })
    assert.equal(await q('#kc-mcp-modal .kc-mcp-tile svg').count(), 4)
    assert.ok((await q('#kc-mcp-cursor').getAttribute('href')).startsWith('cursor://'))
    assert.ok((await q('#kc-mcp-vscode').getAttribute('href')).startsWith('vscode:mcp/install'))
    await page.keyboard.press('Escape')
    await q('#kc-mcp-modal').waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-mcp-open')

    // Closing a dialog queues a close event. An immediate move to the next
    // control must survive that event, including when keyboard input is fast.
    await page.evaluate(() => {
      document.querySelector('#kc-mcp-open').click()
      document.querySelector('#kc-mcp-modal').close()
      document.querySelector('#kc-roast-open').focus()
    })
    await settle()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-roast-open')
    await page.keyboard.press('Enter')
    await q('#kc-roast-modal').waitFor({ state: 'visible' })
    assert.ok((await q('#kc-roast-body').innerText()).trim().length > 20)
    await enter('roast-to-share')
    await q('#kc-share-modal').waitFor({ state: 'visible' })
    assert.deepEqual(await q('#kc-share-canvas').evaluate(c => [c.width, c.height]), [1200, 630])
    await enter('share-close')
    await q('#kc-share-modal').waitFor({ state: 'hidden' })

    await page.waitForURL(url => url.pathname === '/results')
    assert.ok(await q('#kc-roast-modal').isHidden())

    // Offline outage recovery on reload (index.html retries once after 1200ms before surfacing #kc-offline)
    await enter('home')
    await page.waitForURL(url => url.pathname === '/')
    outage = true
    await page.reload()
    await q('#kc-offline').waitFor({ state: 'visible', timeout: 6000 })
    await q('#kc-retry').waitFor({ state: 'visible' })
    await page.waitForFunction(() => !document.querySelector('#kc-retry').disabled)
    assert.ok((await q('#kc-offlineinfo').innerText()).trim().length > 0)
    if (!await q('#kc-text').isVisible()) await q('#kc-tab-text').press('Enter')
    await q('#kc-text').fill(cv)
    outage = false
    await enter('retry')
    await q('#kc-offline').waitFor({ state: 'hidden', timeout: 6000 })
    await page.waitForFunction(() => document.querySelector('#kc-city').options.length > 1)
    assert.equal(await q('#kc-text').evaluate(e => e.value), cv)
    await enter('go')
    await hit.waitFor()
    assert.equal(await hit.locator('h3').innerText(), heading)
    console.log('UX profile import disabled, preference removal and offline retry passed')

    assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(localStorage)),/KCPrivateMarker|kc-synthetic-fixture|kc-synthetic-public/)

    // V4 theme toggle regression guard across /, /mcp-guide, /pricing under prefers-color-scheme: dark
    for (const path of ['/', '/mcp-guide', '/pricing']) {
      const tp = await ctx.newPage()
      tp.setDefaultTimeout(5000)
      tp.on('pageerror', e => errors.push(path + ': ' + e.message))
      try {
        await tp.emulateMedia({ colorScheme: 'dark' })
        await tp.goto(origin + path)
        await tp.evaluate(() => localStorage.removeItem('kc-theme-v1'))
        await tp.reload()
        await tp.locator('#kc-theme').waitFor({ state: 'visible' })
        const darkBg = await tp.evaluate(() => getComputedStyle(document.body).backgroundColor)
        assert.equal(darkBg, 'rgb(21, 21, 19)', path + ' initial dark mode body bg: ' + darkBg)
        // themeCycle is ['system', 'dark', 'light']: click 1 -> dark, click 2 -> light, click 3 -> system
        await tp.locator('#kc-theme').click()
        assert.equal(await tp.evaluate(() => document.documentElement.dataset.theme), 'dark', path + ' click 1 -> dark')
        await tp.locator('#kc-theme').click()
        assert.equal(await tp.evaluate(() => document.documentElement.dataset.theme), 'light', path + ' click 2 -> light')
        const lightBg = await tp.evaluate(() => getComputedStyle(document.body).backgroundColor)
        assert.equal(lightBg, 'rgb(248, 247, 242)', path + ' dark -> light flip body bg: ' + lightBg)
        await tp.locator('#kc-theme').click()
        assert.equal(await tp.evaluate(() => document.documentElement.dataset.theme || 'system'), 'system', path + ' click 3 -> system')
        const resetBg = await tp.evaluate(() => getComputedStyle(document.body).backgroundColor)
        assert.equal(resetBg, darkBg, path + ' system dark restored')
      } finally {
        await tp.close()
      }
    }
    console.log('UX dark->light theme flip verified on /, /mcp-guide, /pricing')

    assert.deepEqual(errors,[])
    console.log('UX checks passed: keyboard, contrast, zoom reflow, evidence, strict recovery, comparison, modals, theme, no matches')
  } finally {
    await ctx.close()
  }
}

// Contrast for normal-size non-decorative text over solid backgrounds.
// Skip aria-hidden elements (e.g. decorative separators) and gradients/translucent layers.
async function textContrast(page, state) {
  for (const colorScheme of ['light','dark']) {
    await page.emulateMedia({colorScheme})
    const sample = await page.evaluate(() => {
      const lum = rgb => rgb.match(/\d+(\.\d+)?/g).slice(0,3).map(x => Number(x)/255)
        .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4)
        .reduce((sum,x,i) => sum + x*[.2126,.7152,.0722][i],0)
      const ratios = [], failures = []
      for (const e of document.querySelectorAll('#karchin :is(p,button,summary,a,label,h3,span)')) {
        if (e.getAttribute('aria-hidden') === 'true' || e.closest('[aria-hidden="true"]')) continue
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
      if(req.method()==='POST'&&u.href===origin+'/api/cloud'&&req.postDataJSON().text==='کارشناس فروش تلفنی با CRM')return route.continue()
      return req.method()==='GET' && [origin,'chrome:','chrome-untrusted:'].includes(
        u.protocol.startsWith('chrome') ? u.protocol : u.origin) ? route.continue() : route.abort()
    })
    const target=await fresh.newPage()
    target.setDefaultTimeout(5000)
    await target.goto(origin+'/results')
    await target.waitForURL(origin+'/')
    await target.locator('#kc-tab-text').click()
    await target.locator('#kc-text').fill('کارشناس فروش تلفنی با CRM')
    await target.locator('#kc-go').click()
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
