// Comprehensive V5 offline Playwright journeys:
// 1) Bilingual (FA & EN) + reversible opt-in Cloud AI (Discovery + Semantic, quota/offline fallback, stale cancel)
// 2) Current user workflows (profile overrides, external review, dismiss/undo/history, compare/diff, expired link guard, route privacy & MCP JSON-RPC)
// 3) Assistant / MCP Hub & licensed sanctioned LinkedIn gateway + multi-source coexistence + paired CSV
// 4) 6-viewport Light/Dark matrix (320, 360, 390, 768, 1280, 1440), reduced-motion, mobile sheet focus/scroll restore & Lab Web Vitals
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import site from '../dist/worker.js'
import { absorb } from '../web/matcher.js'
import { mapCoreEmployee } from '../workers/linkedin-gateway.js'
import { mockIndex } from './fixtures-index.js'

const PRIVATE_MARKER = 'KCBilingualPrivate777'
const PROTECTED_RE = /KCBilingualPrivate777|private\.example\.invalid|09123456789|\+989123456789|تحصیلات|Education|سوابق شغلی|Work Experience/i

function buildAiFeed() {
  const now = Date.now()
  const source = 's1'
  const sources = [{ source, company: 'نمونه', hostname: 'jobs.example.org', indexUrl: 'https://jobs.example.org/' }]
  const jobs = Array.from({ length: 11 }, (_, i) => ({
    validated: true,
    source,
    title: 'Data Analyst',
    company: i === 10 ? 'حضوری یازدهم حذف‌شده' : i === 9 ? 'گزینه دهم معنایی' : 'شرکت داده ' + (i + 1),
    city: i % 2 === 0 ? 'تهران' : 'شیراز',
    workMode: i === 10 ? 'onsite' : 'remote',
    remote: i !== 10,
    url: 'https://jobs.example.org/analyst/' + (i + 1),
    lastSeen: new Date(now - (i + 1) * 3600000).toISOString(),
    postedAt: new Date(now - (i + 1) * 3600000).toISOString(),
    evidenceVersion: 3,
    requiredSkills: ['SQL', 'Power BI'],
    preferredSkills: [],
    skills: ['SQL', 'Power BI', i >= 9 ? 'Git' : 'Linux'],
    requirements: { minYears: 1, seniority: null, employmentType: 'full-time' },
    description: 'تحلیل داده و ساخت داشبورد با SQL و Power BI'
  }))
  jobs.push({
    validated: true,
    source,
    title: 'DevOps Engineer',
    company: 'شرکت زیرساخت ابری',
    city: 'تهران',
    workMode: 'remote',
    remote: true,
    url: 'https://jobs.example.org/devops/12',
    lastSeen: new Date(now - 12 * 3600000).toISOString(),
    postedAt: new Date(now - 12 * 3600000).toISOString(),
    evidenceVersion: 3,
    requiredSkills: ['Docker', 'Kubernetes'],
    preferredSkills: ['Linux'],
    skills: ['Docker', 'Kubernetes', 'Linux'],
    requirements: { minYears: 2, seniority: null, employmentType: 'full-time' },
    description: 'مدیریت زیرساخت ابری با Docker و Kubernetes'
  })
  return { sources, jobs }
}

async function checkBilingualAndOptInAi(browser) {
  const localOrigin = 'https://v5-ai.example.org'
  const faFullCv = [
    'تحلیلگر داده',
    'سوابق شغلی',
    'تحلیلگر داده | ۱۴۰۰/۱۰ تا ۱۴۰۲/۱۰',
    'مهارت‌ها',
    'SQL، Python، Power BI',
    'تحصیلات',
    '۱۳۹۴ تا ۱۳۹۸',
    PRIVATE_MARKER + '@private.example.invalid'
  ].join('\n')
  const enFullCv = [
    'Data Analyst',
    'Work Experience',
    'Data Analyst | January 2022 – January 2024',
    'Skills',
    'SQL, Python, Power BI',
    'Education',
    '2016-01 – 2020-01',
    PRIVATE_MARKER + '@private.example.invalid'
  ].join('\n')
  const faSkillsCv = [
    'سوابق شغلی',
    'داشبورد طراحی کردم',
    'مهارت‌ها',
    'SQL، Power BI',
    PRIVATE_MARKER + '@private.example.invalid | ۰۹۱۲۳۴۵۶۷۸۹ | https://private.example.invalid/cv'
  ].join('\n')
  const enSkillsCv = [
    'Work Experience',
    'Built dashboards',
    'Skills',
    'SQL, Power BI',
    PRIVATE_MARKER + '@private.example.invalid | +989123456789 | https://private.example.invalid/cv'
  ].join('\n')

  for (const [width, height, lang, fullCv, skillsCv] of [
    [390, 844, 'fa', faFullCv, faSkillsCv],
    [1280, 900, 'en', enFullCv, enSkillsCv]
  ]) {
    const mobile = width < 700
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      locale: 'fa-IR',
      serviceWorkers: 'block',
      reducedMotion: 'reduce'
    })
    const feed = buildAiFeed()
    const errors = [], discoverCalls = [], semanticCalls = []
    let indexing = true
    let aiMode = 'ok' // 'ok' | 'quota' | 'offline' | 'slow'
    let releaseSlow = null

    const env = {
      KC_INDEX: mockIndex(),
      KC_AI_FREE: 'bge-m3-v1',
      KC_AI_LIMIT: {
        async limit() {
          return { success: aiMode !== 'quota' }
        }
      },
      FEED: {
        async fetch() {
          return Response.json(feed)
        }
      },
      AI: {
        async run(model, { text }) {
          assert.equal(model, '@cf/baai/bge-m3')
          assert.ok(Array.isArray(text) && text.length > 0)
          assert.doesNotMatch(JSON.stringify(text), PROTECTED_RE)
          if (!indexing && aiMode === 'offline') throw Error('synthetic_ai_outage')
          if (!indexing && text.length > 1) {
            return {
              data: text.map((t, idx) => {
                const pick = idx === 0 || /^data analyst\b/i.test(t) ? 0 : 1
                return Array.from({ length: 1024 }, (_, n) => (n === pick ? 1 : 0))
              })
            }
          }
          return {
            data: text.map(t => {
              const pick = !indexing || /\bGit\b/i.test(t) ? 0 : 1
              return Array.from({ length: 1024 }, (_, n) => (n === pick ? 1 : 0))
            })
          }
        }
      }
    }

    try {
      await site.scheduled({}, env)
      indexing = false

      await context.route('**/*', async route => {
        const req = route.request()
        const url = new URL(req.url())
        const headers = await req.allHeaders()
        const postBody = req.postData() || ''
        if (PROTECTED_RE.test(req.url() + ' ' + JSON.stringify(headers) + ' ' + postBody)) {
          errors.push('Protected CV text or contact marker leaked over network')
          return route.abort()
        }
        if (url.origin !== localOrigin) {
          errors.push('External request blocked: ' + req.url())
          return route.abort()
        }
        if (url.pathname === '/api/discover') {
          assert.equal(req.method(), 'POST')
          const payload = JSON.parse(postBody)
          assert.deepEqual(Object.keys(payload).sort(), ['consent', 'role', 'signals', 'skills', 'target'])
          assert.equal(payload.consent, true)
          assert.deepEqual(payload.skills.map(s => s.toLowerCase()).sort(), ['power bi', 'sql'])
          assert.ok(payload.signals.includes('dashboard'))
          discoverCalls.push(payload)
        } else if (url.pathname === '/api/semantic') {
          assert.equal(req.method(), 'POST')
          const payload = JSON.parse(postBody)
          assert.deepEqual(Object.keys(payload).sort(), ['consent', 'role', 'scope', 'skills'])
          assert.equal(payload.consent, true)
          assert.equal(payload.scope, 'all')
          assert.deepEqual(payload.skills.map(s => s.toLowerCase()).sort(), ['power bi', 'sql'])
          semanticCalls.push(payload)
        }
        const res = await site.fetch(
          new Request(req.url(), {
            method: req.method(),
            headers,
            body: req.method() === 'POST' ? postBody : undefined
          }),
          env
        )
        const bodyBuf = Buffer.from(await res.arrayBuffer())
        if (url.pathname === '/api/semantic' && aiMode === 'slow') {
          await new Promise(resolve => { releaseSlow = resolve })
        }
        await route.fulfill({
          status: res.status,
          headers: Object.fromEntries(res.headers.entries()),
          body: bodyBuf
        }).catch(() => {})
      })

      const page = await context.newPage()
      page.setDefaultTimeout(10000)
      page.on('pageerror', e => errors.push(e.message))
      const el = id => page.locator('#kc-' + id)
      const cards = el('list').locator('article')
      const fits = async label => assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `Overflow (${label}) at ${width}x${height}`
      )

      await page.goto(localOrigin + '/')
      await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)
      assert.equal(await page.locator('html').getAttribute('data-kc-semantic'), 'enabled')
      assert.equal(await page.locator('html').getAttribute('data-kc-discover'), 'enabled')

      // Step A: Verify full bilingual resume extraction (FA Jalali / EN Gregorian dates, role, skills, language)
      if (!await el('text').isVisible()) await el('tab-text').press('Enter')
      await el('text').fill(fullCv)
      await el('merged-preview').waitFor({ state: 'visible' })
      await el('edit-merged').click()
      await el('profile').waitFor({ state: 'visible' })
      await page.waitForFunction(() => document.querySelector('#kc-pyears')?.value === '2')
      assert.match(await el('prole').inputValue(), /^(?:تحلیلگر داده|data analyst)$/i)
      assert.match(await el('pskills').inputValue(), /SQL/i)
      assert.match(await el('extraction').innerText(), lang === 'fa' ? /فارسی/ : /انگلیسی/)

      // Step B: Switch to skills+activity CV for Discovery + Semantic full-corpus promotion test
      if (!await el('text').isVisible()) await el('tab-text').press('Enter')
      await el('text').fill(skillsCv)
      await page.waitForFunction(() =>
        document.querySelector('#kc-merged-summary')?.textContent.includes('۲ مهارت')
      )

      // Run search -> ZERO cloud AI POSTs without explicit #kc-ai-optin click
      await el('go').click()
      await cards.first().waitFor({ state: 'visible' })
      await page.waitForTimeout(120)
      assert.equal(discoverCalls.length, 0, 'Zero /api/discover POSTs before opt-in')
      assert.equal(semanticCalls.length, 0, 'Zero /api/semantic POSTs before opt-in')
      assert.equal((await el('match-mode').innerText()).trim(), 'تطبیق محلی در مرورگر')

      // Enable strict remote filter (#kc-remote) and expand to all 10 remote analysts
      await el('openfilter').click()
      await el('remote').check()
      await el('apply').click()
      await el('more').click()
      assert.equal(await cards.count(), 10)
      assert.match(await cards.first().innerText(), /شرکت داده 1/)
      assert.match(await cards.last().innerText(), /گزینه دهم معنایی/)
      assert.doesNotMatch(await el('list').innerText(), /حضوری یازدهم حذف‌شده/)
      await fits('local-10-remote')

      // Check allowlisted disclosure terms never include private CV text
      assert.ok(await el('ai-box').isHidden())
      await el('ai-options').click()
      assert.ok(await el('ai-box').isVisible())
      assert.equal(discoverCalls.length, 0)
      assert.equal(semanticCalls.length, 0)
      const termsPreview = await el('ai-terms').innerText()
      assert.match(termsPreview, /SQL/i)
      assert.doesNotMatch(termsPreview, PROTECTED_RE)

      // Click #kc-ai-optin -> runs Discovery + Semantic, promotes 10th remote job to #1, keeps onsite #11 excluded
      await el('ai-optin').click()
      await page.waitForFunction(() =>
        document.querySelector('#kc-list article')?.innerText.includes('گزینه دهم معنایی')
      )
      assert.equal(discoverCalls.length, 1)
      assert.equal(semanticCalls.length, 1)
      assert.equal(semanticCalls[0].role.toLowerCase(), 'data analyst')
      assert.ok(await el('ai-role-box').isVisible(), '#kc-ai-role-box must display discovered role & evidence')
      assert.match(await el('ai-role-desc').innerText(), /Data Analyst/i)
      assert.match(await el('ai-role-desc').innerText(), /SQL/i)
      assert.doesNotMatch(await el('list').innerText(), /حضوری یازدهم حذف‌شده/)
      assert.match(await el('match-mode').innerText(), /تطبیق محلی \+ پیشنهاد و رتبه‌بندی معنایی/)
      await fits('ai-promoted')

      // Click #kc-ai-undo -> immediately restores local ranking and hides AI role box
      await el('ai-undo').click()
      await page.waitForFunction(() =>
        document.querySelector('#kc-list article')?.innerText.includes('شرکت داده 1')
      )
      assert.ok(await el('ai-role-box').isHidden())
      assert.ok(await el('ai-undo').isHidden())
      assert.equal((await el('match-mode').innerText()).trim(), 'تطبیق محلی در مرورگر')

      // Quota (429 limited) and Offline (503 unavailable) fallbacks preserve local matches & label #kc-match-mode honestly
      for (const fallbackMode of ['quota', 'offline']) {
        aiMode = fallbackMode
        await el('ai-optin').click()
        await page.waitForFunction(() =>
          document.querySelector('#kc-match-mode')?.textContent.includes('تطبیق محلی حفظ شد')
        )
        assert.match(await cards.first().innerText(), /شرکت داده 1/)
        assert.equal(
          (await el('match-mode').innerText()).trim(),
          'تطبیق محلی حفظ شد (سرویس معنایی در دسترس نبود)'
        )
        await el('ai-undo').click()
        assert.equal((await el('match-mode').innerText()).trim(), 'تطبیق محلی در مرورگر')
      }

      // Interrupted slow semantic request: switch profile to DevOps before stale response arrives
      if (!mobile) {
        aiMode = 'slow'
        await el('ai-optin').click()
        for (let i = 0; i < 100 && !releaseSlow; i++) await page.waitForTimeout(15)
        assert.equal(typeof releaseSlow, 'function')
        await el('edit').click()
        if (!await el('text').isVisible()) await el('tab-text').press('Enter')
        await el('text').fill('DevOps Engineer with 4 years experience in Docker and Kubernetes')
        await el('go').click()
        await cards.first().waitFor({ state: 'visible' })
        assert.match(await cards.first().innerText(), /DevOps Engineer/)
        releaseSlow()
        releaseSlow = null
        await page.waitForTimeout(150)
        assert.match(await cards.first().innerText(), /DevOps Engineer/)
        assert.equal((await el('match-mode').innerText()).trim(), 'تطبیق محلی در مرورگر')
      }

      assert.doesNotMatch(
        await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
        PROTECTED_RE
      )
      assert.deepEqual(errors, [])
      console.log(`V5 bilingual + reversible opt-in Cloud AI passed (${lang}, ${width}x${height})`)
    } finally {
      releaseSlow?.()
      env.KC_INDEX.close()
      await context.close()
    }
  }
}

async function checkWorkflowsPrivacyAndMcp(browser) {
  const localOrigin = 'https://v5-workflows.example.org'

  // Direct unit check on absorb() rejecting javascript: and non-HTTPS URLs
  const unsafeAbsorbed = absorb({
    jobs: [
      { title: 'Valid Role', company: 'Safe Co', url: 'https://jobs.example.org/safe/1', lastSeen: new Date().toISOString() },
      { title: 'XSS Role', company: 'Bad Co', url: 'javascript:alert(1)', lastSeen: new Date().toISOString() },
      { title: 'HTTP Role', company: 'Plain Co', url: 'http://jobs.example.org/plain/2', lastSeen: new Date().toISOString() },
      { title: 'Cred Role', company: 'Cred Co', url: 'https://user:pass@jobs.example.org/cred/3', lastSeen: new Date().toISOString() }
    ]
  })
  assert.equal(unsafeAbsorbed.length, 1)
  assert.equal(unsafeAbsorbed[0].url, 'https://jobs.example.org/safe/1')

  let expiringDeadlineMs = 0
  let delayJobsPromise = null
  const buildWorkflowFeed = () => {
    const now = Date.now()
    expiringDeadlineMs = now + 2400
    const expiringLastSeen = new Date(expiringDeadlineMs - 86400000).toISOString()
    return {
      sources: [{ source: 's1', company: 'نمونه', hostname: 'jobs.example.org', indexUrl: 'https://jobs.example.org/' }],
      jobs: [
        {
          validated: true,
          source: 's1',
          title: 'Data Analyst',
          company: 'تحلیلگران آبی',
          city: 'تهران',
          workMode: 'remote',
          remote: true,
          url: 'https://jobs.example.org/wf/expiring-1',
          lastSeen: expiringLastSeen,
          postedAt: expiringLastSeen,
          evidenceVersion: 3,
          requiredSkills: ['SQL', 'Tableau'],
          preferredSkills: ['Power BI'],
          skills: ['SQL', 'Tableau', 'Power BI'],
          requirements: { minYears: 2, seniority: 'mid', employmentType: 'full-time' },
          compensation: { min: 38000000, max: 48000000, currency: 'IRT', period: 'month' },
          description: 'ساخت گزارش‌های تحلیلی با SQL و Tableau'
        },
        {
          validated: true,
          source: 's1',
          title: 'Data Analyst',
          company: 'تحلیلگران سپید',
          city: 'شیراز',
          workMode: 'onsite',
          remote: false,
          url: 'https://jobs.example.org/wf/active-2',
          lastSeen: new Date(now - 1800000).toISOString(),
          postedAt: new Date(now - 1800000).toISOString(),
          evidenceVersion: 3,
          requiredSkills: ['SQL', 'Power BI'],
          preferredSkills: [],
          skills: ['SQL', 'Power BI'],
          requirements: { minYears: 2, seniority: 'mid', employmentType: 'full-time' },
          compensation: { min: 30000000, max: 40000000, currency: 'IRT', period: 'month' },
          description: 'تحلیل داده و گزارش‌گیری با SQL و Power BI'
        },
        {
          validated: true,
          source: 's1',
          title: 'DevOps Engineer',
          company: 'ابرسازان پارس',
          city: 'تهران',
          workMode: 'remote',
          remote: true,
          url: 'https://jobs.example.org/wf/devops-3',
          lastSeen: new Date(now - 3600000).toISOString(),
          postedAt: new Date(now - 3600000).toISOString(),
          evidenceVersion: 3,
          requiredSkills: ['Docker', 'Kubernetes'],
          preferredSkills: [],
          skills: ['Docker', 'Kubernetes'],
          requirements: { minYears: 3, seniority: 'senior', employmentType: 'full-time' },
          description: 'مدیریت خوشه‌های Kubernetes و Docker'
        },
        {
          validated: true,
          source: 's1',
          title: 'Frontend Developer',
          company: 'وب‌نگار تهران',
          city: 'تهران',
          workMode: 'hybrid',
          remote: null,
          url: 'https://jobs.example.org/wf/frontend-4',
          lastSeen: new Date(now - 5400000).toISOString(),
          postedAt: new Date(now - 5400000).toISOString(),
          evidenceVersion: 3,
          requiredSkills: ['React', 'TypeScript'],
          preferredSkills: [],
          skills: ['React', 'TypeScript'],
          requirements: { minYears: 2, seniority: 'mid', employmentType: 'full-time' },
          description: 'توسعه رابط کاربری با React و TypeScript در تهران'
        }
      ]
    }
  }

  const env = {
    FEED: {
      async fetch() {
        if (delayJobsPromise) await delayJobsPromise
        return Response.json(buildWorkflowFeed())
      }
    }
  }

  // Route privacy & API contract checks directly against assembled Worker
  const noDbOverview = await site.fetch(new Request(localOrigin + '/admin/api/overview'), env)
  assert.equal(noDbOverview.status, 503, 'GET /admin/api/overview without OWNER_DB must return 503')

  const authSqlite = new DatabaseSync(':memory:')
  authSqlite.exec(`
    CREATE TABLE kc_owner_auth(id INTEGER PRIMARY KEY, setup_hash TEXT, expires_at INTEGER, salt TEXT, verifier TEXT, epoch INTEGER, changed_at INTEGER);
    INSERT INTO kc_owner_auth(id, salt, verifier, epoch) VALUES (1, 'aaaa', '${'b'.repeat(64)}', 1);
  `)
  const ownerDb = {
    prepare(sql) {
      const stmt = authSqlite.prepare(sql)
      return {
        async first() { return stmt.get() || null }
      }
    }
  }
  try {
    const unauthOverview = await site.fetch(new Request(localOrigin + '/admin/api/overview'), {
      ...env,
      OWNER_DB: ownerDb,
      KC_SESSION_KEY: 's'.repeat(40)
    })
    assert.equal(unauthOverview.status, 401, 'GET /admin/api/overview without admin cookie must return 401')
  } finally {
    authSqlite.close()
  }

  const mcpGet = await site.fetch(new Request(localOrigin + '/mcp', { method: 'GET' }), env)
  assert.equal(mcpGet.status, 405, 'GET /mcp must return 405')

  const mcpListRes = await site.fetch(
    new Request(localOrigin + '/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': '2025-11-25'
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
    }),
    env
  )
  assert.equal(mcpListRes.status, 200)
  const mcpListJson = await mcpListRes.json()
  const toolNames = mcpListJson.result.tools.map(t => t.name)
  assert.deepEqual(
    [...toolNames].sort(),
    ['fetch', 'get_job', 'match_jobs', 'search', 'search_jobs'],
    'POST /mcp tools/list must expose the exact 5 read-only tools'
  )
  assert.ok(mcpListJson.result.tools.every(t => t.annotations?.readOnlyHint === true))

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
      window.open = (url, target, features) => {
        window.__kcOpened.push([String(url), String(target || ''), String(features || '')])
        return null
      }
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
      let bodyBuf = Buffer.from(await res.arrayBuffer())
      // Inject malicious javascript: and http:// records into raw JSON to prove browser absorb() drops them
      if (url.pathname === '/api/jobs' && res.status === 200) {
        const parsed = JSON.parse(bodyBuf.toString('utf8'))
        parsed.jobs.push(
          { title: 'Data Analyst Malicious', company: 'Evil', url: 'javascript:alert(1)', lastSeen: new Date().toISOString() },
          { title: 'Data Analyst Insecure', company: 'Plain', url: 'http://jobs.example.org/plain', lastSeen: new Date().toISOString() }
        )
        bodyBuf = Buffer.from(JSON.stringify(parsed), 'utf8')
      }
      await route.fulfill({
        status: res.status,
        headers: Object.fromEntries(res.headers.entries()),
        body: bodyBuf
      }).catch(() => {})
    })

    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', e => errors.push(e.message))
    const el = id => page.locator('#kc-' + id)
    const cards = el('list').locator('article')

    // 1. Route privacy across all public pages: zero /admin links in DOM
    for (const pubPath of ['/', '/mcp-guide', '/pricing', '/jobs/frontend/tehran']) {
      const r = await page.goto(localOrigin + pubPath)
      assert.equal(r.status(), 200, pubPath + ' must return 200')
      const adminLinks = await page.locator('a[href*="/admin"], [formaction*="/admin"]').count()
      assert.equal(adminLinks, 0, pubPath + ' must contain zero /admin links')
      const domHtml = await page.content()
      assert.doesNotMatch(domHtml, /\/admin\b/i, pubPath + ' HTML must not expose /admin')
    }

    // 2. Interrupted feed wait stage (#kc-stage-cancel)
    let releaseFeed
    delayJobsPromise = new Promise(resolve => { releaseFeed = resolve })
    await page.goto(localOrigin + '/', { waitUntil: 'domcontentloaded' })
    if (!await el('text').isVisible()) await el('tab-text').press('Enter')
    await el('text').fill('Data Analyst with SQL and Power BI')
    await el('go').click()
    await el('match-stage').waitFor({ state: 'visible' })
    await el('stage-cancel').click()
    assert.ok(await el('match-stage').isHidden())
    assert.ok(await el('start').isVisible())
    releaseFeed()
    delayJobsPromise = null

    // 3. Reload fresh feed and test expired vacancy link click prevention
    await page.goto(localOrigin + '/')
    await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)
    const cvText = [
      'تحلیلگر داده',
      'سوابق شغلی',
      'تحلیلگر داده — با SQL و Power BI گزارش ساختم | ۱۴۰۰/۱۰ تا ۱۴۰۲/۱۰',
      'مهارت‌ها',
      'SQL، Power BI'
    ].join('\n')
    if (!await el('text').isVisible()) await el('tab-text').press('Enter')
    await el('text').fill(cvText)
    await el('go').click()
    await cards.first().waitFor({ state: 'visible' })
    assert.equal(await cards.count(), 2)
    // Ensure malicious javascript: / http:// entries were rejected
    assert.equal(await page.locator('#kc-list a:not([href^="https://"])').count(), 0)

    const expiringCard = cards.filter({ hasText: 'تحلیلگران آبی' }).first()
    await expiringCard.waitFor({ state: 'visible' })
    const waitMs = Math.max(60, expiringDeadlineMs - Date.now() + 120)
    await page.waitForTimeout(waitMs)
    await expiringCard.locator('a.kc-orig-link').click()
    await page.waitForFunction(() =>
      document.querySelector('#kc-notice')?.textContent.includes('تازگی آگهی تأیید نشده است.')
    )
    assert.equal(context.pages().length, 1, 'Expired vacancy link must not open a dead external tab')

    // Refresh feed so both Data Analyst jobs have fresh timestamps for compare/dismiss/evaluate workflows
    expiringDeadlineMs = Date.now() + 3600000
    await page.goto(localOrigin + '/')
    await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)
    if (!await el('text').isVisible()) await el('tab-text').press('Enter')
    await el('text').fill(cvText)
    await el('merged-preview').waitFor({ state: 'visible' })

    // 4. Profile field overrides: #kc-profile -> #kc-sections, #kc-reparse, #kc-restore, #kc-prole, #kc-pskills
    await el('edit-merged').click()
    await el('profile').waitFor({ state: 'visible' })
    assert.equal(await el('pyears').inputValue(), '2')
    const sectionsEl = el('sections')
    if (!(await sectionsEl.evaluate(d => d.open))) await sectionsEl.locator('summary').first().click()
    const expBox = el('section-experience')
    const origExp = await expBox.inputValue()
    await expBox.fill(origExp.replace('۱۴۰۲', '۱۴۰۳'))
    await el('reparse').click()
    await page.waitForFunction(() => document.querySelector('#kc-pyears')?.value === '3')
    assert.ok(await el('restore').isVisible())
    await el('restore').click()
    await page.waitForFunction(() => document.querySelector('#kc-pyears')?.value === '2')

    // Override #kc-prole + #kc-pskills to DevOps Engineer, verify override drives ranking, then restore back
    await el('prole').fill('DevOps Engineer')
    await el('pskills').fill('Docker, Kubernetes')
    assert.ok(await el('restore').isVisible())
    await el('go').click()
    await cards.first().waitFor({ state: 'visible' })
    assert.match(await cards.first().locator('h3').innerText(), /DevOps Engineer/)

    await el('edit').click()
    if (!(await el('profile').isVisible())) await el('edit-merged').click()
    await el('restore').click()
    assert.match(await el('prole').inputValue(), /تحلیلگر داده/)
    await el('go').click()
    await cards.first().waitFor({ state: 'visible' })
    assert.equal(await cards.count(), 2)

    // 5. External job comparison (#kc-evaluate -> #kc-outsiderole, #kc-outside, #kc-outsidemust, #kc-inspect -> #kc-reviewexternal)
    const evalDetails = el('evaluate')
    assert.ok(await evalDetails.isVisible())
    if (!(await evalDetails.evaluate(d => d.open))) await evalDetails.locator('summary').first().click()
    await el('outsiderole').fill('Data Analyst')
    await el('outside').fill('SQL reporting, Tableau dashboards and Power BI')
    await el('outsidemust').fill('SQL, Tableau')
    await el('inspect').click()
    const extReview = el('reviewexternal').locator('.kc-review')
    await extReview.waitFor({ state: 'visible' })
    assert.match(await el('report').innerText(), /SQL/)
    assert.match((await extReview.locator('[data-status="missing"]').allTextContents()).join(' '), /Tableau/i)

    // 6. Dismiss (کنار گذاشتن) + undo notice (برگردان) + #kc-history restore
    const firstCard = cards.first()
    const firstCompany = await firstCard.locator('.kc-org bdi').first().innerText()
    await firstCard.locator('details.extra > summary').click()
    await firstCard.getByRole('button', { name: /کنار گذاشتن/ }).click()
    assert.equal(await cards.count(), 1)
    assert.match(await el('notice').innerText(), /کنار گذاشته شد/)
    await el('notice').getByRole('button', { name: 'برگردان' }).click()
    assert.equal(await cards.count(), 2)

    // Dismiss again and restore via #kc-history (note: openKeys preserves details.extra open after undo!)
    const extraDetails = cards.first().locator('details.extra')
    if (!(await extraDetails.evaluate(d => d.open))) await extraDetails.locator('summary').first().click()
    await cards.first().getByRole('button', { name: /کنار گذاشتن/ }).click()
    assert.equal(await cards.count(), 1)
    await el('history').waitFor({ state: 'visible' })
    await el('history').click()
    assert.match(await el('altbody').innerText(), /Data Analyst[\s\S]*شغل نامرتبط/)
    const restoreBtn = el('altbody').getByRole('button', { name: /بازگرداندن/ }).first()
    assert.match((await restoreBtn.getAttribute('aria-label')) || '', new RegExp(firstCompany))
    await restoreBtn.click()
    await el('back').click()
    assert.equal(await cards.count(), 2)

    // 7. Side-by-side #kc-compare + .kc-diff («فقط تفاوت‌ها»)
    await cards.nth(0).locator('.kc-compare').click()
    await cards.nth(1).locator('.kc-compare').click()
    await el('compare').waitFor({ state: 'visible' })
    await el('compare').click()
    const decisionTable = el('decision')
    await decisionTable.waitFor({ state: 'visible' })
    assert.equal(await decisionTable.locator('th[scope="col"]').count(), 3)
    const sameRowCount = await decisionTable.locator('tbody tr.same').count()
    assert.ok(sameRowCount >= 1, 'Expected at least one identical row (contract/source) to test diff filter')
    const diffBtn = page.locator('#kc-altbody .kc-diff')
    await diffBtn.click()
    assert.equal(await diffBtn.getAttribute('aria-pressed'), 'true')
    assert.equal(await decisionTable.getAttribute('data-diff'), 'true')
    assert.equal(await decisionTable.locator('tbody tr.same:visible').count(), 0)
    await diffBtn.click()
    assert.equal(await diffBtn.getAttribute('aria-pressed'), 'false')
    assert.equal(await decisionTable.locator('tbody tr.same:visible').count(), sameRowCount)
    await el('back').click()
    assert.equal(await cards.count(), 2)

    assert.deepEqual(errors, [])
    console.log('V5 workflows, profile overrides, external review, dismiss/compare, expired link guard, privacy & MCP passed')
  } finally {
    await context.close()
  }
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

  const env = {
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
  const env = { FEED: { async fetch() { return Response.json(feed) } } }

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
        const res = await site.fetch(new Request(req.url(), { method: req.method() }), env)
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
        for (const ctaId of ['drop', 'sample']) {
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
        const btn = document.querySelector('#kc-sample')
        btn.addEventListener('click', () => { window.__kcT0 = performance.now() }, { once: true, capture: true })
        return { ...window.__kcVitals }
      })
      await el('sample').click()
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
  await checkBilingualAndOptInAi(browser)
  await checkWorkflowsPrivacyAndMcp(browser)
  await checkAssistantMcpAndSanctionedLinkedIn(browser)
  await checkViewportMatrixMotionAndVitals(browser)
}
