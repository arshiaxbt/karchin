// Offline cloud consent, multi-source import, navigation, responsive layout and motion.
import {cloudFixture} from './cloud-fixture.js'
import assert from 'node:assert/strict'
import site from '../dist/worker.js'
import { mapCoreEmployee } from '../workers/linkedin-gateway.js'

async function checkUploadWithOlderFeed(browser,origin){
  const page=await browser.newPage({viewport:{width:390,height:844}})
  page.setDefaultTimeout(7500)
  try{
    await page.route('**/api/jobs*',async route=>{
      const response=await route.fetch()
      const feed=await response.json()
      feed.jobs=feed.jobs.filter(j=>j.title!=='Data Analyst')
      await route.fulfill({json:feed})
    })
    await page.goto(origin)
    await page.waitForFunction(()=>document.querySelector('#kc-city')?.options.length>1)
    await page.locator('#kc-file').setInputFiles({name:'resume.txt',mimeType:'text/plain',buffer:Buffer.from('Data analyst with SQL')})
    await page.locator('#kc-go').click()
    await page.locator('#kc-list article').filter({hasText:'Data Analyst'}).first().waitFor()
    assert.equal(await page.locator('#kc-list article').count(),1)
  }finally{await page.close()}
}

async function checkPublicCareer(browser,origin){
  const page=await browser.newPage({viewport:{width:360,height:800}})
  page.setDefaultTimeout(7500)
  const queries=[],cloud=[],errors=[]
  const el=id=>page.locator('#kc-'+id)
  try{
    page.on('pageerror',err=>errors.push(err.message))
    await page.route('**/api/public-career',async route=>{
      const body=route.request().postDataJSON()
      queries.push(body)
      if(body.id==='missing')return route.fulfill({status:404,json:{}})
      return route.fulfill({json:{qid:'Q1234',text:'سمت SQL Developer | از 2021'}})
    })
    page.on('request',req=>{if(req.url().endsWith('/api/cloud'))cloud.push(req.postDataJSON())})
    await page.goto(origin)
    await el('li-toggle').click()
    await el('li-url').fill('https://linkedin.com/in/missing')
    await el('li-lookup').waitFor()
    assert.deepEqual(queries,[])
    await el('li-lookup').click()
    await page.getByText('سابقهٔ قابل تطبیق پیدا نشد',{exact:false}).waitFor()
    assert.deepEqual(cloud,[])
    await el('li-url').fill('https://ir.linkedin.com/in/kc-public-test/?trk=remove')
    assert.equal(await el('li-status').textContent(),'')
    await el('li-lookup').click()
    await el('results').waitFor()
    assert.deepEqual(queries[1],{id:'kc-public-test',consent:'self-wikidata-v1'})
    assert.equal(cloud.length,1)
    assert.equal(cloud[0].text,'سمت SQL Developer | از 2021')
    assert.equal(await el('career-source').getAttribute('href'),'https://www.wikidata.org/wiki/Q1234')
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
    await el('edit').click()
    await el('li-clear').click()
    assert.ok(await el('li-pill').isHidden())
    await el('tab-text').click()
    await el('text').fill('Python')
    await el('li-url').fill('linkedin.com/in/kc-other')
    await el('li-lookup').click()
    await el('li-pill').waitFor()
    assert.match(await el('merged-text').inputValue(),/SQL Developer[\s\S]+Python/)
    assert.equal(cloud.length,1,'Combining sources requires separate confirmation')
    assert.deepEqual(errors,[])
  }finally{await page.close()}
}

async function checkCloudConsent(browser,origin){
  const page=await browser.newPage({viewport:{width:390,height:844}})
  page.setDefaultTimeout(6000)
  const requests=[]
  try{
    await page.route('**/api/cloud',route=>{
      requests.push(route.request().postDataJSON())
      return route.fulfill({status:503,json:{error:'unavailable'}})
    })
    await page.goto(origin)
    const el=id=>page.locator('#kc-'+id)
    await el('li-toggle').click()
    await el('li-url').fill('ir.linkedin.com/in/cloud-fixture/?trk=123')
    await el('li-fallback').waitFor()
    assert.ok(await el('go').isHidden())
    await el('file').setInputFiles({name:'resume.txt',mimeType:'text/plain',buffer:Buffer.from('Data engineer SQL')})
    await el('file-pill').waitFor()
    await el('li-file').setInputFiles({name:'linkedin.txt',mimeType:'text/plain',buffer:Buffer.from('پروژهٔ داده')})
    await el('li-pill').waitFor()
    await el('tab-text').click()
    await el('text').fill('Python')
    assert.deepEqual(requests,[])
    await el('go').click()
    await el('error').waitFor()
    assert.equal(requests.length,1)
    assert.equal(requests[0].consent,'cloud-v1')
    for(const text of ['SQL','پروژهٔ داده','Python'])assert.ok(requests[0].text.includes(text))
    assert.ok(!JSON.stringify(requests).includes('cloud-fixture'))
    assert.ok(await el('results').isHidden())
    assert.ok(await el('go').isEnabled())
    await el('li-clear').click()
    assert.ok(await el('li-pill').isHidden())
    await page.goto(origin+'/review')
    await el('roast-paste').fill('مهندس داده SQL')
    await el('roast-run').click()
    await page.getByText('سرویس‌های رایگان',{exact:false}).waitFor()
    assert.equal(requests.length,2)
    assert.equal(await page.locator('.cv-report').count(),0)
  }finally{await page.close()}
}

async function checkAssistantMcpAndSanctionedLinkedIn(browser) {
  const localOrigin = 'https://v5-linkedin.example.org'
  const profileSlug = 'karchin-v5-synthetic'
  const profileUrl = 'https://www.linkedin.com/in/' + profileSlug + '/'
  const provider = 'Synthetic Licensed IR Adapter'
  const serviceCalls = []
  const now = new Date().toISOString()

  const feed = {
    sources: [{ source: 's1', company: 'نمونه', hostname: 'jobs.example.org', indexUrl: 'https://jobs.example.org/' }],
    jobs: [
      {
        validated: true,
        source: 's1',
        title: 'Data Analyst',
        company: 'تحلیلگران داده نوین',
        city: 'تهران',
        workMode: 'remote',
        remote: true,
        url: 'https://jobs.example.org/li/analyst-1',
        lastSeen: now,
        postedAt: now,
        evidenceVersion: 3,
        requiredSkills: ['SQL', 'Power BI', 'Python'],
        preferredSkills: ['Tableau'],
        skills: ['SQL', 'Power BI', 'Python', 'Tableau'],
        description: 'تحلیل داده با SQL، Python، Power BI و Tableau'
      },
      {
        validated: true,
        source: 's1',
        title: 'Data Engineer',
        company: 'مهندسان داده پارس',
        city: 'تهران',
        workMode: 'remote',
        remote: true,
        url: 'https://jobs.example.org/li/dataeng-2',
        lastSeen: now,
        postedAt: now,
        evidenceVersion: 3,
        requiredSkills: ['Python', 'Kafka'],
        preferredSkills: ['SQL'],
        skills: ['Python', 'Kafka', 'SQL'],
        description: 'ساخت پایپ‌لاین داده با Python و Kafka'
      }
    ]
  }

  const record = {
    professional_network_canonical_shorthand_name: profileSlug,
    is_deleted: 0,
    experience: [
      {
        position_title: 'Data Analyst',
        date_from_year: 2022,
        date_from_month: 3,
        active_experience: 1,
        company_name: 'EXCLUDED_SECRET_CORP',
        description: 'EXCLUDED_SECRET_DESCRIPTION'
      }
    ],
    full_name: 'EXCLUDED_FULL_NAME',
    historical_skills: ['EXCLUDED_HIST_SKILL'],
    inferred_skills: ['EXCLUDED_INF_SKILL']
  }

  const env = { ...cloudFixture(),
    FEED: { async fetch() { return Response.json(feed) } },
    KC_LINKEDIN_APPROVAL: 'licensed-ir-v1',
    KC_LINKEDIN_PROVIDER: provider,
    KC_LINKEDIN_KEY: 'L'.repeat(44),
    KC_LINKEDIN_LIMIT: { async limit() { return { success: true } } },
    KC_LINKEDIN_SERVICE: {
      async fetch(endpoint, options) {
        const parsed = JSON.parse(options.body)
        serviceCalls.push({ endpoint, parsed })
        const mapped = mapCoreEmployee(record, parsed.id)
        return Response.json({
          ...mapped,
          permitted: true,
          email: 'excluded@private.example.invalid',
          skills: ['SQL', 'Power BI']
        })
      }
    }
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 860 },
    locale: 'fa-IR',
    serviceWorkers: 'block',
    reducedMotion: 'reduce'
  })
  const errors = []
  try {
    await context.addInitScript(() => {
      window.__kcOpened = []
      window.__kcCopied = []
      window.open = (url, target, features) => {
        window.__kcOpened.push({ url: String(url), target: String(target || ''), features: String(features || '') })
        return null
      }
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async text => { window.__kcCopied.push(String(text)) }
        }
      })
    })

    await context.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.origin !== localOrigin) {
        errors.push('External request blocked: ' + req.url())
        return route.abort()
      }
      const headers = await req.allHeaders()
      const res = await site.fetch(
        new Request(req.url(), {
          method: req.method(),
          headers,
          body: req.method() === 'POST' ? (req.postData() || '') : undefined
        }),
        env
      )
      await route.fulfill({
        status: res.status,
        headers: Object.fromEntries(res.headers.entries()),
        body: Buffer.from(await res.arrayBuffer())
      })
    })

    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', e => errors.push(e.message))
    const el = id => page.locator('#kc-' + id)

    await page.goto(localOrigin + '/')
    await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)
    assert.equal(await page.locator('html').getAttribute('data-kc-linkedin'), 'enabled')

    // 1. Assistant / MCP modal checks with stubbed window.open & navigator.clipboard.writeText
    await el('mcp-open').click()
    await el('mcp-modal').waitFor({ state: 'visible' })
    assert.ok((await el('mcp-cursor').getAttribute('href')).startsWith('cursor://'))
    assert.ok((await el('mcp-vscode').getAttribute('href')).startsWith('vscode:mcp/install'))
    await el('mcp-copy-cli').click()
    assert.match(await el('mcp-status').innerText(), /دستور کپی شد/)
    assert.match((await page.evaluate(() => window.__kcCopied.at(-1))) || '', /^claude mcp add --transport http karchin /)
    await el('mcp-copy-url').click()
    assert.match(await el('mcp-status').innerText(), /نشانی MCP کپی شد/)
    assert.equal(await page.evaluate(() => window.__kcCopied.at(-1)), localOrigin + '/mcp')
    await el('mcp-claude').click()
    await el('mcp-chatgpt').click()
    const opened = await page.evaluate(() => window.__kcOpened)
    assert.equal(opened.length, 2)
    assert.ok(opened[0].url.startsWith('https://claude.ai/'))
    assert.ok(opened[1].url.startsWith('https://chatgpt.com/'))
    assert.equal(context.pages().length, 1, 'Stubbed window.open must keep zero external tabs')
    await el('mcp-close').click()
    await el('mcp-modal').waitFor({ state: 'hidden' })

    // Closing a routed dialog also traverses browser history.
    await page.waitForURL(u => u.pathname === '/')
    // 2. /mcp-guide 5 brand SVGs & live local JSON-RPC console test
    await page.goto(localOrigin + '/mcp-guide')
    assert.equal(await page.locator('svg.kc-brand-ic').count(), 5, '/mcp-guide must render 5 brand SVGs')
    await page.locator('#btn-test-mcp').click()
    await page.locator('#tester-output .status-pill.ok').waitFor({ state: 'visible' })
    assert.match(await page.locator('#tester-output').innerText(), /۵ ابزار فعال/)

    // 3. /pricing #billing-state-note early-access disclosure
    await page.goto(localOrigin + '/pricing')
    await page.locator('#billing-state-note').waitFor({ state: 'visible' })
    await page.waitForFunction(() =>
      document.querySelector('#billing-state-note')?.textContent.includes('مرحلهٔ دسترسی زودهنگام')
    )
    assert.match(await page.locator('#billing-state-note').innerText(), /هیچ درگاه پرداخت آنلاینی فعال نیست/)

    // 4. Licensed Sanctioned LinkedIn Gateway on / + multi-source coexistence (#kc-file + #kc-text + #kc-li-pill)
    await page.goto(localOrigin + '/')
    await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)

    await el('file').setInputFiles({
      name: 'supplement.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Python data pipelines and reporting', 'utf8')
    })
    await el('file-pill').waitFor({ state: 'visible' })
    if (!await el('text').isVisible()) await el('tab-text').press('Enter')
    await el('text').fill('مهارت تکمیلی: Tableau')
    await el('text-pill').waitFor({ state: 'visible' })

    if (!await el('li-url').isVisible()) await el('li-toggle').press('Enter')
    await el('li-url').fill(profileUrl)
    await el('linkremote').waitFor({ state: 'visible' })
    assert.ok(await el('li-fallback').isHidden(), 'Sanctioned gateway mode must keep fallback hidden (exclusive state)')
    assert.match(await el('linkremote').innerText(), new RegExp(provider))
    assert.equal(await el('linkfetch').isDisabled(), true, '#kc-linkfetch must stay disabled before permission checkbox')
    assert.equal(serviceCalls.length, 0, 'GET /api/linkedin config must not invoke private profile service')

    await el('linkpermission').check()
    assert.equal(await el('linkfetch').isDisabled(), false)
    await el('linkfetch').click()
    await el('linkdraft').waitFor({ state: 'visible' })
    assert.equal(serviceCalls.length, 1)
    assert.deepEqual(serviceCalls[0].parsed, { id: profileSlug, consent: 'self-summary-v1', provider })
    assert.equal(await el('linkpermission').isChecked(), false, 'One-time consent checkbox resets after fetch')

    const draftVal = await el('linkdraft').inputValue()
    assert.match(draftVal, /Data Analyst/)
    assert.match(draftVal, /SQL، Power BI/)
    assert.doesNotMatch(draftVal, /EXCLUDED|linkedin\.com|karchin-v5-synthetic/i)

    await el('linkaccept').click()
    await el('li-pill').waitFor({ state: 'visible' })
    assert.ok(await el('file-pill').isVisible(), '#kc-file-pill must coexist with #kc-li-pill')
    assert.ok(await el('text-pill').isVisible(), '#kc-text-pill must coexist with #kc-li-pill')
    assert.match(await el('merged-summary').innerText(), /ادغام ۳ منبع/)

    await el('go').click()
    await el('list').locator('article').first().waitFor({ state: 'visible' })
    assert.match(await el('list').locator('article h3').first().innerText(), /Data Analyst/)

    // 5. Paired CSV (Positions.csv + Skills.csv) via #kc-linkpair
    await el('edit').click()
    await el('li-pill-rm').click()
    await el('linktools').waitFor({ state: 'visible' })
    await el('linktools').locator('summary').first().click()
    await el('linkpair').setInputFiles([
      {
        name: 'Positions.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(
          `Company Name,Title,Description,Started On,Finished On,Public Profile URL\nExcludedCsvCorp,Data Engineer,ExcludedCsvNarrative,Jan 2021,Feb 2024,${profileUrl}`,
          'utf8'
        )
      },
      {
        name: 'Skills.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('Name\nPython\nKafka', 'utf8')
      }
    ])
    await el('linkdraft').waitFor({ state: 'visible' })
    const csvDraft = await el('linkdraft').inputValue()
    assert.match(csvDraft, /Data Engineer/)
    assert.match(csvDraft, /Python، Kafka/)
    assert.doesNotMatch(csvDraft, /ExcludedCsvNarrative|linkedin\.com/i)
    await el('linkaccept').click()
    await el('li-pill').waitFor({ state: 'visible' })

    assert.deepEqual(errors, [])
    console.log('V5 Assistant/MCP hub, /mcp-guide 5 brand SVGs, /pricing note, sanctioned LinkedIn & paired CSV passed')
  } finally {
    await context.close()
  }
}

async function checkViewportMatrixMotionAndVitals(browser) {
  const localOrigin = 'https://v5-matrix.example.org'
  const now = new Date().toISOString()
  const feed = {
    sources: [{ source: 's1', company: 'نمونه', hostname: 'jobs.example.org', indexUrl: 'https://jobs.example.org/' }],
    jobs: Array.from({ length: 8 }, (_, i) => ({
      validated: true,
      source: 's1',
      title: i === 0 ? 'کارشناس فروش تلفنی' : 'کارشناس فروش سازمانی ' + (i + 1),
      company: 'شرکت بازرگانی نمونه ' + (i + 1),
      city: i % 2 === 0 ? 'تهران' : 'اصفهان',
      workMode: i % 3 === 0 ? 'remote' : 'onsite',
      remote: i % 3 === 0,
      url: 'https://jobs.example.org/sales/' + (i + 1),
      lastSeen: now,
      postedAt: now,
      evidenceVersion: 3,
      requiredSkills: ['CRM'],
      preferredSkills: ['Excel'],
      skills: ['CRM', 'Excel', 'مذاکره'],
      compensation: { min: 28000000 + i * 1000000, max: 38000000 + i * 1000000, currency: 'IRT', period: 'month' },
      description: 'فروش، مذاکره و مدیریت ارتباط با مشتری با CRM و Excel'
    }))
  }
  const env = { ...cloudFixture(), FEED: { async fetch() { return Response.json(feed) } } }

  const viewports = [
    [320, 800],
    [360, 800],
    [390, 844],
    [768, 1024],
    [1280, 860],
    [1440, 900]
  ]
  const vitalsSummary = []

  for (const [width, height] of viewports) {
    const mobile = width < 700
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      locale: 'fa-IR',
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
      colorScheme: 'light'
    })
    const errors = []
    try {
      await context.addInitScript(() => {
        window.__kcVitals = { lcp: 0, cls: 0 }
        try {
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              window.__kcVitals.lcp = Math.max(window.__kcVitals.lcp, entry.startTime)
            }
          }).observe({ type: 'largest-contentful-paint', buffered: true })
        } catch {}
        try {
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              if (!entry.hadRecentInput) window.__kcVitals.cls += entry.value
            }
          }).observe({ type: 'layout-shift', buffered: true })
        } catch {}
      })

      await context.route('**/*', async route => {
        const req = route.request()
        const url = new URL(req.url())
        if (url.origin !== localOrigin) {
          errors.push('External request blocked: ' + req.url())
          return route.abort()
        }
        const res = await site.fetch(new Request(req.url(), { method:req.method(),headers:await req.allHeaders(),body:req.postData()||undefined }), env)
        await route.fulfill({
          status: res.status,
          headers: Object.fromEntries(res.headers.entries()),
          body: Buffer.from(await res.arrayBuffer())
        })
      })

      const page = await context.newPage()
      page.setDefaultTimeout(10000)
      page.on('pageerror', e => errors.push(e.message))
      const el = id => page.locator('#kc-' + id)
      const settle = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
      const checkNoOverflow = async stage => {
        await settle()
        const ok = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
        assert.ok(ok, `Horizontal overflow at ${width}x${height} (${stage})`)
      }

      await page.goto(localOrigin + '/')
      await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)
      await page.evaluate(() => document.fonts.ready)
      await settle()

      // Home Light & Dark overflow check + reduced-motion settled state
      await checkNoOverflow('home-light')
      if (width <= 390) {
        for (const ctaId of ['drop', 'tab-text']) {
          const box = await el(ctaId).boundingBox()
          assert.ok(
            box && box.y >= 0 && box.y + box.height <= height,
            `#kc-${ctaId} must be above the fold at ${width}x${height} (got bottom=${box && box.y + box.height})`
          )
        }
      }

      const motionCheck = await page.evaluate(() => {
        const stage = document.querySelector('.folio-stage')
        const drop = document.querySelector('#kc-drop')
        return {
          active: stage.getAnimations({subtree:true}).length,
          paperWidth: stage.getBoundingClientRect().width,
          turn: getComputedStyle(document.querySelector('#kc-visual')).getPropertyValue('--turn'),
          goTransDur: getComputedStyle(drop).transitionDuration
        }
      })
      assert.ok(motionCheck.paperWidth > 100, 'The resume must remain visible')
      assert.equal(motionCheck.active, 0, 'No active motion with reduced motion')
      assert.equal(Number(motionCheck.turn), 0, 'No card rotation with reduced motion')
      assert.equal(motionCheck.goTransDur, '0s', 'Upload transition must be disabled')

      // Flip to Dark on Home
      await page.emulateMedia({ colorScheme: 'dark' })
      await checkNoOverflow('home-dark')
      await page.emulateMedia({ colorScheme: 'light' })
      await settle()

      // Measure lab LCP, CLS (with real trusted user activation so W3C hadRecentInput applies), and time-to-shortlist (ms)
      const preVitals = await page.evaluate(() => {
        const btn = document.querySelector('#kc-go')
        btn.addEventListener('click', () => { window.__kcT0 = performance.now() }, { once: true, capture: true })
        return { ...window.__kcVitals }
      })
      await el('tab-text').click();await el('text').fill('کارشناس فروش با CRM');await el('go').click()
      await el('list').locator('article').first().waitFor({ state: 'visible' })
      const shortlistMs = await page.evaluate(async () => {
        await new Promise(r => requestAnimationFrame(r))
        return Math.round((performance.now() - window.__kcT0) * 100) / 100
      })
      await checkNoOverflow('results-light')
      await page.emulateMedia({ colorScheme: 'dark' })
      await checkNoOverflow('results-dark')
      await page.emulateMedia({ colorScheme: 'light' })
      await settle()

      const postVitals = await page.evaluate(() => ({
        lcpMs: Math.round(window.__kcVitals.lcp * 100) / 100,
        cls: Math.round(window.__kcVitals.cls * 10000) / 10000
      }))
      const entry = {
        viewport: `${width}x${height}`,
        lcpMs: postVitals.lcpMs || Math.round(preVitals.lcp * 100) / 100,
        cls: postVitals.cls,
        shortlistMs
      }
      assert.ok(entry.cls <= 0.1, `Lab CLS exceeded 0.1 at ${entry.viewport}: ${entry.cls}`)
      assert.ok(entry.lcpMs < 2500, `Lab LCP exceeded 2500ms at ${entry.viewport}: ${entry.lcpMs}`)
      assert.ok(entry.shortlistMs < 1000, `Shortlist time exceeded 1000ms at ${entry.viewport}: ${entry.shortlistMs}`)
      vitalsSummary.push(entry)

      // Mobile detail sheet keyboard journey at 390x844: Enter open -> sticky apply visible -> Escape close -> focus & scroll restored (delta <= 2)
      if (width === 390) {
        await el('more').click()
        await settle()
        const targetCard = el('list').locator('article').nth(5)
        const openBtn = targetCard.locator('.kc-open-sheet')
        await openBtn.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
        await settle()
        await openBtn.focus()
        const beforeScroll = await page.evaluate(() => window.scrollY)
        assert.ok(beforeScroll > 100, 'Expected scrolled list position before opening mobile detail sheet')

        await openBtn.press('Enter')
        const sheet = el('detail-sheet')
        await sheet.waitFor({ state: 'visible' })
        const stickyApply = page.locator('#kc-sheet-foot a.action')
        await stickyApply.waitFor({ state: 'visible' })
        const applyBox = await stickyApply.boundingBox()
        assert.ok(
          applyBox && applyBox.y >= 0 && applyBox.y + applyBox.height <= height,
          'Sticky primary apply CTA in #kc-sheet-foot must be visible within mobile viewport'
        )
        await checkNoOverflow('mobile-sheet-390')

        await page.keyboard.press('Escape')
        await sheet.waitFor({ state: 'hidden' })
        await settle()
        const restoredFocus = await openBtn.evaluate(node => document.activeElement === node)
        const afterScroll = await page.evaluate(() => window.scrollY)
        const scrollDelta = Math.abs(afterScroll - beforeScroll)
        assert.equal(restoredFocus, true, 'Closing mobile detail sheet via Escape must restore trigger focus')
        assert.ok(scrollDelta <= 2, `Expected scroll delta <= 2 after sheet close, got ${scrollDelta}`)
      }

      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }

  console.log('V5 6-viewport Light/Dark matrix, reduced-motion, mobile sheet & Lab Web Vitals:', JSON.stringify(vitalsSummary))
}

export async function checkV5Journeys(browser, _origin) {
  await checkUploadWithOlderFeed(browser,_origin)
  await checkPublicCareer(browser,_origin)
  await checkCloudConsent(browser,_origin)
  await checkAssistantMcpAndSanctionedLinkedIn(browser)
  await checkViewportMatrixMotionAndVitals(browser)
}
