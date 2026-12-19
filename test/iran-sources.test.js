import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { marketConfig, marketCards, marketCycle, sanitizeSalary, deadMarketSources } from '../workers/markets.js'
import { marketExtra, extractJsonLdJobs, stripHtmlLinear, decodeEntitiesBounded, sanitizeBaseSalary, parseSitemapLocs, parseJobivaDetail } from '../workers/market-extra.js'
import {
  parseSnappGroup, parseSnappFood, parseDigikalaSitemap, parseDigikalaDetail,
  parseTapsiListing, parseTapsiDetail, parseSnappTripDetail, parseKarboomPortal,
  parseTelegramJobPost, parseTelegramChannelPreview
} from '../workers/extra-publishers.js'

test('jobiva.ir uses sitemap.xml -> jobs-N.xml -> Go-prerendered detail with strict hex path regex', async () => {
  const cfg = marketConfig(
    { method: 'market', status: 'validated', url: 'https://jobiva.ir/jobs' },
    { KC_MARKETS: 'jobiva' }
  )
  assert.ok(cfg)
  assert.ok(cfg.path.test('/jobs/0123456789abcdef/senior-backend-dev'))
  assert.equal(cfg.path.test('/jobs/only-one-segment'), false)
  assert.equal(cfg.path.test('/jobs/nothex!/slug'), false)

  const sitemapIndex = `<?xml version="1.0"?><sitemapindex>
    <sitemap><loc>https://jobiva.ir/jobs-1.xml</loc></sitemap>
    <sitemap><loc>https://jobiva.ir/jobs-2.xml</loc></sitemap>
  </sitemapindex>`
  const jobs1Xml = `<?xml version="1.0"?><urlset>
    <url><loc>https://jobiva.ir/jobs/abcdef0123456789/backend-engineer</loc></url>
    <url><loc>https://jobiva.ir/jobs/abcdef0123456789/backend-engineer</loc></url>
    <url><loc>https://jobiva.ir/jobs/invalid/should-skip</loc></url>
    <url><loc>https://other.example/jobs/abcdef0123456789/evil</loc></url>
    <url><loc>https://jobiva.ir/jobs/1122334455667788/data-analyst</loc></url>
  </urlset>`
  const detail1 = `<html><head>
    <title>توسعه‌دهنده بک‌اند — استخدام در شرکت نمونه | جابیوا</title>
    <meta name="description" content="فرصت شغلی دورکاری در تهران برای توسعه‌دهنده بک‌اند">
    <script type="application/ld+json">{"@type":"BreadcrumbList","itemListElement":[{"name":"خانه"},{"name":"توسعه‌دهنده بک‌اند — استخدام در شرکت نمونه"}]}</script>
  </head><body><div id="root"></div></body></html>`
  const detail2 = `<html><head>
    <title>جابیوا</title>
    <meta name="description" content="استخدام در اصفهان">
    <script type="application/ld+json">{"@graph":[{"@type":"BreadcrumbList","itemListElement":[{"name":"خانه"},{"name":"تحلیلگر داده — استخدام در پارس تک"}]}]}</script>
  </head></html>`

  const hits = []
  const progress = {}
  const rows = await marketExtra('jobiva', {
    page: 1,
    progress,
    request: async url => {
      hits.push(url)
      if (url === 'https://jobiva.ir/sitemap.xml') return sitemapIndex
      if (url === 'https://jobiva.ir/jobs-1.xml') return jobs1Xml
      if (url.endsWith('/backend-engineer')) return detail1
      if (url.endsWith('/data-analyst')) return detail2
      throw Error('unexpected_' + url)
    }
  })
  assert.equal(progress.total, 2)
  assert.equal(rows.length, 2)
  assert.equal(rows[0].title, 'توسعه‌دهنده بک‌اند')
  assert.equal(rows[0].company, 'شرکت نمونه')
  assert.equal(rows[0].city, 'تهران')
  assert.equal(rows[0].mode, 'remote')
  assert.equal(rows[0].posted, null)
  assert.equal(rows[1].title, 'تحلیلگر داده')
  assert.equal(rows[1].company, 'پارس تک')
  assert.equal(rows[1].city, 'اصفهان')
  assert.deepEqual(hits, [
    'https://jobiva.ir/sitemap.xml',
    'https://jobiva.ir/jobs-1.xml',
    'https://jobiva.ir/jobs/abcdef0123456789/backend-engineer',
    'https://jobiva.ir/jobs/1122334455667788/data-analyst'
  ])
  assert.equal(parseJobivaDetail('<title>آگهی منقضی — استخدام در شرکت الف | جابیوا</title>', 'https://jobiva.ir/jobs/abcd1234/expired'), null)
  assert.equal(parseSitemapLocs(jobs1Xml, 'https://jobiva.ir', /^\/jobs\/[0-9a-f]+\/[^/?#]+\/?$/i).length, 2)
})

test('e-estekhdam, karbord, anjammidam regexes, dead DNS markers, and hrbox partner-only invariant', async () => {
  const ee = marketConfig({ method: 'market', status: 'validated', url: 'https://www.e-estekhdam.com/' }, { KC_MARKETS: 'e-estekhdam' })
  assert.equal(ee.path.test('/kprk5p-استخدام-طراح-سایت'), true)
  assert.equal(ee.path.test('/about'), false)
  assert.equal(ee.path.test('/contact-us'), false)

  const kb = marketConfig({ method: 'market', status: 'validated', url: 'https://karbord.io/jobs' }, { KC_MARKETS: 'karbord' })
  assert.equal(kb.path.test('/jobs/12345'), true)
  assert.equal(kb.path.test('/jobs/12345/backend-dev'), true)

  const anj = marketConfig({ method: 'market', status: 'validated', url: 'https://anjammidam.com/projects' }, { KC_MARKETS: 'anjammidam' })
  assert.equal(anj.path.test('/projects/42/python-bot'), true)
  assert.equal(anj.path.test('/project/42'), true)

  for (const dead of ['estekhdamsho', 'hamikar']) {
    assert.equal(deadMarketSources.has(dead), true)
    const cfg = marketConfig({ method: 'market', status: 'validated', url: `https://${dead}.${dead === 'hamikar' ? 'ir' : 'com'}/jobs` }, { KC_MARKETS: dead })
    assert.equal(cfg.inactive, true)
    assert.equal(cfg.inactiveReason, 'dead_dns')
  }

  // marketCycle must skip inactive dead-DNS rows without calling fetch or updating DB
  let fetched = false
  const fakeEnv = {
    KC_MARKETS: 'estekhdamsho,hamikar',
    DB: {
      prepare: () => ({
        bind: () => ({
          all: async () => ({
            results: [
              { id: 50, source: 'es', url: 'https://estekhdamsho.com/jobs', method: 'market', status: 'pending' },
              { id: 51, source: 'hm', url: 'https://hamikar.ir/jobs', method: 'market', status: 'pending' }
            ]
          })
        })
      })
    }
  }
  await marketCycle(fakeEnv, '2026-12-19T12:00:00.000Z', {
    fetcher: () => { fetched = true; throw Error('should_not_fetch') }
  })
  assert.equal(fetched, false)

  // hrbox without partner feed stays null/unconfigured
  assert.equal(marketConfig({ method: 'market', status: 'validated', url: 'https://hrbox.ir/' }, { KC_MARKETS: 'hrbox' }), null)
})

test('ATS hardening: zero salary becomes null, linear HTML stripper preserves inline joins, JSON-LD flattens @graph and trailing commas', () => {
  assert.equal(sanitizeSalary({ currency: 'IRT', value: { minValue: 0, maxValue: 0, unitText: 'MONTH' } }), null)
  assert.equal(sanitizeBaseSalary({ currency: 'USD', min: 0, max: 0 }), null)
  assert.equal(sanitizeSalary({ currency: 'IRT', value: { minValue: 40000000, maxValue: 60000000, unitText: 'month' } }).value.unitText, 'MONTH')

  // marketCards strips {min:0, max:0} pay before calling factual
  const cfg = marketConfig({ method: 'market', status: 'validated', url: 'https://www.irantalent.com/jobs' }, { KC_MARKETS: 'irantalent' })
  let capturedMeta = null
  marketCards(cfg, 'it', [{
    title: 'Backend Engineer', company: 'Sample Co', city: 'تهران',
    url: 'https://www.irantalent.com/job/backend/123',
    pay: { currency: 'IRR', value: { minValue: 0, maxValue: 0, unitText: 'MONTH' } }
  }], '2026-12-19T12:00:00.000Z', {
    roleText: x => x, validTitle: () => true, hash: () => 'h1',
    factual: (_j, _r, meta) => { capturedMeta = meta; return { skills: [] } }
  })
  assert.equal(capturedMeta.baseSalary, undefined)

  // Linear HTML stripper: inline join + raw element skip + unclosed tag safety
  assert.equal(stripHtmlLinear('<p>Node<span>.js</span> &amp; Type&#x20;Script</p><script>bad()</script><svg><path/></svg><div'), 'Node.js & Type Script')
  assert.equal(decodeEntitiesBounded('&laquo;سلام&raquo; &ndash; &#x200c;'), '«سلام» – ‌')

  // @graph + hasPart + trailing comma + zero baseSalary ignored
  const html = `<script type="application/ld+json">{
    "@graph": [
      { "hasPart": [{ "@type": "JobPosting", "title": "Go <b>Dev</b>", "url": "https://example.ir/jobs/abc123", "hiringOrganization": {"name": "Pars"}, "baseSalary": {"currency":"IRT","value":{"minValue":0,"maxValue":0}}, }], }
    ]
  }</script>`
  const jobs = extractJsonLdJobs(html, 'https://example.ir', /^\/jobs\/[a-z0-9]+$/)
  assert.equal(jobs.length, 1)
  assert.equal(jobs[0].title, 'Go Dev')
  assert.equal(jobs[0].pay, undefined)
})

test('Direct Iranian employer parsers and opt-in public Telegram preview parser', () => {
  // Snapp Group multi-brand
  const sgHtml = `
    <a href="/fa/jobs/market/13076"><h3>مدیر محصول</h3><span>تهران</span></a>
    <a href="/fa/jobs/box/13075"><h3>Backend Engineer</h3><span>تهران</span></a>
    <a href="/fa/jobs/shop/12887"><h3>کارشناس فروش (منقضی)</h3></a>
    <a href="https://evil.example/fa/jobs/snapp/999"><h3>Evil</h3></a>
  `
  const sg = parseSnappGroup(sgHtml)
  assert.equal(sg.length, 2)
  assert.equal(sg[0].company, 'اسنپ‌مارکت')
  assert.equal(sg[1].company, 'اسنپ‌باکس')

  // SnappFood
  const sf = parseSnappFood('<a href="/job-details/4814"><h3>طراح محصول</h3><span>تهران</span></a><a href="/call-center">مرکز تماس</a>')
  assert.equal(sf.length, 1)
  assert.equal(sf[0].id, 'snappfood:4814')
  assert.equal(sf[0].company, 'اسنپ‌فود')

  // Digikala
  const dkIds = parseDigikalaSitemap('<urlset><url><loc>https://careers.digikala.com/job-positions/4837/</loc></url></urlset>')
  assert.deepEqual(dkIds, ['4837'])
  const dkDetail = parseDigikalaDetail('<h1>Senior DevOps</h1><span aria-label="City">تهران</span>', 'https://careers.digikala.com/job-positions/4837/')
  assert.deepEqual(dkDetail, { id: 'digikala:4837', title: 'Senior DevOps', city: 'تهران', company: 'دیجی‌کالا', source: 'digikala', url: 'https://careers.digikala.com/job-positions/4837/' })

  // Tapsi
  const tpIds = parseTapsiListing('<a href="/jobs/901">Legal</a><script>"/jobs/902"</script>')
  assert.deepEqual(tpIds, ['901', '902'])
  const tpDetail = parseTapsiDetail('<h1>Network Engineer</h1><p>تهران</p><button>ارسال رزومه</button>', 'https://careers.tapsi.ir/jobs/901')
  assert.equal(tpDetail.title, 'Network Engineer')
  assert.equal(tpDetail.city, 'تهران')

  // SnappTrip HRCando-backed detail
  const stUrl = 'https://careers.snapptrip.com/job-detail/11111111-2222-3333-4444-555555555555'
  const st = parseSnappTripDetail('<p class="text-info">Frontend Engineer</p><img src="location.svg"><span>تهران</span><button>درخواست همکاری</button>', stUrl)
  assert.equal(st.company, 'اسنپ‌تریپ')
  assert.equal(st.city, 'تهران')

  // Generic Karboom employer portal (e.g. jobs.shilafood.co)
  const kbHtml = `<div class="js-filter-item"><h3><a href="/jobs/ab12cd">حسابدار ارشد</a></h3><span class="md-text-size">تهران</span></div>
    <div class="js-filter-item"><h3><a href="/jobs/ef34gh">بسته شده</a></h3></div>`
  const kb = parseKarboomPortal(['shila', 'فست‌فود شیلا', 'https://jobs.shilafood.co/jobs', 'karboom', '^/jobs/[a-z0-9]{4,16}(?:/[^/?#]+)?/?$'], kbHtml)
  assert.equal(kb.length, 1)
  assert.equal(kb[0].id, 'shila:ab12cd')
  assert.equal(kb[0].city, 'تهران')

  // Public Telegram preview parser: OFF by default, PII-stripped when explicitly enabled
  const tgHtml = `
    <div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="workinja/101">
      <div class="tgme_widget_message_text">#استخدام<br>عنوان شغلی: برنامه‌نویس Python<br>شرکت: فناوری نمونه<br>شهر: تهران<br>ارسال رزومه: hr@example.com @hr_handle 09121234567</div>
      <time datetime="2026-12-19T10:00:00+00:00"></time>
    </div></div>
    <div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="workinja/102">
      <div class="tgme_widget_message_text">جویای کار هستم برنامه‌نویس React آماده همکاری</div>
      <time datetime="2026-12-19T11:00:00+00:00"></time>
    </div></div>
  `
  assert.deepEqual(parseTelegramChannelPreview(tgHtml, 'workinja'), [])
  assert.deepEqual(parseTelegramChannelPreview(tgHtml, 'workinja', { enabled: true, allowedChannels: ['other'] }), [])
  const parsedTg = parseTelegramChannelPreview(tgHtml, 'workinja', { enabled: true, allowedChannels: ['workinja'] })
  assert.equal(parsedTg.length, 1)
  assert.equal(parsedTg[0].title, 'برنامه‌نویس Python')
  assert.equal(parsedTg[0].company, 'فناوری نمونه')
  assert.equal(parsedTg[0].city, 'تهران')
  assert.equal(parsedTg[0].url, 'https://t.me/workinja/101')
  assert.doesNotMatch(JSON.stringify(parsedTg), /hr@example\.com|@hr_handle|09121234567/)
  assert.equal(parseTelegramJobPost('<div data-post="workinja/103"><div class="tgme_widget_message_text">دوره آموزشی پایتون</div></div>', 'workinja'), null)
})

test('public workers/sync.js preserves empty approved/supplemental invariants and removes row.id>=134 skip', () => {
  const syncSrc = readFileSync('workers/sync.js', 'utf8')
  assert.match(syncSrc, /^const approved=new Map\(\[\]\);$/m)
  assert.match(syncSrc, /^const supplemental=\[\];$/m)
  assert.equal(/row\.id\s*>=\s*134/.test(syncSrc), false)
})
