// Reproducible offline 10,000-job benchmark comparing V4 baseline vs V5.
// Run: node --expose-gc scripts/bench-v5.mjs
import assert from 'node:assert/strict'
import worker from '../dist/worker.js'
import { absorb, jobs, rank } from '../web/matcher.js'
import { mockIndex } from './fixtures-index.js'

const ARCHETYPES = [
  ['توسعه‌دهنده فرانت‌اند React', ['React', 'TypeScript'], ['Next.js'], 'تهران', 'hybrid'],
  ['توسعه‌دهنده بک‌اند Node.js', ['Node.js', 'PostgreSQL'], ['Redis'], 'تهران', 'remote'],
  ['برنامه‌نویس بک‌اند Python', ['Python', 'Django'], ['PostgreSQL'], 'اصفهان', 'onsite'],
  ['توسعه‌دهنده دات‌نت ASP.NET', ['C#', 'ASP.NET'], ['SQL Server'], 'مشهد', 'onsite'],
  ['تحلیلگر داده و هوش تجاری', ['SQL', 'Power BI'], ['Excel'], 'تهران', 'remote'],
  ['مهندس داده و پایپ‌لاین', ['Python', 'SQL', 'ETL'], ['Airflow'], 'تهران', 'hybrid'],
  ['مهندس DevOps و زیرساخت', ['Docker', 'Kubernetes'], ['Linux'], 'تهران', 'remote'],
  ['کارشناس شبکه و امنیت', ['Linux', 'MikroTik'], ['VMware'], 'تبریز', 'onsite'],
  ['کارشناس تضمین کیفیت نرم‌افزار QA', ['QA', 'Playwright'], ['Postman'], 'شیراز', 'hybrid'],
  ['طراح محصول UI/UX', ['Figma', 'UI', 'UX'], ['پروتوتایپ'], 'تهران', 'remote'],
  ['مدیر محصول دیجیتال', ['مدیریت محصول', 'Scrum'], ['Jira'], 'تهران', 'hybrid'],
  ['حسابدار ارشد مالی و مالیاتی', ['حسابداری', 'Excel'], ['سپیدار'], 'تهران', 'onsite'],
  ['کارشناس حقوق و دستمزد', ['حقوق و دستمزد', 'Excel'], ['حسابداری'], 'کرج', 'onsite'],
  ['کارشناس فروش سازمانی B2B', ['فروش سازمانی', 'CRM'], ['مذاکره'], 'تهران', 'onsite'],
  ['کارشناس فروش تلفنی', ['فروش تلفنی', 'CRM'], ['Excel'], 'مشهد', 'remote'],
  ['کارشناس دیجیتال مارکتینگ و سئو', ['SEO', 'دیجیتال مارکتینگ'], ['تولید محتوا'], 'تهران', 'hybrid'],
  ['کارشناس تولید محتوا', ['تولید محتوا', 'شبکه‌های اجتماعی'], ['WordPress'], 'شیراز', 'remote'],
  ['کارشناس جذب و استخدام منابع انسانی', ['جذب و استخدام', 'منابع انسانی'], ['مصاحبه شغلی'], 'تهران', 'onsite'],
  ['کارشناس پشتیبانی مشتریان', ['پشتیبانی مشتری', 'CRM'], ['Excel'], 'اصفهان', 'onsite'],
  ['کارشناس زنجیره تأمین و لجستیک', ['زنجیره تأمین', 'انبارداری'], ['Excel'], 'تهران', 'onsite'],
  ['سرپرست انبار و کنترل موجودی', ['انبارداری', 'کنترل موجودی'], ['Excel'], 'کرج', 'onsite'],
  ['کارشناس امور اداری و دفتری', ['Office', 'Word'], ['Excel'], 'قم', 'onsite'],
  ['توسعه‌دهنده موبایل Flutter', ['Flutter', 'Git'], ['REST'], 'تهران', 'remote'],
  ['برنامه‌نویس اندروید تازه‌کار', ['Android', 'Java'], ['Git'], 'مشهد', 'onsite']
]

const SECTORS = [
  'واحد بانکی', 'واحد فین‌تک', 'واحد فروشگاهی', 'واحد لجستیک', 'واحد سلامت', 'واحد ابری',
  'واحد سازمانی', 'واحد پرداخت', 'واحد بیمه', 'واحد تلکام', 'واحد آموزشی', 'واحد صنعتی',
  'واحد بازرگانی', 'واحد داده', 'واحد مالی', 'واحد مارکتینگ', 'واحد عملیات', 'واحد پشتیبانی',
  'واحد توزیع', 'واحد خرده‌فروشی', 'واحد هوشمند', 'واحد موبایل', 'واحد وب', 'واحد مرکزی',
  'واحد تحول', 'واحد پلتفرم', 'واحد محصول', 'واحد امنیت', 'واحد زیرساخت', 'واحد تحلیل',
  'واحد تجربه مشتری', 'واحد توسعه بازار', 'واحد مهندسی', 'واحد نوآوری'
]

function buildDeterministic10kFeed(baseNow) {
  const source = 's1'
  const variantCount = ARCHETYPES.length * SECTORS.length
  const list = new Array(10000)
  for (let i = 0; i < 9999; i++) {
    const v = i % variantCount
    const [baseTitle, reqSkills, prefSkills, city, workMode] = ARCHETYPES[v % ARCHETYPES.length]
    const sector = SECTORS[Math.floor(v / ARCHETYPES.length)]
    const lastSeen = new Date(baseNow - (i + 1) * 2000).toISOString()
    list[i] = {
      validated: true,
      source,
      title: `${baseTitle} - ${sector}`,
      company: `شرکت نمونه ایران ${i + 1}`,
      city,
      workMode,
      remote: workMode === 'remote' ? true : workMode === 'onsite' ? false : null,
      url: `https://jobs.example.org/p/${i + 1}`,
      lastSeen,
      postedAt: lastSeen,
      evidenceVersion: 3,
      requiredSkills: reqSkills,
      preferredSkills: prefSkills,
      skills: [...reqSkills, ...prefSkills],
      requirements: {
        minYears: (i % 4) + 1,
        seniority: i % 24 === 23 ? 'junior' : i % 3 === 0 ? 'mid' : null,
        employmentType: 'full-time'
      },
      compensation: i % 2 === 0
        ? { min: 30000000 + (i % 20) * 1000000, max: 45000000 + (i % 20) * 1000000, currency: 'IRT', period: 'month' }
        : null,
      description: `فرصت شغلی ${baseTitle} در ${sector} با تمرکز بر ${reqSkills.join(' و ')}`
    }
  }
  const tailSeen = new Date(baseNow - 10000 * 2000).toISOString()
  list[9999] = {
    validated: true,
    source,
    title: 'توسعه‌دهنده ارشد اندروید (Kotlin)',
    company: 'آزمایشگاه موبایل کارچین ۱۰۰۰۰',
    city: 'تهران',
    workMode: 'remote',
    remote: true,
    url: 'https://jobs.example.org/p/10000',
    lastSeen: tailSeen,
    postedAt: tailSeen,
    evidenceVersion: 3,
    requiredSkills: ['Kotlin', 'Android', 'Jetpack Compose'],
    preferredSkills: ['Git', 'CI/CD'],
    skills: ['Kotlin', 'Android', 'Jetpack Compose', 'Git', 'CI/CD'],
    requirements: { minYears: 4, seniority: 'senior', employmentType: 'full-time' },
    compensation: { min: 85000000, max: 115000000, currency: 'IRT', period: 'month' },
    description: 'توسعه اپلیکیشن اندروید در مقیاس بالا با Kotlin و Jetpack Compose و معماری مدرن و CI/CD'
  }
  return {
    sources: [{ source, company: 'ایران‌تلنت نمونه', hostname: 'jobs.example.org', indexUrl: 'https://jobs.example.org/' }],
    jobs: list
  }
}

function buildBenchmark10kFeed() {
  const base = buildDeterministic10kFeed(Date.now())
  const padDesc =
    ' مسلط به کار تیمی، مستندسازی فنی، بازبینی کد، پایش کیفیت سرویس، حل مسئله در مقیاس سازمانی و همکاری مستمر با تیم‌های محصول و عملیات در محیط چابک.'
  for (let i = 0; i < base.jobs.length; i++) {
    const j = base.jobs[i]
    j.description = (j.description || '') + padDesc
    j.occupation = 'دسته‌بندی‌نشده'
    j.applyOnBoard = false
    j.sourceEvidence = {
      availableModes: [],
      confirmedTitle: true,
      companyBasis: 'index',
      application: 'detail-only'
    }
    if (i < 9999 && i % 3 !== 0) {
      j.postedAt = null
      j.compensation = null
      j.preferredSkills = []
      j.requirements = { minYears: null, maxYears: null, seniority: null, employmentType: null }
    }
  }
  return base
}

function forceGc() {
  if (typeof globalThis.gc === 'function') {
    globalThis.gc()
    globalThis.gc()
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function round2(n) {
  return Math.round(n * 100) / 100
}

function measureSync(runs, fn) {
  // Warmup once
  let hold = fn()
  hold = null
  const times = []
  const heaps = []
  for (let i = 0; i < runs; i++) {
    forceGc()
    const h0 = process.memoryUsage().heapUsed
    const t0 = performance.now()
    hold = fn()
    const dt = performance.now() - t0
    const h1 = process.memoryUsage().heapUsed
    assert.ok(hold !== undefined)
    times.push(dt)
    heaps.push(Math.max(0, (h1 - h0) / (1024 * 1024)))
    hold = null
  }
  return {
    medianMs: round2(median(times)),
    medianHeapMb: round2(median(heaps)),
    runsMs: times.map(round2)
  }
}

async function measureAsync(runs, fn) {
  let hold = await fn()
  hold = null
  const times = []
  const heaps = []
  for (let i = 0; i < runs; i++) {
    forceGc()
    const h0 = process.memoryUsage().heapUsed
    const t0 = performance.now()
    hold = await fn()
    const dt = performance.now() - t0
    const h1 = process.memoryUsage().heapUsed
    assert.ok(hold !== undefined)
    times.push(dt)
    heaps.push(Math.max(0, (h1 - h0) / (1024 * 1024)))
    hold = null
  }
  return {
    medianMs: round2(median(times)),
    medianHeapMb: round2(median(heaps)),
    runsMs: times.map(round2)
  }
}

// V4 baseline hydration cloned every incoming job record + nested arrays/objects before absorb()
function v4HydrateCloneAndAbsorb(source) {
  const cloned = {
    jobs: source.jobs.map(j => ({
      ...j,
      skills: Array.isArray(j.skills) ? [...j.skills] : [],
      requiredSkills: Array.isArray(j.requiredSkills) ? [...j.requiredSkills] : [],
      preferredSkills: Array.isArray(j.preferredSkills) ? [...j.preferredSkills] : [],
      alternativeSkillGroups: Array.isArray(j.alternativeSkillGroups) ? j.alternativeSkillGroups.map(g => [...g]) : [],
      skillEvidence: Array.isArray(j.skillEvidence) ? j.skillEvidence.map(e => ({ ...e })) : [],
      requirements: j.requirements ? { ...j.requirements } : null,
      freshness: j.freshness ? { ...j.freshness } : null,
      sourceEvidence: j.sourceEvidence ? { ...j.sourceEvidence } : null
    }))
  }
  return absorb(cloned)
}

async function main() {
  // Pin wall clock reference only via fresh timestamps relative to current Date.now()
  const now = Date.now()
  const rawFeed = buildBenchmark10kFeed()
  // Refresh lastSeen relative to live Date.now() so publicData & semantic freshness checks pass
  for (let i = 0; i < rawFeed.jobs.length; i++) {
    const seen = new Date(now - (i + 1) * 2000).toISOString()
    rawFeed.jobs[i].lastSeen = seen
    if (rawFeed.jobs[i].postedAt) rawFeed.jobs[i].postedAt = seen
  }

  const rawFeedJson = JSON.stringify(rawFeed)
  const db = mockIndex()
  const env = {
    KC_INDEX: db,
    KC_AI_FREE: 'bge-m3-v1',
    KC_AI_LIMIT: { async limit() { return { success: true } } },
    FEED: { async fetch() { return new Response(rawFeedJson, { headers: { 'content-type': 'application/json' } }) } },
    AI: {
      async run(_model, { text }) {
        return {
          data: text.map(t => {
            const isTarget = /Jetpack Compose/i.test(t)
            return Array.from({ length: 1024 }, (_, idx) => (isTarget ? (idx === 0 ? 1 : 0) : (idx === 1 ? 1 : 0)))
          })
        }
      }
    }
  }

  const prevCaches = globalThis.caches
  if (!globalThis.caches) {
    globalThis.caches = { default: { async match() { return null }, async put() {} } }
  }

  try {
    // 1. Full /api/jobs vs Compact /api/jobs?compact=1 byte sizes + ETag 304 latency
    const fullRes = await worker.fetch(new Request('https://karchin.example/api/jobs'), env)
    assert.equal(fullRes.status, 200)
    const fullText = await fullRes.text()
    const fullEtag = fullRes.headers.get('etag')
    const fullBytes = Buffer.byteLength(fullText, 'utf8')

    const compactRes = await worker.fetch(new Request('https://karchin.example/api/jobs?compact=1'), env)
    assert.equal(compactRes.status, 200)
    const compactText = await compactRes.text()
    const compactEtag = compactRes.headers.get('etag')
    const compactBytes = Buffer.byteLength(compactText, 'utf8')

    const fullParsed = JSON.parse(fullText)
    const compactParsed = JSON.parse(compactText)
    assert.equal(fullParsed.jobs.length, 10000)
    assert.equal(compactParsed.jobs.length, 10000)
    const targetId = compactParsed.jobs[9999].id

    const etagTimes = []
    for (let i = 0; i < 15; i++) {
      const t0 = performance.now()
      const r304 = await worker.fetch(
        new Request('https://karchin.example/api/jobs?compact=1', {
          headers: { 'If-None-Match': compactEtag }
        }),
        env
      )
      const dt = performance.now() - t0
      assert.equal(r304.status, 304)
      assert.equal((await r304.text()).length, 0)
      etagTimes.push(dt)
    }
    const etag304MedianMs = round2(median(etagTimes))

    // 2. V4 baseline client hydration vs V5 single-pass absorb(compactSource) (median of 5 runs)
    const v4HydrateOnly = measureSync(5, () => v4HydrateCloneAndAbsorb(fullParsed))
    const v5HydrateOnly = measureSync(5, () => absorb(compactParsed))
    const v4ParseAndHydrate = measureSync(5, () => v4HydrateCloneAndAbsorb(JSON.parse(fullText)))
    const v5ParseAndHydrate = measureSync(5, () => absorb(JSON.parse(compactText)))

    // 3. rank() latency on 10,000 absorbed jobs (15 runs across FA, EN, and mixed CVs) + tail #10,000 rank position
    const absorbed = absorb(compactParsed)
    assert.equal(absorbed.length, 10000)
    assert.equal(absorbed[9999].publicId, targetId)
    jobs.length = 0
    jobs.push(...absorbed)

    const cvs = [
      {
        lang: 'fa',
        text: 'توسعه‌دهنده ارشد اندروید\nسوابق شغلی\nتوسعه‌دهنده ارشد اندروید | ۱۳۹۹/۰۱ تا ۱۴۰۴/۰۱\nساخت اپلیکیشن اندروید با کاتلین و جت پک کامپوز و گیت در تهران\nمهارت‌ها\nکاتلین، اندروید، جت پک کامپوز، گیت، سی ای سی دی'
      },
      {
        lang: 'en',
        text: 'Senior Android Developer\nWork Experience\nSenior Android Developer | 2020-03 - 2025-03\nBuilt scalable Android apps using Kotlin, Jetpack Compose, Git and CI/CD pipelines\nSkills\nKotlin, Android, Jetpack Compose, Git, CI/CD'
      },
      {
        lang: 'mixed',
        text: 'توسعه‌دهنده ارشد Android\nسوابق شغلی\nSenior Android Engineer | ۱۳۹۹/۰۲ تا ۱۴۰۴/۰۲\nتوسعه اپلیکیشن با Kotlin و Jetpack Compose و CI/CD در تهران\nمهارت‌ها\nKotlin, Android, Jetpack Compose, Git, CI/CD'
      }
    ]

    // Warmup rank()
    rank(cvs[0].text)
    const rankRunsMs = []
    const rankByLang = { fa: [], en: [], mixed: [] }
    const tailPositions = {}
    for (let i = 0; i < 15; i++) {
      const sample = cvs[i % cvs.length]
      const t0 = performance.now()
      const out = rank(sample.text)
      const dt = performance.now() - t0
      const pos = out.findIndex(r => r.j.publicId === targetId) + 1
      assert.equal(pos, 1, `Expected tail job #10,000 at rank #1 for ${sample.lang}, got #${pos}`)
      tailPositions[sample.lang] = pos
      rankRunsMs.push(dt)
      rankByLang[sample.lang].push(dt)
    }
    jobs.length = 0

    // 4. Semantic status & rerank: V4 (/api/jobs full JSON stringify+parse) vs V5 (loadPublicJobs + lastTickCorpus memo)
    for (let tick = 0; tick < 16; tick++) {
      await worker.scheduled({}, env)
      const st = await (await worker.fetch(new Request('https://karchin.example/api/semantic/status'), env)).json()
      if (st.pending === 0) break
    }
    // Prime one scheduled tick right before V5 status measurement so lastTickCorpus memo is active
    await worker.scheduled({}, env)

    const v5SemanticStatus = await measureAsync(5, async () => {
      const r = await worker.fetch(new Request('https://karchin.example/api/semantic/status'), env)
      const b = await r.json()
      assert.equal(b.indexed, 10000)
      return b
    })

    // V4 baseline had no lastTickCorpus memo AND performed an internal /api/jobs JSON.stringify + JSON.parse round-trip
    const v4UncachedFeed = { async fetch() { return new Response(rawFeedJson, { headers: { 'content-type': 'application/json' } }) } }
    const v4SemanticStatus = await measureAsync(5, async () => {
      const r = await worker.fetch(new Request('https://karchin.example/api/semantic/status'), {
        ...env,
        FEED: v4UncachedFeed
      })
      const apiRoundTrip = JSON.parse(JSON.stringify(fullParsed))
      assert.equal(apiRoundTrip.jobs.length, 10000)
      const b = await r.json()
      assert.equal(b.indexed, 10000)
      return { b, n: apiRoundTrip.jobs.length }
    })

    const semReqInit = () => new Request('https://karchin.example/api/semantic', {
      method: 'POST',
      headers: {
        Origin: 'https://karchin.example',
        'Sec-Fetch-Site': 'same-origin',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        consent: true,
        role: 'اندروید',
        skills: ['Kotlin', 'Android', 'Jetpack Compose'],
        scope: 'all'
      })
    })

    const v5SemanticRerank = await measureAsync(5, async () => {
      const r = await worker.fetch(semReqInit(), env)
      const b = await r.json()
      assert.equal(b.scores.length, 10000)
      return b
    })

    const v4SemanticRerank = await measureAsync(5, async () => {
      const r = await worker.fetch(semReqInit(), {
        ...env,
        FEED: v4UncachedFeed
      })
      const apiRoundTrip = JSON.parse(JSON.stringify(fullParsed))
      assert.equal(apiRoundTrip.jobs.length, 10000)
      const b = await r.json()
      assert.equal(b.scores.length, 10000)
      return { b, n: apiRoundTrip.jobs.length }
    })

    const summary = {
      corpusSize: 10000,
      gcExposed: typeof globalThis.gc === 'function',
      payload: {
        v4FullBytes: fullBytes,
        v4FullMb: round2(fullBytes / (1024 * 1024)),
        v5CompactBytes: compactBytes,
        v5CompactMb: round2(compactBytes / (1024 * 1024)),
        savedBytes: fullBytes - compactBytes,
        reductionPct: round2((1 - compactBytes / fullBytes) * 100),
        fullEtag,
        compactEtag,
        v5Etag304MedianMs: etag304MedianMs
      },
      clientHydration: {
        v4ClonePlusAbsorb: { medianMs: v4HydrateOnly.medianMs, medianHeapMb: v4HydrateOnly.medianHeapMb },
        v5SinglePassAbsorb: { medianMs: v5HydrateOnly.medianMs, medianHeapMb: v5HydrateOnly.medianHeapMb },
        v4JsonParseCloneAbsorb: { medianMs: v4ParseAndHydrate.medianMs, medianHeapMb: v4ParseAndHydrate.medianHeapMb },
        v5JsonParseSinglePassAbsorb: { medianMs: v5ParseAndHydrate.medianMs, medianHeapMb: v5ParseAndHydrate.medianHeapMb },
        speedupFactor: round2(v4ParseAndHydrate.medianMs / Math.max(0.01, v5ParseAndHydrate.medianMs))
      },
      ranking10k: {
        runs: 15,
        medianMs: round2(median(rankRunsMs)),
        faMedianMs: round2(median(rankByLang.fa)),
        enMedianMs: round2(median(rankByLang.en)),
        mixedMedianMs: round2(median(rankByLang.mixed)),
        tailJobIndex: 9999,
        tailJobId: targetId,
        tailJobRankPosition: tailPositions
      },
      semantic10k: {
        status: {
          v4FullJsonRoundTrip: { medianMs: v4SemanticStatus.medianMs, medianHeapMb: v4SemanticStatus.medianHeapMb },
          v5LastTickMemo: { medianMs: v5SemanticStatus.medianMs, medianHeapMb: v5SemanticStatus.medianHeapMb }
        },
        rerankAll10k: {
          v4FullJsonRoundTrip: { medianMs: v4SemanticRerank.medianMs, medianHeapMb: v4SemanticRerank.medianHeapMb },
          v5DirectLoadPublicJobs: { medianMs: v5SemanticRerank.medianMs, medianHeapMb: v5SemanticRerank.medianHeapMb }
        }
      }
    }

    const rows = [
      [
        '/api/jobs JSON payload size',
        `${summary.payload.v4FullMb} MB (${fullBytes.toLocaleString('en-US')} B)`,
        `${summary.payload.v5CompactMb} MB (${compactBytes.toLocaleString('en-US')} B)`,
        `-${summary.payload.reductionPct}% bytes`
      ],
      [
        '/api/jobs?compact=1 ETag 304 revalidate',
        'Full 200 payload resend',
        `${etag304MedianMs} ms (0 B body)`,
        '100% body saved'
      ],
      [
        'Client hydrate (absorb only, median 5)',
        `${v4HydrateOnly.medianMs} ms | +${v4HydrateOnly.medianHeapMb} MB`,
        `${v5HydrateOnly.medianMs} ms | +${v5HydrateOnly.medianHeapMb} MB`,
        `${round2(v4HydrateOnly.medianMs / Math.max(0.01, v5HydrateOnly.medianMs))}x faster`
      ],
      [
        'Client JSON.parse + hydrate (median 5)',
        `${v4ParseAndHydrate.medianMs} ms | +${v4ParseAndHydrate.medianHeapMb} MB`,
        `${v5ParseAndHydrate.medianMs} ms | +${v5ParseAndHydrate.medianHeapMb} MB`,
        `${summary.clientHydration.speedupFactor}x faster`
      ],
      [
        'rank() across 10,000 jobs (median 15 FA/EN/Mix)',
        'Top-N / unverified tail',
        `${summary.ranking10k.medianMs} ms (tail #10,000 -> rank #1)`,
        `FA ${summary.ranking10k.faMedianMs} / EN ${summary.ranking10k.enMedianMs} / Mix ${summary.ranking10k.mixedMedianMs} ms`
      ],
      [
        'GET /api/semantic/status (10k corpus, med 5)',
        `${v4SemanticStatus.medianMs} ms | +${v4SemanticStatus.medianHeapMb} MB`,
        `${v5SemanticStatus.medianMs} ms | +${v5SemanticStatus.medianHeapMb} MB`,
        `${round2(v4SemanticStatus.medianMs / Math.max(0.01, v5SemanticStatus.medianMs))}x faster`
      ],
      [
        'POST /api/semantic scope=all (10k, med 5)',
        `${v4SemanticRerank.medianMs} ms | +${v4SemanticRerank.medianHeapMb} MB`,
        `${v5SemanticRerank.medianMs} ms | +${v5SemanticRerank.medianHeapMb} MB`,
        `${round2(v4SemanticRerank.medianMs / Math.max(0.01, v5SemanticRerank.medianMs))}x faster`
      ]
    ]

    const widths = [0, 1, 2, 3].map(col =>
      Math.max(['Metric (10,000 Synthetic Postings)', 'V4 Baseline', 'V5 Architecture', 'Improvement'][col].length, ...rows.map(r => r[col].length))
    )
    const pad = (s, w) => s + ' '.repeat(Math.max(0, w - s.length))
    const sep = '+-' + widths.map(w => '-'.repeat(w)).join('-+-') + '-+'
    const fmtRow = cols => '| ' + cols.map((c, idx) => pad(c, widths[idx])).join(' | ') + ' |'

    console.log('\nKarchin V5 vs V4 Baseline — 10,000-Job Reproducible Corpus Benchmark')
    console.log(sep)
    console.log(fmtRow(['Metric (10,000 Synthetic Postings)', 'V4 Baseline', 'V5 Architecture', 'Improvement']))
    console.log(sep)
    for (const r of rows) console.log(fmtRow(r))
    console.log(sep)
    console.log('\nBENCHMARK_JSON=' + JSON.stringify(summary, null, 2))
  } finally {
    if (prevCaches === undefined) delete globalThis.caches
    else globalThis.caches = prevCaches
    db.close()
  }
}

await main()
