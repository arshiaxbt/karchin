import { cloudFixture } from '../scripts/cloud-fixture.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import worker from '../dist/worker.js'
import { absorb, jobs, rank, analyzeProfile } from '../web/matcher.js'
import { mockIndex } from '../scripts/fixtures-index.js'

let chromium = null
try {
  ;({ chromium } = await import('playwright-core'))
} catch {}

function syntheticJobsSnapshot() {
  const now = new Date().toISOString()
  return {
    sources: [
      { source: 's1', company: 'ایران‌تلنت', hostname: 'www.irantalent.com', indexUrl: 'https://www.irantalent.com/jobs' },
      { source: 's2', company: 'کارلنسر', hostname: 'www.karlancer.com', indexUrl: 'https://www.karlancer.com/projects' }
    ],
    jobs: [
      {
        id: 'kc_0000000000000001',
        validated: true,
        source: 's1',
        sourceName: 'ایران‌تلنت',
        title: 'توسعه‌دهنده اندروید (کاتلین)',
        company: 'شرکت مازند اپ',
        city: 'بابل',
        url: 'https://www.irantalent.com/jobs/android-babol-1',
        workMode: 'onsite',
        remote: false,
        lastSeen: now,
        postedAt: now,
        evidenceVersion: 3,
        requiredSkills: ['Kotlin', 'Android'],
        preferredSkills: ['Jetpack Compose'],
        skills: ['Kotlin', 'Android', 'Jetpack Compose'],
        description: 'توسعه اپلیکیشن اندروید با Kotlin و معماری MVVM در بابل',
        compensation: { min: 45000000, max: 65000000, currency: 'IRT', period: 'month' }
      },
      {
        id: 'kc_0000000000000002',
        validated: true,
        source: 's2',
        sourceName: 'کارلنسر',
        title: 'ساخت اپلیکیشن اندروید فروشگاهی',
        company: 'پروژهٔ فریلنسری · کارفرمای نامشخص',
        city: '',
        url: 'https://www.karlancer.com/projects/android-shop-2',
        workMode: null,
        remote: null,
        lastSeen: now,
        evidenceVersion: 3,
        requiredSkills: ['Android'],
        preferredSkills: [],
        skills: ['Android', 'Kotlin'],
        description: 'پروژه ساخت اپلیکیشن اندروید با کاتلین',
        compensation: { min: 15000000, max: 25000000, currency: 'IRT', period: null }
      },
      {
        id: 'kc_0000000000000003',
        validated: true,
        source: 's1',
        sourceName: 'ایران‌تلنت',
        title: 'حسابدار ارشد مالیاتی',
        company: 'گروه مالی سپهر',
        city: 'تهران (منطقه ۲، برق آلستوم (ستارخان))',
        url: 'https://www.irantalent.com/jobs/accountant-tehran-3',
        workMode: 'onsite',
        remote: false,
        lastSeen: now,
        postedAt: now,
        evidenceVersion: 3,
        requiredSkills: ['Excel'],
        preferredSkills: [],
        skills: ['Excel'],
        description: 'حسابدار مسلط به اظهارنامه مالیاتی و اکسل در تهران',
        compensation: { min: 35000000, max: 48000000, currency: 'IRT', period: 'month' }
      },
      {
        id: 'kc_0000000000000004',
        validated: true,
        source: 's1',
        sourceName: 'ایران‌تلنت',
        title: 'Data Analyst',
        company: 'تحلیلگران داده پارس',
        city: '2 شهر',
        url: 'https://www.irantalent.com/jobs/data-analyst-4',
        workMode: 'remote',
        remote: true,
        lastSeen: now,
        postedAt: now,
        evidenceVersion: 3,
        requiredSkills: ['SQL', 'Power BI'],
        preferredSkills: ['Python'],
        skills: ['SQL', 'Power BI', 'Python'],
        description: 'طراحی داشبورد و گزارش‌گیری با SQL و Power BI به‌صورت دورکاری',
        compensation: { min: 450000, max: 650000, currency: 'IRT', period: 'hour' }
      },
      {
        id: 'kc_0000000000000005',
        validated: true,
        source: 's1',
        sourceName: 'ایران‌تلنت',
        title: 'کارشناس فروش سازمانی',
        company: 'پخش البرز',
        city: 'اصفهان، خمینی شهر',
        url: 'https://www.irantalent.com/jobs/sales-khomeinishahr-5',
        workMode: 'onsite',
        remote: false,
        lastSeen: now,
        evidenceVersion: 3,
        requiredSkills: ['CRM'],
        preferredSkills: ['Excel'],
        skills: ['CRM', 'Excel'],
        description: 'فروش سازمانی و مدیریت ارتباط با مشتری'
      },
      {
        id: 'kc_0000000000000006',
        validated: true,
        source: 's1',
        sourceName: 'ایران‌تلنت',
        title: 'کارشناس فروش تلفنی',
        company: 'آریا تجارت',
        city: 'خمینی‌شهر',
        url: 'https://www.irantalent.com/jobs/sales-khomeinishahr-6',
        workMode: 'hybrid',
        remote: null,
        lastSeen: now,
        evidenceVersion: 3,
        requiredSkills: ['CRM'],
        preferredSkills: [],
        skills: ['CRM'],
        description: 'فروش تلفنی و پیگیری مشتریان'
      },
      {
        id: 'kc_0000000000000007',
        validated: true,
        source: 's1',
        sourceName: 'ایران‌تلنت',
        title: 'کارشناس بازرگانی',
        company: 'توسعه تجارت',
        city: 'شهرضا - اصفهان',
        url: 'https://www.irantalent.com/jobs/trade-shahreza-7',
        workMode: 'onsite',
        remote: false,
        lastSeen: now,
        evidenceVersion: 3,
        requiredSkills: [],
        preferredSkills: [],
        skills: [],
        description: ''
      }
    ]
  }
}

test('V5 P0.C: unsupported crawler-impersonating /api/linkedin-public is disabled (no third-party crawler UA)', async () => {
  const res = await worker.fetch(
    new Request('https://karchin.example/api/linkedin-public', {
      method: 'POST',
      headers: {
        Origin: 'https://karchin.example',
        'Sec-Fetch-Site': 'same-origin',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url: 'https://www.linkedin.com/in/synthetic-profile' })
    }),
    {}
  )
  assert.equal(
    res.status,
    404,
    'Direct LinkedIn scraping/crawler impersonation route must be disabled (404)'
  )
})

test('V5 P0.E: city normalization handles nested parens, ZWNJ/space unification, City-Province, and rejects count/country placeholders', () => {
  const snap = syntheticJobsSnapshot()
  const absorbed = absorb(snap)
  const byId = new Map(absorbed.map(j => [j.publicId, j]))

  // 1. Nested parentheses: 'تهران (منطقه ۲، برق آلستوم (ستارخان))' -> 'تهران' (no trailing ')')
  assert.equal(byId.get('kc_0000000000000003').city, 'تهران')

  // 2. Count placeholders like '2 شهر' must NOT remain as a selectable city name
  assert.equal(byId.get('kc_0000000000000004').city, 'شهر نامشخص')

  // 3. ZWNJ vs space compound city unification: 'اصفهان، خمینی شهر' and 'خمینی‌شهر' unify identically
  assert.equal(byId.get('kc_0000000000000005').city, 'خمینی‌شهر')
  assert.equal(byId.get('kc_0000000000000006').city, 'خمینی‌شهر')

  // 4. 'شهرضا - اصفهان' (City - Province) resolves to 'شهرضا', not 'اصفهان'
  assert.equal(byId.get('kc_0000000000000007').city, 'شهرضا')
})

test('V5 P0.F: semantic cron/status/rerank reuse in-memory feed without redundant /api/jobs 10MB JSON round-trips', async () => {
  const snap = syntheticJobsSnapshot()
  let feedFetchCount = 0
  const env = {
    KC_INDEX: mockIndex(),
    KC_AI_FREE: 'bge-m3-v1',
    KC_AI_LIMIT: { async limit() { return { success: true } } },
    AI: {
      async run(_model, { text }) {
        return { data: text.map(() => Array.from({ length: 1024 }, (_, i) => (i === 0 ? 1 : 0))) }
      }
    },
    FEED: {
      async fetch() {
        feedFetchCount++
        return Response.json(snap)
      }
    }
  }
  try {
    await worker.scheduled({}, env)
    const statusRes = await worker.fetch(new Request('https://karchin.example/api/semantic/status'), env)
    assert.equal(statusRes.status, 200)
    const statusJson = await statusRes.json()
    assert.equal(statusJson.ok, true)
    // With shared isolate memoization, scheduled() + corpusStatus() within 60s should read FEED only once!
    assert.equal(feedFetchCount, 1, 'Expected scheduled() and corpusStatus() to share in-memory kcGetPublicFeed memo')
  } finally {
    env.KC_INDEX.close()
  }
})

test('V5 P0 Browser Journey (B, C, D, E, F): no auto-semantic POST without opt-in, multi-source coexistence, inferred vs explicit Tehran, exclusive LinkedIn state, bounded feed wait', { skip: !chromium }, async () => {
  const snap = syntheticJobsSnapshot()
  let semanticPosts = 0
  let discoverPosts = 0

  const env = {
    KC_INDEX: mockIndex(),
    KC_AI_FREE: 'bge-m3-v1',
    KC_AI_LIMIT: { async limit() { return { success: true } } },
    AI: {
      async run(_model, { text, messages }) {
        if(messages)return cloudFixture().AI.run(_model,{messages})
        return { data: text.map(() => Array.from({ length: 1024 }, (_, i) => (i === 0 ? 1 : 0))) }
      }
    },
    FEED: {
      async fetch() {
        return Response.json(snap)
      }
    }
  }
  await worker.scheduled({}, env)

  const srv = createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const body = chunks.length ? Buffer.concat(chunks) : undefined
    if (req.url?.startsWith('/api/semantic') && req.method === 'POST') semanticPosts++
    if (req.url?.startsWith('/api/discover') && req.method === 'POST') discoverPosts++
    const r = await worker.fetch(
      new Request('http://127.0.0.1:18821' + req.url, {
        method: req.method,
        headers: req.headers,
        body
      }),
      env
    )
    res.writeHead(r.status, Object.fromEntries(r.headers.entries()))
    res.end(Buffer.from(await r.arrayBuffer()))
  })
  await new Promise(r => srv.listen(18821, '127.0.0.1', r))

  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' })
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 860 },
      locale: 'fa-IR',
      reducedMotion: 'reduce',
      colorScheme: 'light'
    })
    await ctx.route('**/*', route => {
      const u = new URL(route.request().url())
      if (u.origin !== 'http://127.0.0.1:18821') return route.abort()
      return route.continue()
    })
    const page = await ctx.newPage()
    await page.goto('http://127.0.0.1:18821/')
    await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)

    // E1: '2 شهر' must NOT appear in city options
    const cityOptions = await page.locator('#kc-city option').allTextContents()
    assert.ok(!cityOptions.includes('2 شهر'), 'City count placeholder "2 شهر" must not be listed as a city')
    assert.ok(!cityOptions.some(c => c.includes(')')), 'Nested paren remnant ")" must not appear in city options')

    // D1: Typed resume search MUST NOT trigger POST /api/semantic or /api/discover without explicit user opt-in!
    const androidTehranCv = 'برنامه‌نویس اندروید مسلط به Kotlin ساکن تهران'
    const tabText = page.locator('#kc-tab-text')
    if (await tabText.count()) await tabText.click()
    await page.locator('#kc-text').fill(androidTehranCv)
    await page.locator('#kc-go').click()
    await page.locator('#kc-list article').first().waitFor()
    await page.waitForTimeout(150)
    assert.equal(semanticPosts, 0, 'Must NOT send POST /api/semantic without explicit prior user opt-in')
    assert.equal(discoverPosts, 0, 'Must NOT send POST /api/discover without explicit prior user opt-in')

    // E2: Inferred Tehran from CV must NOT masquerade as an enforced city filter!
    // Specifically: #kc-city-quick must remain unselected ('') when Tehran was only inferred,
    // and active enforced filter chips must NOT claim 'شهر · تهران ×' while showing Babol (#1)!
    const quickCityVal = await page.locator('#kc-city-quick').inputValue()
    assert.equal(quickCityVal, '', 'Inferred CV city must stay unselected in explicit city filter control')

    // E3: When user explicitly selects 'تهران' in #kc-city-quick, Babol & unknown-city are excluded (0 exact Tehran Android jobs),
    // AND the empty state must explain the other-city / unspecified-city alternatives + offer an explicit 1-click broaden action!
    await page.locator('#kc-city-quick').selectOption('تهران')
    assert.equal(await page.locator('#kc-list article').count(), 0)
    const emptyText = await page.locator('#kc-list').innerText()
    assert.match(emptyText, /بابل|نامشخص|دورکار/, 'Zero-result explicit city view must surface genuine available alternatives')
    const broadenBtn = page.locator('#kc-broaden-city')
    assert.ok(await broadenBtn.isVisible(), 'Expected explicit 1-click broaden action (#kc-broaden-city) when strict city yields 0')

    // B1: File + pasted text coexistence (neither source is silently dropped!)
    await page.locator('#kc-home').click()
    await page.locator('#kc-file').setInputFiles({
      name: 'base-role.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Data Analyst with 3 years experience in reporting', 'utf8')
    })
    await page.waitForFunction(() => !document.querySelector('#kc-go').disabled)
    const tabTextAgain = page.locator('#kc-tab-text')
    if (!await page.locator('#kc-text').isVisible()) await tabTextAgain.click()
    await page.locator('#kc-text').fill('مهارت‌های تکمیلی: SQL و Power BI')
    await page.locator('#kc-go').click()
    await page.locator('#kc-list article').first().waitFor()
    const topMatchText = await page.locator('#kc-list article').first().innerText()
    assert.match(topMatchText, /Data Analyst/i, 'File role + pasted skills must merge instead of dropping file when text is typed')

    // E4: Salary disclosure ('فقط حقوق‌دار') keeps hourly-disclosed Data Analyst job without mixing hourly into monthly median
    await page.locator('#kc-haspay').check()
    assert.ok((await page.locator('#kc-list article').count()) >= 1, 'Salary disclosure filter must keep hourly-disclosed jobs')
    await page.locator('#kc-haspay').uncheck()

    // B2: Fast switch A (accounting) -> B (Kotlin) clears stale results and never shows A's accounting job
    await page.locator('#kc-home').click()
    const clearFileBtn = page.locator('#kc-file-pill-rm')
    if (await clearFileBtn.isVisible()) await clearFileBtn.click()
    await page.locator('#kc-text').fill('حسابدار ارشد مسلط به Excel و اظهارنامه مالیاتی')
    await page.locator('#kc-go').click()
    await page.locator('#kc-list article').first().waitFor()
    assert.match(await page.locator('#kc-list article').first().innerText(), /حسابدار/)

    await page.locator('#kc-home').click()
    await page.locator('#kc-text').fill('توسعه‌دهنده اندروید با تجربه Kotlin و Jetpack Compose')
    await page.locator('#kc-go').click()
    await page.locator('#kc-list article').first().waitFor()
    const switchedFirst = await page.locator('#kc-list article').first().innerText()
    assert.match(switchedFirst, /اندروید/)
    assert.doesNotMatch(switchedFirst, /حسابدار/)

    // B3: Bad/corrupt PDF produces actionable error feedback + paste fallback and keeps current text intact (never silent 0 jobs)
    await page.locator('#kc-home').click()
    await page.locator('#kc-file').setInputFiles({
      name: 'corrupt.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\nbroken-stream-not-valid', 'utf8')
    })
    await page.waitForFunction(() => (document.querySelector('#kc-error')?.textContent || '').trim().length > 0)
    assert.equal(await page.locator('#kc-results').isVisible(), false, 'Parser failure must stay on intake with actionable error, never silent 0 jobs')
    assert.match(await page.locator('#kc-text').inputValue(), /Kotlin/, 'Failed file read must keep existing pasted text intact')

    await ctx.close()
  } finally {
    await browser.close()
    srv.close()
    env.KC_INDEX.close()
  }
})

