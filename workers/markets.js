// Separate scheduled event. No browser route accepts a source, URL or credential.
// The registry AND a private deployment binding must both approve each source.
const marketCatalog = [
  ['irantalent', 'https://www.irantalent.com/jobs', /^\/job\/[^/]+\/[0-9]+$/, 'api.irantalent.com'],
  ['jobinja', 'https://jobinja.ir/', /^\/companies\/[a-z0-9_.-]+\/jobs\/[a-z0-9]{3,15}$/i, 'jobinja.ir'],
  ['karlancer', 'https://www.karlancer.com/', /^\/projects\/[^/]+-[a-zA-Z0-9]+$/, 'www.karlancer.com'],
  ['quera', 'https://quera.org/magnet/jobs', /^\/magnet\/jobs\/[a-zA-Z0-9_-]+$/, 'quera.org'],
  ['jobvision', 'https://jobvision.ir/', /^\/jobs\/[0-9]+$/, null],
  ['divar', 'https://divar.ir/', /^\/v\/[a-zA-Z0-9_-]+$/, null],
  ['ponisha', 'https://ponisha.ir/search/projects', /^\/project\/[0-9]+$/, null]
]
function marketConfig(row, env) {
  if (row?.method !== 'market' || !['pending','validated','failed'].includes(row.status)) return null
  const spec = marketCatalog.find(([, url]) => row.url === url)
  if (!spec || !String(env?.KC_MARKETS || '').split(',').map(s => s.trim()).includes(spec[0])) return null
  const [name, root, path, host] = spec
  if (name === 'jobinja') {
    // An explicitly configured external publisher feed. No Jobinja page requests.
    if (!String(env.KC_MARKET_GUEST || '').split(',').map(s=>s.trim()).includes(name)) return null
    return { name, root, path, guest:true }
  }
  if (host) return { name, root, path, host }
  // These publishers require a negotiated syndication feed. Never scrape them.
  // A token is sent only to the publisher's matching domain or its API host.
  if (name === 'divar' && row.source !== 'r7') return null
  try {
    const { url, token } = JSON.parse(env.KC_PARTNER_FEEDS)[name]
    const parsed = new URL(url)
    const domain = new URL(root).hostname
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port ||
        ![domain, 'api.' + domain].includes(parsed.hostname) ||
        parsed.search || parsed.hash || !/^\/[a-zA-Z0-9_.\/-]{2,230}$/.test(parsed.pathname) ||
        typeof token !== 'string' || !/^[\x21-\x7e]{8,4096}$/.test(token)) return null
    return { name, root, path, partner: parsed.href, host: parsed.hostname, token }
  } catch { return null }
}
function marketApproved(row, env) { return !!marketConfig(row, env) }

async function marketRead(config, allowed, fetcher, input, options = {}) {
  if (config.guest) throw Error('origin')
  const url = new URL(input)
  if (url.protocol !== 'https:' || url.hostname !== config.host || url.password ||
      url.username || url.port || url.hash || config.partner && url.href !== config.partner) throw Error('origin')
  const headers = { 'User-Agent': 'KarchinBot/1.0 (public job metadata)', Accept: options.text ? 'text/html' : 'application/json' }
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
    throw Error('http_' + response.status)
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
  for (const p of items.slice(0,40)) {
    if (!p || p.is_expired || p.is_active === false || !/^[1-9]\d*$/.test(p.id) ||
        typeof p.slug !== 'string' || !/^[\p{L}\d_-]+$/u.test(p.slug)) continue
    const anonymous = p.is_anonymous
    const company = anonymous ? 'کارفرمای محرمانه' :
      p.brand_data?.name_fa || p.brand_data?.name_en || p.employer?.name_farsi || p.employer?.title
    const mode = ({ remote:'remote', hybrid:'hybrid', on_site:'onsite' })[p.work_type]
    const min = Number(p.salary_from), max = Number(p.salary_to)
    const pay = (p.is_show_salary === true || p.is_show_salary === 1) &&
      Number.isSafeInteger(min) && Number.isSafeInteger(max) && min > 0 && max >= min ?
      { currency:'IRR', value:{ minValue:min, maxValue:max, unitText:'MONTH' } } : undefined
    cards.push({
      company, title:p.title || p.title_farsi, city:p.location?.title_farsi || p.location_text_farsi || p.location?.title,
      url:'https://www.irantalent.com/job/' + p.slug + '/' + p.id, posted:p.lived_at || null,
      employment:p.employment_type?.title, mode, pay
    })
  }
  return cards
}

async function marketFetch(config, ts, dep, page) {
  const request = (url, opts) => marketRead(config, dep.permitted, dep.fetcher || fetch, url, opts)
  if (config.partner) {
    const data = await request(config.partner)
    if (!Array.isArray(data?.jobs) || data.jobs.length > 100) throw Error('structure')
    return data.jobs.filter(item => item?.active === true)
  }
  if (config.name === 'irantalent') {
    const data = await request('https://api.irantalent.com/api/v1/employer/position/search-by-slug', { method:'POST', body:{ page } })
    return iranTalentCards(data)
  }
  return dep.marketExtra(config.name, { request, ts, page })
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
    const freelance = ['karlancer','ponisha'].includes(config.name)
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
    if (card.pay && config.name === 'irantalent') meta.baseSalary = card.pay
    const facts = dep.factual({ title,url },'',meta,basis,true)
    rows.set(url,{id:source+':market:'+dep.hash(url), source, title, company, city, url, posted, expires, skills:facts.skills, mode, basis, facts})
    if (rows.size >= 40) break
  }
  return [...rows.values()]
}

// The separately approved Jobinja source only uses the guest router.
// Reserve BEFORE the call. Failed requests consume the same application budget.
// One atomic record limits all cron instances together regardless of egress IP.
async function marketRouter(env, config, ts, dep) {
  const name = config.name
  if (name !== 'jobinja' || !config.guest) throw Error('guest_disabled')
  const db = env.DB
  const prior = await db.prepare("SELECT data,ts FROM monitor WHERE id='market-guest-budget'").first()
  const day = ts.slice(0,10)
  const record = prior?.ts?.startsWith(day) ? JSON.parse(prior.data) : {count:0}
  const slot = ts.slice(0,10) + (ts.slice(11,13) < '12' ? 'am' : 'pm')
  if (record.count >= 2 || record[name] === slot ||
      prior && Date.parse(ts) - Date.parse(prior.ts) < 120000) throw Error('guest_budget')
  record.count++
  record[name] = slot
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
      if ([401,403].includes(response.status)) { await response.body?.cancel(); throw Error('guest_denied') }
      return await marketResponse(response, 500000, true)
    } catch (e) { throw Error(e.message === 'guest_denied' ? 'guest_denied' : 'guest_unavailable') }
  }
  return dep.marketGuest(name,{request,ts})
}

// One source per selected tick. A failed or empty response must never refresh
// or remove earlier cards. The regular 24-hour evidence cutoff remains in force.
async function marketCycle(env, ts, dep) {
  if (!env.KC_MARKETS) return
  const db = env.DB
  const due = await db.prepare("SELECT * FROM registry WHERE method='market' AND (nextCheck IS NULL OR nextCheck<=?) ORDER BY nextCheck,id LIMIT 142").bind(ts).all()
  const row = due.results.find(r => marketApproved(r,env))
  if (!row) return
  const cfg = marketConfig(row,env)
  const after = minutes => new Date(Date.parse(ts)+minutes*60000).toISOString()
  const lease = await db.prepare("UPDATE registry SET nextCheck=?,lastCheck=? WHERE id=? AND method='market' AND nextCheck IS ? AND status=? AND url=?")
    .bind(after(12),ts,row.id,row.nextCheck,row.status,row.url).run()
  if (!lease.meta?.changes) return
  const cursor = Number(row.cursor)||0
  const page = cfg.partner || cfg.name==='karlancer' || cursor%2===0 ? 1 : 2+Math.floor(cursor/2)%3
  const next = after(cfg.guest ? 720 : cfg.partner ? 60 : 30)
  try {
    const data = cfg.guest ? await marketRouter(env,cfg,ts,dep) : await marketFetch(cfg,ts,dep,page)
    const cards = marketCards(cfg,row.source,data,ts,dep)
    if (!cards.length) throw Error(data.length ? 'structure' : 'empty_index')
    // Do not publish a response if an operator disabled the source in flight.
    const active = await db.prepare("SELECT 1 AS ok FROM registry WHERE id=? AND source=? AND url=? AND method='market' AND lastCheck=? AND status=?")
      .bind(row.id,row.source,row.url,ts,row.status).first()
    if (!active) return
    await dep.accept(env,row,cards,ts)
    await db.batch([
      db.prepare("UPDATE registry SET cursor=?, nextCheck=?,reason=? WHERE id=? AND method='market' AND lastCheck=?")
        .bind((cursor+1)%6,next,cfg.partner?'partner feed verified':cfg.guest?'public router cards verified':'public listing cards verified',row.id,ts),
      db.prepare('UPDATE jobs SET misses=3 WHERE source=? AND misses=0 AND lastSeen<?').bind(row.source,after(-1440))
    ])
  } catch (error) {
    const name = String(error?.message)
    const reason = /^(?:robots_\w+|crawl_delay|http_\d{3}|publisher_network|guest_unavailable|guest_budget|guest_denied|structure|empty_index|oversize|market_structure)$/.test(name) ? name : 'fetch_or_parse_failed'
    const forbidden = !(page > 1 && reason === 'robots_denied') && ['robots_denied','crawl_delay','http_401','http_403','guest_denied'].includes(reason)
    await db.prepare("UPDATE registry SET status=?,reason=?,nextCheck=?,cursor=0 WHERE id=? AND method='market' AND lastCheck=? AND status NOT IN ('restricted','access_blocked','needs_review')")
      .bind(forbidden?'access_blocked':'failed',reason,after(cfg.guest?720:reason==='http_429'?360:60),row.id,ts).run()
    await dep.monitor(env,'lastFailure:'+row.source,{reason},ts)
    return
  }
  try { await dep.backup(env,row.source,ts) }
  catch { await dep.monitor(env,'marketBackup:'+row.source,{reason:'backup_failed'},ts) }
}

export { marketApproved, marketCycle, marketConfig, marketRead, marketCards, marketFetch, iranTalentCards }
