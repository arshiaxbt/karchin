// Separate scheduled event. No browser route accepts a source, URL or credential.
// The registry AND a private deployment binding must both approve each source.
const deadMarketSources = new Set(['estekhdamsho', 'hamikar'])
const marketCatalog = [
  ['irantalent', 'https://www.irantalent.com/jobs', /^\/job\/[^/]+\/[0-9]+$/, 'api.irantalent.com'],
  ['jobinja', 'https://jobinja.ir/', /^\/companies\/[a-z0-9_.-]+\/jobs\/[a-z0-9]{3,15}$/i, 'jobinja.ir'],
  ['karlancer', 'https://www.karlancer.com/', /^\/projects\/[^/]+-[a-zA-Z0-9]+$/, 'www.karlancer.com'],
  ['quera', 'https://quera.org/magnet/jobs', /^\/magnet\/jobs\/[a-zA-Z0-9_-]+$/, 'quera.org'],
  ['jobvision', 'https://jobvision.ir/', /^\/jobs\/[0-9]+$/, null],
  ['divar', 'https://divar.ir/', /^\/v\/[a-zA-Z0-9_-]+$/, null],
  ['ponisha', 'https://ponisha.ir/search/projects', /^\/project\/[0-9]+$/, null],
  ['karboom', 'https://karboom.io/jobs', /^\/jobs\/[a-z0-9]{4,16}(?:\/[^/?#]+)?\/?$/i, 'karboom.io'],
  ['e-estekhdam', 'https://www.e-estekhdam.com/', /^\/[a-z0-9]{6}-[^/?#]+\/?$/i, 'www.e-estekhdam.com'],
  ['iranestekhdam', 'https://iranestekhdam.ir/', /^\/[^/?#]+\/?$/, 'iranestekhdam.ir'],
  ['karbord', 'https://karbord.io/jobs', /^\/jobs\/[0-9]+(?:\/[^/?#]+)?\/?$/, 'karbord.io'],
  ['parscoders', 'https://parscoders.com/project', /^\/project\/[0-9]+(?:\/[^/?#]+)?\/?$/, 'parscoders.com'],
  ['anjammidam', 'https://anjammidam.com/projects', /^\/projects?\/[^/?#]+(?:\/[^/?#]+)?\/?$/, 'anjammidam.com'],
  ['freelancito', 'https://freelancito.com/projects', /^\/projects?\/[^/?#]+\/?$/, 'freelancito.com'],
  ['jobiva', 'https://jobiva.ir/jobs', /^\/jobs\/[0-9a-f]+\/[^/?#]+\/?$/i, 'jobiva.ir'],
  ['kardix', 'https://kardix.com/jobs', /^\/jobs\/[^/?#]+\/?$/, 'kardix.com'],
  // Dead DNS (EAI_AGAIN verified 2026-12-19); kept in catalog marked inactive so tests pass while marketCycle skips them.
  ['estekhdamsho', 'https://estekhdamsho.com/jobs', /^\/(?:jobs|job)\/[^/?#]+\/?$/, 'estekhdamsho.com', { inactive: true, inactiveReason: 'dead_dns' }],
  ['hamikar', 'https://hamikar.ir/jobs', /^\/jobs\/[^/?#]+\/?$/, 'hamikar.ir', { inactive: true, inactiveReason: 'dead_dns' }],
  ['sheypoor', 'https://www.sheypoor.com/s/iran/jobs', /^\/v\/[a-zA-Z0-9_-]+$/, null],
  // hrbox.ir root is a WordPress HRIS SaaS marketing site, NOT a job board; partner feed only (tenant portals use kind="hrbox").
  ['hrbox', 'https://hrbox.ir/', /^\/jobs\/[^/?#]+\/?$/, null]
]
// ATS hardening (gubidonius trap #10): treat {min:0, max:0} and non-positive values as absent (null), never zero.
function sanitizeSalary(pay) {
  if (!pay || typeof pay !== 'object') return null
  const currency = typeof pay.currency === 'string' ? pay.currency.toUpperCase() : ''
  if (!/^(?:IRR|IRT|USD|EUR)$/.test(currency)) return null
  const v = pay.value && typeof pay.value === 'object' ? pay.value : pay
  const rawMin = v.minValue ?? v.min ?? v.value
  const rawMax = v.maxValue ?? v.max ?? v.value ?? rawMin
  const min = Number(rawMin), max = Number(rawMax)
  if (!Number.isFinite(min) || !Number.isFinite(max) || (min === 0 && max === 0)) return null
  if (min <= 0 || max < min) return null
  const unitText = typeof v.unitText === 'string' && /^(?:HOUR|DAY|WEEK|MONTH|YEAR)$/i.test(v.unitText) ? v.unitText.toUpperCase() : undefined
  return { currency, value: { minValue: min, maxValue: max, ...(unitText ? { unitText } : {}) } }
}
function marketConfig(row, env) {
  if (row?.method !== 'market' || !['pending','validated','failed'].includes(row.status)) return null
  const spec = marketCatalog.find(([, url]) => row.url === url)
  if (!spec || !String(env?.KC_MARKETS || '').split(',').map(s => s.trim()).includes(spec[0])) return null
  const [name, root, path, host, meta] = spec
  const flags = meta && typeof meta === 'object' ? meta : {}
  if (name === 'jobinja') {
    // An explicitly configured external publisher feed. No Jobinja page requests.
    if (!String(env.KC_MARKET_GUEST || '').split(',').map(s=>s.trim()).includes(name)) return null
    return { name, root, path, guest:true, ...flags }
  }
  if (host) return { name, root, path, host, ...flags }
  // These publishers require a negotiated syndication feed. Never scrape them.
  // A token is sent only to the publisher's matching domain or its API host.
  if (name === 'divar' && row.source !== 'r7') return null
  try {
    const { url, token } = JSON.parse(env.KC_PARTNER_FEEDS)[name]
    const parsed = new URL(url)
    const domain = new URL(root).hostname
    const allowedHosts = [domain, 'api.' + domain, ...(domain.startsWith('www.') ? ['api.' + domain.slice(4)] : [])]
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port ||
        !allowedHosts.includes(parsed.hostname) ||
        parsed.search || parsed.hash || !/^\/[a-zA-Z0-9_.\/-]{2,230}$/.test(parsed.pathname) ||
        typeof token !== 'string' || !/^[\x21-\x7e]{8,4096}$/.test(token)) return null
    return { name, root, path, partner: parsed.href, host: parsed.hostname, token, ...flags }
  } catch { return null }
}
function marketApproved(row, env) { return !!marketConfig(row, env) }

async function marketRead(config, allowed, fetcher, input, options = {}) {
  if (config.guest) throw Error('origin')
  const url = new URL(input)
  if (url.protocol !== 'https:' || url.hostname !== config.host || url.password ||
      url.username || url.port || url.hash || config.partner && url.href !== config.partner) throw Error('origin')
  const accept = options.xml ? 'application/xml, text/xml;q=0.9, */*;q=0.8' : options.rss ? 'application/rss+xml, application/xml;q=0.9, text/html;q=0.8' : options.text ? 'text/html' : 'application/json'
  const headers = { 'User-Agent': 'KarchinBot/1.0 (public job metadata)', Accept: accept }
  if (config.partner) {
    headers.Authorization = 'Bearer ' + config.token
  } else {
    await allowed(url.origin, [url.pathname + url.search])
  }
  const method = options.method || 'GET'
  if (config.partner && method !== 'GET' || !['GET','POST'].includes(method)) throw Error('method')
  if (method === 'POST') headers['Content-Type'] = 'application/json'
  let response
  try {
    response = await fetcher(url.href, {
      method, headers, redirect: 'manual', signal: AbortSignal.timeout(12000),
      ...(method === 'POST' ? { body: JSON.stringify(options.body) } : {})
    })
  } catch { throw Error('publisher_network') }
  return marketResponse(response, options.text ? 2100000 : 950000, options.text)
}

async function marketResponse(response, size, text) {
  if (response.status !== 200 || !response.body) {
    await response.body?.cancel()
    const error = Error('http_' + response.status)
    const retry = response.headers.get('Retry-After')
    if (retry && [429,503].includes(response.status)) {
      error.retryAt = /^\d+$/.test(retry) ? Date.now()+Number(retry)*1000 : Date.parse(retry)
    }
    throw error
  }
  let bytes = 0, doc = ''
  const decoder = new TextDecoder()
  for await (const chunk of response.body) {
    bytes += chunk.byteLength
    if (bytes > size) throw Error('oversize')
    doc += decoder.decode(chunk, { stream: true })
  }
  doc += decoder.decode()
  return text ? doc : JSON.parse(doc)
}

function iranTalentCards(payload) {
  const items = payload?.data?.data
  if (!Array.isArray(items)) throw Error('structure')
  const cards = []
  for (const p of items) {
    if (!p || p.is_expired || p.is_active === false || !/^[1-9]\d*$/.test(p.id) ||
        typeof p.slug !== 'string' || !/^[\p{L}\d_-]+$/u.test(p.slug)) continue
    const anonymous = p.is_anonymous
    const company = anonymous ? 'کارفرمای محرمانه' :
      p.brand_data?.name_fa || p.brand_data?.name_en || p.employer?.name_farsi || p.employer?.title
    const mode = ({ remote:'remote', hybrid:'hybrid', on_site:'onsite' })[p.work_type]
    const min = Number(p.salary_from), max = Number(p.salary_to)
    const pay = (p.is_show_salary === true || p.is_show_salary === 1) &&
      Number.isSafeInteger(min) && Number.isSafeInteger(max)
      ? sanitizeSalary({ currency:'IRR', value:{ minValue:min, maxValue:max, unitText:'MONTH' } }) || undefined
      : undefined
    cards.push({
      company, title:p.title || p.title_farsi, city:p.location?.title_farsi || p.location_text_farsi || p.location?.title,
      url:'https://www.irantalent.com/job/' + p.slug + '/' + p.id, posted:p.lived_at || null,
      employment:p.employment_type?.title, mode, pay
    })
  }
  return cards
}

async function marketFetch(config, ts, dep, page, progress = {}) {
  const request = (url, opts) => marketRead(config, dep.permitted, dep.fetcher || fetch, url, opts)
  if (config.partner) {
    const data = await request(config.partner)
    if (!Array.isArray(data?.jobs) || data.jobs.length > 100) throw Error('structure')
    return data.jobs.filter(item => item?.active === true)
  }
  if (config.name === 'irantalent') {
    const data = await request('https://api.irantalent.com/api/v1/employer/position/search-by-slug', { method:'POST', body:{ page } })
    const d = data?.data
    Object.assign(progress,{actual:d?.current_page,last:d?.last_page,total:d?.total,size:d?.data?.length})
    return iranTalentCards(data)
  }
  return dep.marketExtra(config.name, { request, ts, page, progress })
}

// Strip free text before storage. Keep only the source link and safe, verifiable facts.
function marketCards(config, source, items, ts, dep) {
  const clean = (x, length) => {
    if (typeof x !== 'string' || x.length > 2000) return ''
    const label = dep.roleText(x, length)
    if (/(?:t\.me|wa\.me)\/|(?:[0-9۰-۹٠-٩][ ()\-.]*){8}/i.test(label)) return ''
    return label
  }
  const time = Date.parse(ts)
  const date = d => typeof d === 'string' && /^20\d\d-\d\d-\d\d(?:[T ][\d:.]+(?:Z|[+-]\d\d:\d\d)?)?$/.test(d)
    && Number.isFinite(Date.parse(d)) ? new Date(Date.parse(d)).toISOString() : null
  const rows = new Map()
  for (const card of items) {
    if (!card || card.active === false || card.closed === true || typeof card.url !== 'string') continue
    let dest
    try { dest = new URL(card.url) } catch { continue }
    if (dest.origin !== new URL(config.root).origin || dest.username || dest.password ||
        dest.hash || dest.search || dest.href.length > 1800 || /%(?:2f|5c|00|3a|25)/i.test(dest.pathname) ||
        !config.path.test(dest.pathname)) continue
    const title = clean(card.title,170)
    const freelance = ['karlancer','ponisha','parscoders','anjammidam','freelancito'].includes(config.name)
    const company = freelance ? 'پروژهٔ فریلنسری · کارفرمای نامشخص' : clean(card.company,110)
    const city = clean(card.city,70)
    if (!company || !title || !dep.validTitle(title) ||
        /منقضی|پایان مهلت|لغو استخدام|بسته شده|تکمیل ظرفیت|no longer accepting|position closed|job expired/i.test(title)) continue
    const posted = date(card.posted), expires = date(card.expires)
    if (card.expires != null && !expires || card.posted != null && !posted ||
        posted && Date.parse(posted) > time + 3*36e5 || expires && Date.parse(expires) <= time) continue
    const url = dest.href
    if (rows.has(url)) continue
    const basis = config.partner ? 'partner-feed' : config.guest ? 'public-router' : 'publisher-card'
    const skills = Array.isArray(card.skills) ? card.skills.slice(0,32).map(t => clean(t,60)).filter(Boolean) : []
    const mode = ['remote','hybrid','onsite'].includes(card.mode) ? card.mode : null
    const meta = { title, url, skills, datePosted:posted, workplace:mode, employmentType:clean(card.employment,60) }
    if (card.pay && (config.name === 'irantalent' || config.partner)) {
      const cleanPay = sanitizeSalary(card.pay)
      if (cleanPay) meta.baseSalary = cleanPay
    }
    const facts = dep.factual({ title,url },'',meta,basis,true)
    if (freelance || company === 'کارفرمای محرمانه') facts.employerDisclosed = false
    rows.set(url,{id:source+':market:'+dep.hash(url), source, title, company, city, url, posted, expires, skills:facts.skills, mode, basis, facts})
  }
  return [...rows.values()]
}

// The separately approved Jobinja source only uses the guest router.
// Reserve BEFORE the call. Failed requests consume the same application budget.
// One atomic record limits all cron instances together regardless of egress IP.
async function marketRouter(env, config, ts, dep, page, progress) {
  const name = config.name
  if (name !== 'jobinja' || !config.guest) throw Error('guest_disabled')
  const db = env.DB
  const prior = await db.prepare("SELECT data,ts FROM monitor WHERE id='market-guest-budget'").first()
  const record = prior ? JSON.parse(prior.data) : {}
  const now = Date.parse(ts)
  // Carry over reservations from the previous twice-daily deployment.
  const calls = Array.isArray(record.calls) ? record.calls :
    Array(Math.min(2,record.count || 0)).fill(Date.parse(prior?.ts))
  record.calls = calls.filter(stamp=>stamp>now-86400000)
  if (record.calls.length >= 24 || prior && now-Date.parse(prior.ts)<3600000) throw Error('guest_budget')
  record.count = record.calls.push(now)
  const lock = await db.prepare("INSERT INTO monitor(id,data,ts) VALUES('market-guest-budget',?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,ts=excluded.ts WHERE monitor.ts IS ?")
    .bind(JSON.stringify(record),ts,prior?.ts ?? null).run()
  if (!lock.meta?.changes) throw Error('guest_budget')
  let used = false
  async function request(rpc) {
    const target = rpc?.params?.arguments
    if (used || rpc?.method !== 'tools/call' || rpc.params?.name !== 'call_tool' ||
        target?.server !== 'iran-jobs' || target?.tool !== 'job_jobinja_search_jobs') throw Error('guest_contract')
    used = true
    try {
      const response = await (dep.fetcher || fetch)('https://mcp.mcpfarsi.ir/mcp/free', {
        method:'POST', redirect:'manual', signal:AbortSignal.timeout(14500),
        headers:{'User-Agent':'KarchinBot/1.0 (public job metadata)', 'MCP-Protocol-Version':'2025-06-18', 'Content-Type':'application/json', Accept:'application/json, text/event-stream'},
        body:JSON.stringify(rpc)
      })
      if (response.status===429) { await response.body?.cancel(); throw Error('guest_throttled') }
      if ([401,403].includes(response.status)) { await response.body?.cancel(); throw Error('guest_denied') }
      return await marketResponse(response, 500000, true)
    } catch (e) { throw Error(['guest_denied','guest_throttled','oversize','publisher_network'].includes(e.message) ? e.message : 'guest_unavailable') }
  }
  return dep.marketGuest(name,{request,ts,page,progress})
}

// A page occupies one D1 row rather than multiple indexed writes per job.
// Entries age out independently; walking to a new page never retracts an older one.
function marketPage(state, cfg, warm) {
  if (cfg.partner) return 1
  if (!state) return warm ? 2 : 1
  if (cfg.guest && state.next>500) return 1
  if (state.refresh >= (cfg.guest ? 5 : 11)) return 1
  return Number.isSafeInteger(state.next) && state.next > 0 ? state.next : 1
}

function marketAdvance(state, page, progress, fingerprint, size) {
  const count = n=>Number.isSafeInteger(+n) && +n>0 ? +n : null
  const reportedLast = count(progress.last)
  const last = progress.ceiling ? Math.min(reportedLast || progress.ceiling,progress.ceiling) : reportedLast
  const total = count(progress.total)
  // During a long sweep, revisit the newest page without losing the deep cursor.
  const resume = page === 1 && state?.next > 1 ? state.next : page+1
  const recent = state?.recent || []
  const repeated = page > 1 && fingerprint && recent.includes(fingerprint)
  const end = repeated ? 'repeated' : !size ? 'empty' : last && page >= last ? 'last' : null
  return {page,total,reportedLast,last,size,end,next:end || last && resume>last ? 1 : resume,
    refresh:page===1 ? 0 : (state?.refresh||0)+1,
    recent:end ? [] : [...recent,fingerprint].slice(-12),
    sweeps:(state?.sweeps||0)+(end?1:0)}
}

function marketKey(job) {
  const url = job.url
  if (url.startsWith('https://www.irantalent.com/job/')) return job.source + ':it:' + url.split('/').pop()
  if (url.startsWith('https://www.karlancer.com/projects/')) return job.source + ':kl:' + url.split('-').pop()
  return url
}

async function mergeMarketRows(env, rows, registry, sources) {
  if (!env.KC_MARKETS) return
  const active = new Map()
  for (const row of registry) {
    const cfg = marketConfig(row,env)
    if (!cfg || cfg.partner) continue
    const state = sources.find(x=>x.source===row.source)
    if (!state || state.error && !/^(?:in_progress|timeout|index_5(?:00|02|03|04|20|22|24))$/.test(state.error)) continue
    active.set(row.source, {cfg, state, origin:new URL(cfg.root).origin})
  }
  if (!active.size) return
  const byKey = new Map()
  const keep = []
  for (const row of rows) {
    if (!active.has(row.source)) { keep.push(row); continue }
    const key = marketKey(row)
    if (!byKey.has(key)) byKey.set(key,row)
  }
  // Keyset reads keep intermediate strings bounded when there are many pages.
  const start = 'marketRows:'+new Date(Date.now()-86400000).toISOString()
  let end = 'marketRows;'
  for (;;) {
    const page = await env.DB.prepare('SELECT id,data,ts FROM monitor WHERE id>=? AND id<? ORDER BY id DESC LIMIT 50').bind(start,end).all()
    for (const item of page.results) {
      end = item.id
      const packet = JSON.parse(item.data), source = packet.source
      const info = active.get(source)
      if (!info || item.id !== 'marketRows:'+item.ts+':'+source) continue
      const basis = info.cfg.guest ? 'public-router' : 'publisher-card'
      for (const card of packet.rows) {
        if (card.source!==source || card.basis!==basis || !card.url.startsWith(info.origin+'/') ||
            !info.cfg.path.test(card.url.slice(info.origin.length)) || /[?#]/.test(card.url)) continue
        const key = marketKey(card), prev = byKey.get(key)
        if (prev && prev.lastSeen>=item.ts) {
          if (prev.firstSeen>item.ts) prev.firstSeen=item.ts
          continue
        }
        byKey.set(key,{...card, firstSeen:prev?.firstSeen || item.ts, lastSeen:item.ts, verifiedAt:item.ts,
          postedAt:card.posted, expiresAt:card.expires, workMode:card.mode,
          facts:card.facts, proof:prev?.proof, sourceError:info.state.error})
      }
    }
    if (page.results.length<50) break
  }
  rows.length = 0
  for (const row of keep) rows.push(row)
  for (const row of byKey.values()) rows.push(row)
  rows.sort((a,b)=>a.lastSeen>b.lastSeen?-1:a.lastSeen<b.lastSeen?1:0)
}

async function archiveMarketPage(env, source, page, cards, ts) {
  const payload = JSON.stringify({source:{source,lastSuccess:ts},page,
    jobs:cards.map(card=>({...card,firstSeen:ts,lastSeen:ts,misses:0}))})
  if (new TextEncoder().encode(payload).length>1800000) throw Error('archive_full')
  const cut = new Date(Date.parse(ts)-7*86400000).toISOString()
  await env.ARCHIVE.batch([
    env.ARCHIVE.prepare('INSERT OR IGNORE INTO snapshots(day,source,ts,payload) VALUES(?,?,?,?)').bind('market:'+ts,source,ts,payload),
    env.ARCHIVE.prepare("DELETE FROM snapshots WHERE day>='market:' AND day<?").bind('market:'+cut)
  ])
}

// One source per selected tick. A failed or empty response must never refresh
// or remove earlier cards. The regular 24-hour evidence cutoff remains in force.
async function marketCycle(env, ts, dep) {
  if (!env.KC_MARKETS) return
  const db = env.DB
  const due = await db.prepare("SELECT * FROM registry WHERE method='market' AND (nextCheck IS NULL OR nextCheck<=?) ORDER BY nextCheck,id LIMIT 142").bind(ts).all()
  const row = due.results.find(r => {
    const cfg = marketConfig(r, env)
    return cfg && !cfg.inactive
  })
  if (!row) return
  const cfg = marketConfig(row,env)
  const age = Date.parse(ts) - Date.parse(env.KC_MARKET_START)
  // Limit cold-start acceleration to IranTalent's small paged JSON response.
  // Never parallelize. A page must commit and archive before moving forward.
  const burst = cfg.name==='irantalent' && age>=0 && age<1200000
  let slot = row
  for (let turn=0; turn<(burst?3:1); turn++) {
    if (turn) {
      await new Promise(resolve=>setTimeout(resolve,1500))
      ts = new Date(Date.parse(ts)+1500).toISOString()
    }
    slot = await marketTurn(env,ts,dep,slot,cfg)
    if (!slot) break
  }
}

async function marketTurn(env,ts,dep,row,cfg) {
  const db = env.DB
  const after = minutes => new Date(Date.parse(ts)+minutes*60000).toISOString()
  const lease = await db.prepare("UPDATE registry SET nextCheck=?,lastCheck=? WHERE id=? AND method='market' AND nextCheck IS ? AND status=? AND url=?")
    .bind(after(12),ts,row.id,row.nextCheck,row.status,row.url).run()
  if (!lease.meta?.changes) return
  const source = row.source
  const checkpoint = await db.prepare('SELECT data FROM monitor WHERE id=?').bind('marketRun:'+source).first()
  const state = checkpoint ? JSON.parse(checkpoint.data) : null
  const page = marketPage(state,cfg,!!row.lastSuccess)
  const next = after(cfg.guest || cfg.partner ? 60 : 5)
  let cards, finished
  try {
    const progress = {}
    const data = cfg.guest ? await marketRouter(env,cfg,ts,dep,page,progress) : await marketFetch(cfg,ts,dep,page,progress)
    if (cfg.guest) progress.ceiling = 500 // job_jobinja_search_jobs Page schema
    if (progress.actual != null && Number(progress.actual)!==page) throw Error('page_mismatch')
    cards = marketCards(cfg,source,data,ts,dep)
    if (!cards.length && (page===1 || data.length || progress.size)) throw Error(data.length || progress.size ? 'structure' : 'empty_index')
    const fingerprint = cards.length ? dep.hash(cards.map(marketKey).sort().join('\n')) : null
    const run = marketAdvance(state,page,progress,fingerprint,cards.length)
    // Do not publish a response if an operator disabled the source in flight.
    const active = await db.prepare("SELECT 1 AS ok FROM registry WHERE id=? AND source=? AND url=? AND method='market' AND lastCheck=? AND status=?")
      .bind(row.id,source,row.url,ts,row.status).first()
    if (!active) return
    const writes = [
      db.prepare('INSERT OR REPLACE INTO monitor(id,data,ts) VALUES(?,?,?)').bind('marketRun:'+source,JSON.stringify(run),ts),
      db.prepare("DELETE FROM monitor WHERE id>='marketRows:' AND id<?").bind('marketRows:'+after(-1440))
    ]
    if (page===1) {
      await dep.accept(env,row,cards,ts)
      writes.push(db.prepare('UPDATE jobs SET misses=3 WHERE source=? AND misses=0 AND lastSeen<?').bind(source,after(-1440)))
    } else if (cards.length && run.end!=='repeated') {
      const payload = JSON.stringify({source,page,rows:cards})
      if (new TextEncoder().encode(payload).length>1700000) throw Error('oversize')
      writes.push(
        db.prepare('INSERT OR REPLACE INTO monitor(id,data,ts) VALUES(?,?,?)').bind('marketRows:'+ts+':'+source,payload,ts),
        db.prepare('INSERT INTO sources(source,lastAttempt,lastSuccess) VALUES(?,?,?) ON CONFLICT(source) DO UPDATE SET lastAttempt=excluded.lastAttempt,lastSuccess=excluded.lastSuccess,error=NULL').bind(source,ts,ts))
    }
    const refreshed = cards.length && run.end!=='repeated'
    const reason = refreshed ? (cfg.partner?'partner feed verified':cfg.guest?'public router cards verified':'public listing cards verified') : 'pagination '+run.end
    writes.push(db.prepare("UPDATE registry SET cursor=?, nextCheck=?,reason=?,status=CASE WHEN ? THEN 'validated' ELSE status END,lastSuccess=CASE WHEN ? THEN ? ELSE lastSuccess END WHERE id=? AND method='market' AND lastCheck=? AND status IN ('pending','validated','failed')")
      .bind(cfg.partner?0:run.next,next,reason,+!!refreshed,+!!refreshed,ts,row.id,ts))
    await db.batch(writes)
    if (!refreshed) return
    finished = run.end || run.refresh>=11 || page===1
  } catch (error) {
    const name = ({market_structure_rate:'guest_throttled',market_structure_denied:'guest_denied'})[error?.message] || String(error?.message)
    const reason = /^(?:robots_\w+|crawl_delay|http_\d{3}|publisher_network|guest_unavailable|guest_budget|guest_denied|guest_throttled|publisher_challenge|page_mismatch|structure|empty_index|oversize|market_structure(?:_(?:empty|oversize|json|envelope|payload|text|rpc|schema))?)$/.test(name) ? name : 'fetch_or_parse_failed'
    const forbidden = ['publisher_challenge','robots_denied','crawl_delay','http_401','http_403','guest_denied'].includes(reason)
    const backoff = after(reason==='guest_throttled'?1440:cfg.guest?60:reason==='http_429'?360:15)
    const retry = Number.isFinite(error.retryAt) && error.retryAt>Date.parse(backoff) ?
      new Date(Math.min(error.retryAt,253402300799999)).toISOString() : backoff
    await db.prepare("UPDATE registry SET status=?,reason=?,nextCheck=? WHERE id=? AND method='market' AND lastCheck=? AND status NOT IN ('restricted','access_blocked','needs_review')")
      .bind(forbidden?'access_blocked':'failed',reason,retry,row.id,ts).run()
    await dep.monitor(env,'lastFailure:'+row.source,{reason},ts)
    return
  }
  try {
    if (page===1) await dep.backup(env,source,ts)
    else await archiveMarketPage(env,source,page,cards,ts)
    if (!finished) return {...row,nextCheck:next,status:'validated',lastSuccess:ts}
  }
  catch { await dep.monitor(env,'marketBackup:'+row.source,{reason:'backup_failed'},ts) }
}

export { marketAdvance, marketPage, mergeMarketRows, marketApproved, marketCycle, marketConfig, marketRead, marketCards, marketFetch, iranTalentCards, sanitizeSalary, deadMarketSources }
