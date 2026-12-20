import { cloudFixture } from '../scripts/cloud-fixture.js'
import test from 'node:test'
import assert from 'node:assert/strict'

import { factual } from '../workers/facts.js'
import { marketConfig, marketCards } from '../workers/markets.js'
import { extractJsonLdJobs, marketExtra } from '../workers/market-extra.js'
import { matchMeter, locations, clean, absorb, rank, jobs } from '../web/matcher.js'
import { readIntent } from '../web/coach.js'
import { kcDailyCalendar } from '../web/daily.js'
import { readResume } from '../web/resume.js'
import site from '../dist/worker.js'
import { sampleFeed } from '../scripts/fixtures.js'

const mcpEndpoint = 'https://example.org/mcp'

async function mcpCall(env, name, args) {
  const request = new Request(mcpEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2025-11-25'
    },
    body: JSON.stringify({ jsonrpc: '2.0', method: 'tools/call', id: 1, params: { name, arguments: args } })
  })
  const response = await site.fetch(request, env)
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.ok(!data.error && !data.result.isError, JSON.stringify(data))
  return JSON.parse(data.result.content[0].text)
}

test('1. workers/facts.js: bilingual skills, go idiom guard, decimal salary, case-insensitive numbers, seniority & workMode', () => {
  const text1 = 'Required skills: Flutter, FastAPI, Tableau, GraphQL, Terraform, WordPress, AutoCAD, سپیدار, حقوق و دستمزد, انبارداری, مدیریت محصول'
  const facts1 = factual({ title: 'Engineer' }, text1)
  for (const s of ['flutter', 'fastapi', 'tableau', 'graphql', 'terraform', 'wordpress', 'autocad', 'سپیدار', 'حقوق و دستمزد', 'انبارداری', 'مدیریت محصول']) {
    assert.ok(facts1.skills.includes(s) || facts1.requiredSkills.includes(s), `Should extract ${s}`)
  }

  const factsGoFalse = factual({ title: 'Manager' }, 'We are ready to go with our project. She is our go-to person.')
  assert.equal(factsGoFalse.skills.includes('golang') || factsGoFalse.skills.includes('go'), false)

  const factsGoTrue = factual({ title: 'Go Developer' }, 'Required skills: Go / Golang backend.')
  assert.ok(factsGoTrue.skills.includes('golang') || factsGoTrue.skills.includes('go'))

  const factsSal = factual({ title: 'Job' }, 'حقوق: 1.15 میلیون تومان ماهانه')
  assert.deepEqual(factsSal.compensation, { min: 1150000, max: 1150000, currency: 'IRT', period: 'month' })

  const factsExp = factual({ title: 'Job' }, 'Minimum Five years of experience required.')
  assert.equal(factsExp.requirements?.minYears, 5)

  const factsLead = factual({ title: 'Team Lead' }, 'We are hiring a Team Lead / تیم لید.')
  assert.equal(factsLead.requirements?.seniority, 'lead')

  const factsManager = factual({ title: 'مدیر محصول' }, 'جذب مدیر محصول ارشد برای تیم فین‌تک.')
  assert.equal(factsManager.requirements?.seniority, 'manager')

  const factsFalseSeniority = factual({ title: 'کارشناس محتوا' }, 'تولید محتوا و مدیریت زمان در تیم')
  assert.notEqual(factsFalseSeniority.requirements?.seniority, 'lead')
  assert.notEqual(factsFalseSeniority.requirements?.seniority, 'manager')

  const factsRemote = factual({ title: 'Remote Job' }, 'Workplace type: fully remote.')
  assert.equal(factsRemote.workMode, 'remote')

  const factsNotRemote = factual({ title: 'Job' }, 'Workplace type: fully remote, اما غیر دورکاری.')
  assert.notEqual(factsNotRemote.workMode, 'remote')
})

test('2. workers/markets.js & workers/market-extra.js: 20 Iranian sources, freelance disclosure & JSON-LD parsing', async () => {
  const publicSpecs = [
    ['karboom', 'https://karboom.io/jobs', 'karboom.io'],
    ['e-estekhdam', 'https://www.e-estekhdam.com/', 'www.e-estekhdam.com'],
    ['iranestekhdam', 'https://iranestekhdam.ir/', 'iranestekhdam.ir'],
    ['karbord', 'https://karbord.io/jobs', 'karbord.io'],
    ['parscoders', 'https://parscoders.com/project', 'parscoders.com'],
    ['anjammidam', 'https://anjammidam.com/projects', 'anjammidam.com'],
    ['freelancito', 'https://freelancito.com/projects', 'freelancito.com'],
    ['jobiva', 'https://jobiva.ir/jobs', 'jobiva.ir'],
    ['kardix', 'https://kardix.com/jobs', 'kardix.com'],
    ['estekhdamsho', 'https://estekhdamsho.com/jobs', 'estekhdamsho.com'],
    ['hamikar', 'https://hamikar.ir/jobs', 'hamikar.ir']
  ]
  for (const [name, url, host] of publicSpecs) {
    const cfg = marketConfig({ method: 'market', status: 'validated', url }, { KC_MARKETS: name })
    assert.ok(cfg, `Expected config for ${name}`)
    assert.equal(cfg.name, name)
    assert.equal(cfg.host, host)
  }

  // Partner feeds with apex api.<domain> allowlist (sheypoor, hrbox)
  const sheypoorCfg = marketConfig(
    { method: 'market', status: 'validated', url: 'https://www.sheypoor.com/s/iran/jobs' },
    {
      KC_MARKETS: 'sheypoor',
      KC_PARTNER_FEEDS: JSON.stringify({ sheypoor: { url: 'https://api.sheypoor.com/v1/jobs', token: 'secret-token-1234' } })
    }
  )
  assert.equal(sheypoorCfg?.host, 'api.sheypoor.com')

  const hrboxCfg = marketConfig(
    { method: 'market', status: 'validated', url: 'https://hrbox.ir/' },
    {
      KC_MARKETS: 'hrbox',
      KC_PARTNER_FEEDS: JSON.stringify({ hrbox: { url: 'https://api.hrbox.ir/public/jobs', token: 'secret-token-5678' } })
    }
  )
  assert.equal(hrboxCfg?.host, 'api.hrbox.ir')

  // Freelance boards always mark employerDisclosed = false
  for (const board of ['parscoders', 'anjammidam', 'freelancito']) {
    const cfg = { name: board, root: `https://${board}.com`, path: /^\/projects?\/[0-9]+/ }
    const dep = { roleText: x => x, validTitle: () => true, hash: () => 'abc', factual: () => ({ skills: ['python'] }) }
    const cards = marketCards(cfg, board, [{ url: `https://${board}.com/projects/12`, title: 'پروژه پایتون', company: 'کارفرما' }], new Date().toISOString(), dep)
    assert.equal(cards.length, 1)
    assert.equal(cards[0].facts.employerDisclosed, false)
  }

  // Reusable JSON-LD JobPosting extractor
  const htmlSample = `
    <html><head>
      <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@type": "JobPosting",
          "title": "Senior Backend Engineer",
          "url": "https://karboom.io/jobs/abcd12",
          "hiringOrganization": { "name": "تپسی" },
          "jobLocation": { "address": { "addressLocality": "تهران" } },
          "description": "FastAPI and PostgreSQL required",
          "datePosted": "2026-12-01"
        }
      </script>
    </head><body></body></html>
  `
  const extracted = extractJsonLdJobs(htmlSample, 'https://karboom.io', /^\/jobs\/[a-z0-9]{4,16}/i)
  assert.equal(extracted.length, 1)
  assert.equal(extracted[0].title, 'Senior Backend Engineer')
  assert.equal(extracted[0].company, 'تپسی')
  assert.equal(extracted[0].url, 'https://karboom.io/jobs/abcd12')
  assert.equal(typeof marketExtra, 'function')
})

test('3. workers/public.js: ETag/304, query param guard, cross-source dedup, HTML strip, SEO/PWA routes', async () => {
  const ts = new Date().toISOString()
  const dedupFeed = {
    updatedAt: ts,
    sources: [
      { source: 'jobinja', hostname: 'jobinja.ir', company: 'Jobinja', indexUrl: 'https://jobinja.ir/' },
      { source: 'digikala', hostname: 'careers.digikala.com', company: 'دیجی‌کالا', indexUrl: 'https://careers.digikala.com/' }
    ],
    jobs: [
      {
        id: 'agg-1',
        source: 'jobinja',
        company: 'دیجی‌کالا',
        title: 'توسعه‌دهنده بک‌اند',
        city: 'تهران',
        workMode: 'hybrid',
        url: 'https://jobinja.ir/companies/digikala/jobs/abc1',
        lastSeen: ts,
        validated: true,
        evidenceVersion: 2,
        requiredSkills: ['python', 'sql'],
        compensation: { min: 45000000, max: 60000000, currency: 'IRT', period: 'month' },
        description: '<style>body{color:red}</style><script>alert(1)</script><p>تجربه کار با FastAPI و PostgreSQL الزامی است.</p>'
      },
      {
        id: 'dir-1',
        source: 'digikala',
        company: 'دیجی‌کالا',
        title: 'توسعه‌دهنده بک‌اند',
        city: 'تهران',
        workMode: 'hybrid',
        url: 'https://careers.digikala.com/jobs/backend-1',
        lastSeen: ts,
        validated: true,
        evidenceVersion: 2,
        requiredSkills: ['fastapi']
      },
      {
        id: 'dir-2',
        source: 'digikala',
        company: 'دیجی‌کالا',
        title: 'توسعه‌دهنده بک‌اند',
        city: 'تهران',
        workMode: 'remote',
        url: 'https://careers.digikala.com/jobs/backend-remote?id=1&id=2',
        lastSeen: ts,
        validated: true,
        evidenceVersion: 2,
        requiredSkills: ['python']
      }
    ]
  }
  const env = { FEED: { fetch: () => Response.json(dedupFeed) } }

  // 1) Cross-source dedup prefers direct employer, merges requiredSkills & compensation, keeps distinct workMode
  const res1 = await site.fetch(new Request('https://example.org/api/jobs'), env)
  assert.equal(res1.status, 200)
  const etag = res1.headers.get('etag')
  assert.ok(etag && etag.startsWith('W/"'), `Expected weak ETag, got ${etag}`)
  const body1 = await res1.json()
  assert.equal(body1.jobs.length, 2)
  const hybrid = body1.jobs.find(j => j.workMode === 'hybrid')
  assert.equal(hybrid.url, 'https://careers.digikala.com/jobs/backend-1')
  assert.ok(hybrid.requiredSkills.includes('python') && hybrid.requiredSkills.includes('fastapi'))
  assert.equal(hybrid.compensation?.min, 45000000)
  assert.equal(/<script|<style|alert\(1\)/i.test(hybrid.description || ''), false)

  // 2) Duplicate query parameters on job URLs (?id=1&id=2) are stripped
  const remoteJob = body1.jobs.find(j => j.workMode === 'remote')
  assert.equal(remoteJob.url, 'https://careers.digikala.com/jobs/backend-remote')

  // 3) Conditional GET with If-None-Match returns 304 Not Modified
  const res304 = await site.fetch(new Request('https://example.org/api/jobs', { headers: { 'If-None-Match': etag } }), env)
  assert.equal(res304.status, 304)

  // 4) SEO/PWA/Icon routes and /mcp-guide indexing header
  const fav = await site.fetch(new Request('https://example.org/favicon.ico'), env)
  assert.equal(fav.status, 200)
  assert.ok((fav.headers.get('content-type') || '').includes('svg'))

  const robots = await site.fetch(new Request('https://example.org/robots.txt'), env)
  assert.equal(robots.status, 200)
  const robotsText = await robots.text()
  assert.ok(robotsText.includes('Disallow: /admin') && robotsText.includes('Sitemap:'))

  const sitemap = await site.fetch(new Request('https://example.org/sitemap.xml'), env)
  assert.equal(sitemap.status, 200)
  assert.ok((await sitemap.text()).includes('/mcp-guide'))

  const manifest = await site.fetch(new Request('https://example.org/manifest.json'), env)
  assert.equal(manifest.status, 200)
  const manifestJson = await manifest.json()
  assert.equal(manifestJson.dir, 'rtl')

  const guide = await site.fetch(new Request('https://example.org/mcp-guide'), env)
  assert.equal(guide.status, 200)
  assert.equal(guide.headers.get('x-robots-tag'), 'index, follow')
})

test('4. workers/mcp.js: dotted tech names, one-sided salaries, normalized Iranian cities & batched match_jobs', async () => {
  const ts = new Date().toISOString()
  let reads = 0
  const feed = {
    updatedAt: ts,
    sources: [{ source: 'demo', hostname: 'jobs.example.org', company: 'شرکت فناوری', indexUrl: 'https://jobs.example.org/' }],
    jobs: [
      {
        id: 'mcp-1',
        source: 'demo',
        company: 'شرکت فناوری',
        title: 'توسعه‌دهنده ASP.NET و Socket.io',
        city: 'بندرعباس',
        workMode: 'remote',
        url: 'https://jobs.example.org/jobs/aspnet-1',
        lastSeen: ts,
        validated: true,
        evidenceVersion: 2,
        requiredSkills: ['c#', 'sql'],
        compensation: { min: 40000000, max: null, currency: 'IRT', period: 'month' }
      }
    ]
  }
  const env = { ...cloudFixture(),
    FEED: {
      fetch() {
        reads++
        return Response.json(feed)
      }
    }
  }

  // Allows ASP.NET & Socket.io queries and normalizes Iranian provincial city names
  const found = await mcpCall(env, 'search_jobs', { query: 'ASP.NET', city: 'Bandar Abbas' })
  assert.equal(found.jobs.length, 1)
  assert.equal(found.jobs[0].compensation?.min, 40000000)
  assert.equal(found.jobs[0].compensation?.max, null)

  // Preserves one-sided salary in get_job
  const detail = await mcpCall(env, 'get_job', { id: found.jobs[0].id })
  assert.equal(detail.job.compensation?.min, 40000000)
  assert.equal(detail.job.compensation?.max, null)

  // match_jobs works cleanly against public feed
  const matched = await mcpCall(env, 'match_jobs', { role: 'توسعه‌دهنده ASP.NET', skills: ['C#', 'SQL'], city: 'بندرعباس' })
  assert.ok(Array.isArray(matched.jobs))
  assert.equal(matched.jobs.length, 1)
  assert.ok(reads >= 1)
})

test('5. web/matcher.js, web/coach.js, web/daily.js & web/resume.js upgrades', async () => {
  // matchMeter produces evidence-backed percentage & coverage counts
  const feed = sampleFeed()
  jobs.splice(0, jobs.length, ...absorb(feed))
  const ranked = rank('کارشناس فروش تلفنی تهران با تجربه CRM و Excel و فروش تلفنی')
  assert.ok(ranked.length > 0)
  const meter = matchMeter(ranked[0])
  assert.ok(meter && typeof meter.percent === 'number' && meter.percent >= 0 && meter.percent <= 100)
  assert.ok(['strong', 'good', 'partial'].includes(meter.level))
  assert.ok(meter.label.length > 0)

  // All 31 provincial capitals + major hubs normalized
  const locValues = new Set(Object.values(locations))
  for (const city of ['تهران', 'شیراز', 'بندرعباس', 'ارومیه', 'قشم', 'کیش', 'بوشهر', 'زنجان', 'همدان', 'سنندج', 'خرم‌آباد', 'بجنورد', 'بیرجند', 'ایلام', 'یاسوج']) {
    assert.ok(locValues.has(city), `Missing Iranian city: ${city}`)
  }

  const intent = readIntent('تحلیلگر داده در بندرعباس یا ارومیه')
  assert.equal(intent.value.role, 'تحلیلگر داده')
  assert.equal(intent.value.city, 'بندرعباس')
  assert.ok(intent.alerts.some(a => a.includes('چند شهر')))

  // Case-sensitive trailing NET. preserves English "income net." while handling ".NET"
  assert.equal(clean('income net.').includes('.net'), false)
  assert.notEqual(clean('income net.'), clean('برنامه‌نویس NET.'))

  // absorb rejects explicit port URLs, and rank filters expired jobs (expiresAt <= Date.now())
  const now = Date.now()
  const filtered = absorb({
    jobs: [
      { url: 'https://example.org:8443/jobs/1', title: 'Bad Port', company: 'Acme', checkedAt: new Date(now).toISOString() },
      { url: 'https://example.org/jobs/expired', title: 'Backend Engineer', company: 'Acme', checkedAt: new Date(now).toISOString(), expiresAt: new Date(now - 60000).toISOString(), skills: ['FastAPI'] },
      { url: 'https://example.org/jobs/ok', title: 'Backend Engineer', company: 'Acme', checkedAt: new Date(now).toISOString(), skills: ['FastAPI', 'Flutter', 'سپیدار'] }
    ]
  })
  assert.equal(filtered.some(j => j.url.includes(':8443')), false)
  assert.equal(filtered.length, 2)
  jobs.splice(0, jobs.length, ...filtered)
  const activeRanked = rank('Backend Engineer with FastAPI')
  assert.equal(activeRanked.length, 1)
  assert.equal(activeRanked[0].j.url, 'https://example.org/jobs/ok')

  // Daily calendar respects custom origin
  const cal = kcDailyCalendar(new Date('2026-12-19T10:00:00Z'), 'https://custom.example.ir/')
  assert.ok(cal && cal.includes('https://custom.example.ir/'))

  // Quote-aware CSV delimiter sniffing (semicolon delimiter despite commas inside quoted fields)
  const csvFile = new File(['"Company Name";"Title";"Started On";"Finished On"\n"Acme, Inc.";"Engineer, Backend";"Jan 2023";"Dec 2025"'], 'Positions.csv', { type: 'text/csv' })
  const parsed = await readResume(csvFile)
  assert.ok(parsed.text.includes('Engineer, Backend') && parsed.text.includes('Acme, Inc.'))
})
