import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../dist/worker.js'
import { absorb, jobs, rank } from '../web/matcher.js'
import { mockIndex } from '../scripts/fixtures-index.js'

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

export function buildDeterministic10kFeed(baseNow = Date.now()) {
  const source = 's1'
  const variantCount = ARCHETYPES.length * SECTORS.length // 24 * 34 = 816 unique posting terms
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

  // Target job placed LAST at index 9999 with the oldest fresh lastSeen so absorb() keeps it at index 9999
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

test('V5 10k Corpus Test 1: absorb() + rank() evaluates all 10,000 jobs and discovers tail jobs[9999] at rank #1 under 500ms', async () => {
  const feed = buildDeterministic10kFeed()
  const env = { FEED: { async fetch() { return Response.json(feed) } } }

  const res = await worker.fetch(new Request('https://karchin.example/api/jobs?compact=1'), env)
  assert.equal(res.status, 200)
  const payload = await res.json()
  assert.equal(payload.jobs.length, 10000)
  assert.equal(payload.jobs[9999].url, 'https://jobs.example.org/p/10000')
  const targetId = payload.jobs[9999].id
  assert.match(targetId, /^kc_[0-9a-f]{16}$/)

  const absorbed = absorb(payload)
  assert.equal(absorbed.length, 10000)
  assert.equal(absorbed[9999].publicId, targetId, 'Target posting must sit at the very tail (absorbed[9999])')

  jobs.length = 0
  jobs.push(...absorbed)
  try {
    const cv = [
      'توسعه‌دهنده ارشد اندروید (Senior Android Developer)',
      'سوابق شغلی',
      'توسعه‌دهنده ارشد اندروید | ۱۳۹۹/۰۱ تا ۱۴۰۴/۰۱',
      'طراحی و توسعه اپلیکیشن Android با Kotlin و Jetpack Compose و پایپ‌لاین CI/CD با Git در تهران',
      'مهارت‌ها',
      'Kotlin, Android, Jetpack Compose, Git, CI/CD'
    ].join('\n')

    const t0 = performance.now()
    const ranked = rank(cv)
    const elapsedMs = performance.now() - t0

    // Competing junior Android jobs (1/24 of 9,999 = ~416 postings) also match, proving real ranking across 10k jobs
    assert.ok(ranked.length > 400, `Expected > 400 competing Android matches across 10k corpus, got ${ranked.length}`)
    assert.equal(ranked[0].j.publicId, targetId, 'Tail posting jobs[9999] must be discovered at rank #1')
    assert.ok(elapsedMs < 500, `10,000-job rank() must finish in < 500ms (took ${elapsedMs.toFixed(2)}ms)`)
  } finally {
    jobs.length = 0
  }
})

test('V5 10k Corpus Test 2: multi-page D1 packed embeddings (> 600 unique terms) score all 10,000 jobs and surface jobs[9999] with similarity 1', async () => {
  const feed = buildDeterministic10kFeed()
  const db = mockIndex()
  const env = {
    KC_INDEX: db,
    KC_AI_FREE: 'bge-m3-v1',
    KC_AI_LIMIT: { async limit() { return { success: true } } },
    FEED: { async fetch() { return Response.json(feed) } },
    AI: {
      async run(model, { text }) {
        assert.equal(model, '@cf/baai/bge-m3')
        return {
          data: text.map(t => {
            const isTarget = /Jetpack Compose/i.test(t)
            return Array.from({ length: 1024 }, (_, idx) => (isTarget ? (idx === 0 ? 1 : 0) : (idx === 1 ? 1 : 0)))
          })
        }
      }
    }
  }

  try {
    const jobsRes = await worker.fetch(new Request('https://karchin.example/api/jobs?compact=1'), env)
    const publicJobs = (await jobsRes.json()).jobs
    assert.equal(publicJobs.length, 10000)
    const targetId = publicJobs[9999].id

    // Index all 817 unique posting terms across multiple scheduled ticks (72 terms/tick -> 12 ticks)
    let statusBody = null
    for (let tick = 0; tick < 16; tick++) {
      await worker.scheduled({}, env)
      const stRes = await worker.fetch(new Request('https://karchin.example/api/semantic/status'), env)
      assert.equal(stRes.status, 200)
      statusBody = await stRes.json()
      if (statusBody.pending === 0) break
    }
    assert.deepEqual(statusBody, { ok: true, total: 10000, indexed: 10000, pending: 0 })

    // Verify > 600 unique terms and >= 5 D1 pack pages (exercising multi-batch LIMIT 4 page scanning in corpusRows)
    const { results: termCountRows } = await db.prepare('SELECT COUNT(*) AS n FROM kc_bge_m3_v1').all()
    const { results: packPageRows } = await db.prepare('SELECT COUNT(*) AS pages FROM kc_bge_pack_v1').all()
    assert.ok(termCountRows[0].n > 600, `Expected > 600 unique D1 posting terms, got ${termCountRows[0].n}`)
    assert.ok(packPageRows[0].pages >= 5, `Expected >= 5 D1 pack pages (> 4-page batch), got ${packPageRows[0].pages}`)

    // POST /api/semantic (scope: 'all') scores all 10,000 postings and surfaces the 10,000th job with similarity: 1
    const semRes = await worker.fetch(
      new Request('https://karchin.example/api/semantic', {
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
      }),
      env
    )
    assert.equal(semRes.status, 200)
    const semBody = await semRes.json()
    assert.equal(semBody.ok, true)
    assert.equal(semBody.total, 10000)
    assert.equal(semBody.indexed, 10000)
    assert.equal(semBody.pending, 0)
    assert.equal(semBody.scores.length, 10000)

    const tailEntry = semBody.scores.find(s => s.id === targetId)
    assert.ok(tailEntry, '10,000th job ID must be present in /api/semantic scores')
    assert.equal(tailEntry.similarity, 1)
    const othersWithOne = semBody.scores.filter(s => s.id !== targetId && s.similarity === 1)
    assert.equal(othersWithOne.length, 0)

    // Exercise the actual résumé endpoint as well as the standalone index.
    // The target matches only a prior profession. An empty LLM shortlist
    // must not erase the full ordering, including the last ID in the feed.
    let embeddingCalls=0
    env.AI.run=async(model,input)=>{
      if(input.text){
        embeddingCalls++
        assert.equal(input.text.length,3)
        assert.ok(!input.text.join('').includes('CV_PRIVATE_MARKER'))
        return {data:input.text.map(t=>t.startsWith('اندروید')?[1,...Array(1023).fill(0)]:[0,0,1,...Array(1021).fill(0)])}
      }
      const {cv,receipt}=JSON.parse(input.messages[1].content)
      return {response:cv?{occupations:[
        {fa:'حسابداری',en:'Accounting',quote:'حسابداری'},
        {fa:'اندروید',en:'Android',quote:'اندروید'}
      ],summary:'تست',skills:[],tips:['ویرایش']}:{matches:[],receipt}}
    }
    const result=await worker.fetch(new Request('https://karchin.example/api/cloud',{
      method:'POST',headers:{Origin:'https://karchin.example','Content-Type':'application/json'},
      body:JSON.stringify({consent:'cloud-v1',mode:'match',text:'حسابداری و اندروید CV_PRIVATE_MARKER'})
    }),env)
    assert.equal(result.status,200)
    const data=await result.json()
    assert.equal(embeddingCalls,1)
    assert.equal(data.reviewed,10000)
    assert.deepEqual(new Set(data.reviewedIds),new Set(publicJobs.map(j=>j.id)))
    assert.equal(data.matches.length,0)
    assert.equal(data.compared,10000)
    assert.equal(data.semantic.order.length,10000)
    assert.deepEqual(new Set(data.semantic.order.map(([id])=>id)),new Set(publicJobs.map(j=>j.id)))
    assert.deepEqual(data.semantic.order[0],[targetId,2])
    assert.equal(data.partial,false)
  } finally {
    db.close()
  }
})
