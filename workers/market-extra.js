function marketLabel(value, limit = 150) {
  if (typeof value !== 'string' || value.length > limit) return ''
  const plain = value.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g,' ').trim()
  if (/[<>@]|(?:https?:|www\.|t\.me\/)|(?:[0-9۰-۹٠-٩][ ()\-\.]*){8}/i.test(plain)) return ''
  return plain
}
function marketDate(value) {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d(?:T[\d:.]+(?:Z|[+-]\d\d:\d\d))?$/.test(value)) return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null
}
function marketNames(items, select) {
  if (!Array.isArray(items)) return []
  return [...new Set(items.slice(0,40).map(x => marketLabel(select(x),65)).filter(Boolean))].slice(0,20)
}

function isChallengePage(html) {
  return /<title[^>]{0,200}>[^<]{0,200}(?:captcha|access denied|just a moment)|cf-chl-|\bchallenge-platform\b/i.test(html)
}
function stripNoise(html) {
  return String(html || '').replace(/<(script|style|template|noscript)\b[^>]{0,300}>[\s\S]*?<\/\1\s*>/gi,'')
}
function decodeEntities(value) {
  return String(value || '').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&apos;|&#39;/gi,"'").replace(/&(?:nbsp|zwnj);/gi,' ')
}
function nonJobPath(pathname) {
  return /^\/(?:login|register|signup|signin|contact|about|privacy|terms|faq|help|blog|news|articles?|search|jobs?|categories?|tags?|page|sitemap|rss|feed|employers?|companies|resume|cv|pricing|ads?|panel|dashboard|api)\/?$/i.test(pathname)
    || /\.(?:css|js|png|jpg|jpeg|svg|webp|gif|ico|pdf|xml|json)$/i.test(pathname)
}
const examOrNewsRx = /آزمون|نتایج|اخبار|سوال|دفترچه|اطلاعیه|تقویم|نتیجه/i
const closedPostingRx = /منقضی|تکمیل ظرفیت|اتمام مهلت|پایان مهلت|پایان یافته|بسته شده|غیر\s*فعال|لغو (?:استخدام|شده)|اتمام پروژه|no longer accepting|position closed|job expired|\bexpired\b|\bclosed\b/i

function safeCardUrl(raw, origin, pathRegex) {
  if (typeof raw !== 'string' || !raw || raw.length > 1800 || /[\s\\#@]|\.\.|%(?:2e|2f|5c|00|25|3f|23|40|0a|0d)/i.test(raw)) return ''
  try {
    const dest = new URL(decodeEntities(raw), origin)
    if (dest.protocol !== 'https:' || dest.origin !== origin || dest.username || dest.password ||
        dest.search || dest.hash || dest.href.length > 1800 || !pathRegex.test(dest.pathname)) return ''
    return dest.href
  } catch { return '' }
}

function extractJsonLdJobs(html, origin, pathRegex, max = 100, ts = null) {
  const rows = new Map()
  const now = ts && Number.isFinite(Date.parse(ts)) ? Date.parse(ts) : Date.now()
  let blocks = 0
  for (const match of String(html || '').matchAll(/<script\b[^>]{0,300}\btype=["']application\/ld\+json["'][^>]{0,300}>([\s\S]{1,250000}?)<\/script\s*>/gi)) {
    if (++blocks > 30 || rows.size >= max) break
    let parsed
    try { parsed = JSON.parse(match[1]) } catch { continue }
    const stack = [parsed]
    let visited = 0
    while (stack.length && visited < 200 && rows.size < max) {
      visited++
      const node = stack.pop()
      if (!node || typeof node !== 'object') continue
      if (Array.isArray(node)) {
        for (const item of node.slice(0, 60)) if (item && typeof item === 'object') stack.push(item)
        continue
      }
      const kind = node['@type']
      const isJob = kind === 'JobPosting' || (Array.isArray(kind) && kind.includes('JobPosting'))
      if (isJob) {
        const url = safeCardUrl(node.url, origin, pathRegex)
        if (!url || rows.has(url)) continue
        const expires = marketDate(node.validThrough)
        if (node.validThrough != null && !expires) continue
        if (expires && Date.parse(expires) <= now) continue
        const title = marketLabel(node.title, 170)
        if (!title || closedPostingRx.test(title)) continue
        const org = typeof node.hiringOrganization === 'string' ? node.hiringOrganization : node.hiringOrganization?.name
        const company = marketLabel(org, 110)
        const loc = Array.isArray(node.jobLocation) ? node.jobLocation[0] : node.jobLocation
        const city = marketLabel(loc?.address?.addressLocality || loc?.address?.addressRegion || '', 80)
        const posted = marketDate(node.datePosted)
        const mode = node.jobLocationType === 'TELECOMMUTE' ? 'remote' : undefined
        const empRaw = Array.isArray(node.employmentType) ? node.employmentType[0] : node.employmentType
        const employment = marketLabel(empRaw, 60)
        const rawSkills = Array.isArray(node.skills) ? node.skills : typeof node.skills === 'string' ? node.skills.split(',') : []
        const skills = marketNames(rawSkills, x => x)
        rows.set(url, {
          title, company, city, url, posted, ...(expires ? { expires } : {}),
          ...(mode ? { mode } : {}), ...(employment ? { employment } : {}),
          ...(skills.length ? { skills } : {})
        })
      } else {
        for (const child of [node['@graph'], node.itemListElement, node.item, node.mainEntity]) {
          if (child && typeof child === 'object') stack.push(child)
        }
      }
    }
  }
  return [...rows.values()]
}

function parseBoardCards(html, origin, pathRegex, { excludeExam = false, ts = null, classPattern } = {}) {
  const rows = new Map()
  for (const job of extractJsonLdJobs(html, origin, pathRegex, 60, ts)) {
    const pathname = new URL(job.url).pathname
    let decoded = pathname
    try { decoded = decodeURIComponent(pathname) } catch {}
    if (nonJobPath(pathname) || excludeExam && (examOrNewsRx.test(job.title) || examOrNewsRx.test(decoded))) continue
    if (job.company) rows.set(job.url, job)
  }
  const visible = ' ' + stripNoise(html)
  const cls = classPattern || 'job-position-card|js-filter-item|js-job-card|search-post-item|estekhdam-item|job-card|job-item|position-card|opportunity-card|listing-card|card-job|ads-item|post-item'
  const splitter = new RegExp('(?=<(?:article|div|li)\\b[^>]{0,350}\\sclass=["\'][^"\']*(?:' + cls + ')(?=["\'\\s]))', 'i')
  const field = (body, rx, limit = 150) => marketLabel(decodeEntities((rx.exec(body)?.[1] || '').replace(/<[^>]{0,400}>/g, ' ')), limit)
  for (const section of visible.split(splitter).slice(1, 61)) {
    const block = section.split(/<\/(?:article|section|li)\s*>/i, 1)[0].slice(0, 18000)
    if (closedPostingRx.test(block) || excludeExam && examOrNewsRx.test(block)) continue
    let url = ''
    const dataHref = /\sdata-href=["']([^"']{1,1200})["']/i.exec(block)?.[1]
    if (dataHref) url = safeCardUrl(dataHref, origin, pathRegex)
    if (!url) {
      for (const m of block.matchAll(/<a\b[^>]{0,600}\shref=["']([^"']{1,1200})["'][^>]{0,400}>/gi)) {
        const candidate = safeCardUrl(m[1], origin, pathRegex)
        if (candidate) { url = candidate; break }
      }
    }
    if (!url || rows.has(url)) continue
    const pathname = new URL(url).pathname
    let decoded = pathname
    try { decoded = decodeURIComponent(pathname) } catch {}
    if (nonJobPath(pathname) || excludeExam && examOrNewsRx.test(decoded)) continue
    const hMatch = /<(h[2-4])\b[^>]{0,250}>([\s\S]{1,450}?)<\/\1>/i.exec(block)
    const finalTitle = field(block, /<h[2-4]\b[^>]{0,250}>\s*<a\b[^>]{0,350}\stitle=["']([^"']{1,300})["']/i, 170)
      || field(block, /<strong\b[^>]{0,200}\bclass=["'][^"']*\btitle\b[^"']*["'][^>]{0,200}>([\s\S]{1,400}?)<\/strong>/i, 170)
      || (hMatch ? marketLabel(decodeEntities(hMatch[2].replace(/<[^>]{0,400}>/g, ' ')), 170) : '')
      || field(block, /<a\b[^>]{0,600}\shref=["'][^"']+["'][^>]{0,300}>([\s\S]{1,300}?)<\/a>/i, 170)
    if (!finalTitle || closedPostingRx.test(finalTitle) || excludeExam && examOrNewsRx.test(finalTitle)) continue
    const details = [...block.matchAll(/<span\b[^>]{0,200}\bclass=["']detail["'][^>]{0,200}>([\s\S]{1,400}?)<\/span>/gi)]
      .map(m => marketLabel(decodeEntities(m[1].replace(/<[^>]{0,300}>/g, ' ')), 110))
    const company = details[0]
      || field(block, /<(?:span|div|a|p)\b[^>]{0,250}\bclass=["'][^"']*\b(?:company-name|js-company-name|company|employer|org-name)\b[^"']*["'][^>]{0,200}>([\s\S]{1,340}?)<\/(?:span|div|a|p)>/i, 110)
    let city = details[1]
      || field(block, /<(?:span|div|p)\b[^>]{0,250}\bclass=["'][^"']*\b(?:pull-right|md-text-size|location|city|place)\b[^"']*["'][^>]{0,200}>([\s\S]{1,250}?)<\/(?:span|div|p)>/i, 80)
    if (/حقوق|تمام وقت|پاره وقت|توافقی/.test(city)) city = ''
    if (!company) continue
    rows.set(url, { title: finalTitle, company, city, url, posted: null })
  }
  return [...rows.values()]
}

function parseRssProjects(xml, origin, pathRegex) {
  if (!/<rss\b/i.test(xml)) return []
  const rows = new Map()
  for (const match of String(xml).matchAll(/<item\b[^>]{0,200}>([\s\S]{1,12000}?)<\/item>/gi)) {
    if (rows.size >= 50) break
    const block = match[1].replace(/<(description|content:encoded)\b[^>]{0,200}>[\s\S]*?<\/\1>/gi, '')
    const get = tag => {
      const hit = new RegExp('<' + tag + '\\b[^>]{0,120}>([\\s\\S]{1,1400}?)</' + tag + '>', 'i').exec(block)
      return hit?.[1].trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/i, '$1').trim() || ''
    }
    const url = safeCardUrl(get('link'), origin, pathRegex)
    const title = marketLabel(decodeEntities(get('title')), 170)
    if (!url || !title || closedPostingRx.test(title) || rows.has(url)) continue
    const rawDate = get('pubDate') || get('dc:date') || get('published')
    const parsed = rawDate ? Date.parse(rawDate) : NaN
    const posted = Number.isFinite(parsed) ? new Date(parsed).toISOString() : null
    if (rawDate && !posted) continue
    rows.set(url, { title, company: '', city: '', url, posted })
  }
  return [...rows.values()]
}

function parseFreelanceCards(html, origin, pathRegex, { ts = null, classPattern } = {}) {
  const rows = new Map()
  for (const job of extractJsonLdJobs(html, origin, pathRegex, 60, ts)) {
    rows.set(job.url, { title: job.title, company: '', city: '', url: job.url, posted: job.posted || null })
  }
  const visible = ' ' + stripNoise(html)
  const cls = classPattern || 'rgbf-project-card|project-card|pl-card|item-card'
  const splitter = new RegExp('(?=<(?:article|div|li|a)\\b[^>]{0,350}\\sclass=["\'][^"\']*(?:' + cls + ')(?=["\'\\s]))', 'i')
  for (const section of visible.split(splitter).slice(1, 61)) {
    const block = section.split(/<\/(?:article|section|li)\s*>/i, 1)[0].slice(0, 18000)
      .replace(/<p\b[^>]{0,250}\b(?:project-card__description|rgbf-project-card-excerpt|ad-description)\b[^>]{0,200}>[\s\S]*?<\/p>/gi, '')
    if (closedPostingRx.test(block)) continue
    let url = ''
    for (const m of block.matchAll(/<a\b[^>]{0,600}\shref=["']([^"']{1,1200})["'][^>]{0,400}>/gi)) {
      const candidate = safeCardUrl(m[1], origin, pathRegex)
      if (candidate && !nonJobPath(new URL(candidate).pathname)) { url = candidate; break }
    }
    if (!url || rows.has(url)) continue
    const hMatch = /<(h[2-4])\b[^>]{0,250}>([\s\S]{1,600}?)<\/\1>/i.exec(block)
    const rawTitle = hMatch ? hMatch[2] : /<a\b[^>]{0,600}\shref=["'][^"']+["'][^>]{0,300}>([\s\S]{1,400}?)<\/a>/i.exec(block)?.[1] || ''
    const title = marketLabel(decodeEntities(rawTitle.replace(/<[^>]{0,300}>/g, ' ')), 170)
    if (!title || closedPostingRx.test(title)) continue
    rows.set(url, { title, company: '', city: '', url, posted: null })
  }
  return [...rows.values()]
}

// Read only the public, unfiltered search landing page. Require a real project
// destination and title. Never invent links from a heading or follow the API.
function marketProjectCards(doc) {
  const rows = new Map()
  const headings = new Map()
  const key = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
  const titleOf = s => marketLabel(decodeEntities(s.replace(/<[^>]{0,400}>/g,' ')))
  function add(rawTitle, rawSlug) {
    if (typeof rawSlug !== 'string' || rawSlug.length > 1500) return
    let slug
    try { slug = decodeURIComponent(rawSlug) } catch { return }
    const match = /^[\p{L}\p{N}\p{M}._\u200c-]{1,230}-([a-z0-9]{6,40})$/iu.exec(slug)
    if (!match || !marketLabel(slug,275)) return
    const title = titleOf(rawTitle) || headings.get(key(slug.slice(0,-match[1].length-1)))
    if (!title) return
    rows.set(match[1], {title, company:'', city:'',
      url:'https://www.karlancer.com/projects/' + encodeURIComponent(slug)})
  }
  const visible = stripNoise(doc)
  // Overlay links may have a sibling heading. Only accept a unique heading
  // whose literal text matches the entire slug after punctuation folding.
  for (const match of visible.matchAll(/<(h[34])\b[^>]{0,400}>([\s\S]{1,1000}?)<\/\1\s*>/gi)) {
    const title = titleOf(match[2])
    if (!title || title.length < 4) continue
    const id = key(title)
    if (id) headings.set(id, headings.has(id) ? '' : title)
    if (headings.size >= 100) break
  }
  const anchors = /<a\b[^>]{0,1200}?\shref=["'](?:https:\/\/www\.karlancer\.com)?\/projects\/([^"'/?#]{1,1500})["'][^>]{0,1000}>([\s\S]{0,12000}?)<\/a\s*>/gi
  for (const match of visible.matchAll(anchors)) {
    const heading = /<(h[34])\b[^>]{0,400}>([\s\S]{1,1000}?)<\/\1\s*>/i.exec(match[2])?.[2]
    const raw = heading || (!match[2].includes('<') && match[2].trim()) || ''
    add(raw,match[1])
  }
  return [...rows.values()]
}

// Public metadata only. The caller checks source status, robots and response size.
// Never follow an upstream destination URL, fetch profiles or mirror free-form text.
async function marketExtra(source, { request, page = 1, ts, progress = {} }) {
  if (!Number.isSafeInteger(page) || page < 1) throw Error('market_page')
  const suffix = page > 1 ? '&page=' + page : ''
  const qs = page > 1 ? '?page=' + page : ''
  const rows = new Map()
  if (source === 'quera') {
    const html = await request('https://quera.org/magnet/jobs?order=new' + suffix, {text:true})
    const meta = /<script\b[^>]{0,300}\bid=["']__NEXT_DATA__["'][^>]{0,300}>([\s\S]*?)<\/script\s*>/i.exec(html)
    if (!meta) throw Error('market_structure')
    const result = JSON.parse(meta[1])?.props?.pageProps?.jobs
    const jobs = result?.edges
    if (!Array.isArray(jobs)) throw Error('market_structure')
    progress.total = result.totalCount
    progress.size = jobs.length
    for (const edge of jobs) {
      const job = edge?.node
      const id = job?.pk
      if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{2,64}$/.test(id) || job.open === false) continue
      const title = marketLabel(job.title), company = marketLabel(job.company?.name)
      if (!title || !company) continue
      rows.set(id, {
        title, company, city: marketLabel(job.city?.name,80),
        url: 'https://quera.org/magnet/jobs/' + id,
        posted: marketDate(job.publish_time),
        ...(job.offers_remote === true ? {mode:'remote'} : {}),
        skills: marketNames(job.jobtechnology_set, x => x?.technology?.name)
      })
    }
    return [...rows.values()]
  }
  if (source === 'karlancer') {
    const html = await request('https://www.karlancer.com/search' + qs, {text:true})
    if (isChallengePage(html)) throw Error('publisher_challenge')
    return marketProjectCards(html)
  }
  if (source === 'karboom') {
    const html = await request('https://karboom.io/jobs' + qs, {text:true})
    if (isChallengePage(html)) throw Error('publisher_challenge')
    const cards = parseBoardCards(html, 'https://karboom.io', /^\/jobs\/[a-z0-9]{4,16}(?:\/[^/?#]+)?\/?$/i,
      { excludeExam: true, ts, classPattern: 'job-position-card|js-filter-item|js-job-card' })
    progress.size = cards.length
    return cards
  }
  if (source === 'e-estekhdam') {
    const html = await request('https://www.e-estekhdam.com/' + qs, {text:true})
    if (isChallengePage(html)) throw Error('publisher_challenge')
    const cards = parseBoardCards(html, 'https://www.e-estekhdam.com', /^\/[^/?#]+\/?$/,
      { excludeExam: true, ts, classPattern: 'search-post-item|job-card|job-item' })
    progress.size = cards.length
    return cards
  }
  if (source === 'iranestekhdam') {
    const html = await request('https://iranestekhdam.ir/' + qs, {text:true})
    if (isChallengePage(html)) throw Error('publisher_challenge')
    const cards = parseBoardCards(html, 'https://iranestekhdam.ir', /^\/[^/?#]+\/?$/,
      { excludeExam: true, ts, classPattern: 'search-post-item|estekhdam-item|job-item|job-card|ads-item|post-item' })
    progress.size = cards.length
    return cards
  }
  if (source === 'karbord') {
    const html = await request('https://karbord.io/jobs' + qs, {text:true})
    if (isChallengePage(html)) throw Error('publisher_challenge')
    const pathRx = /^\/jobs\/[0-9]+\/?$/
    for (const job of extractJsonLdJobs(html, 'https://karbord.io', pathRx, 60, ts)) {
      if (job.company) rows.set(job.url, job)
    }
    const meta = /<script\b[^>]{0,300}\bid=["']__NEXT_DATA__["'][^>]{0,300}>([\s\S]{1,1500000}?)<\/script\s*>/i.exec(html)
    if (meta) {
      let queries = []
      try {
        const pp = JSON.parse(meta[1])?.props?.pageProps
        queries = Array.isArray(pp?.dehydratedState?.queries) ? pp.dehydratedState.queries : []
      } catch {}
      const pick = v => marketLabel(typeof v === 'string' ? v : v?.name ?? v?.name_fa ?? v?.title ?? v?.display_name, 110)
      for (const q of queries.slice(0, 20)) {
        const items = q?.state?.data?.data || q?.state?.data?.items || q?.state?.data?.jobs
        if (!Array.isArray(items)) continue
        for (const item of items.slice(0, 60)) {
          const id = String(item?.id ?? '')
          if (!/^[1-9]\d{0,14}$/.test(id) || item.active === false || item.is_active === false || item.expired || item.is_expired) continue
          const url = 'https://karbord.io/jobs/' + id
          if (rows.has(url)) continue
          const title = marketLabel(item.title, 170), company = pick(item.company)
          if (!title || !company) continue
          const mode = ({ remote:'remote', hybrid:'hybrid', on_site:'onsite', onsite:'onsite' })[item.work_type || item.workplace]
          rows.set(url, {
            title, company, city: marketLabel(typeof item.city === 'string' ? item.city : item.city?.name || item.location, 80),
            url, posted: marketDate(item.published_at || item.datePosted),
            ...(mode ? { mode } : {}),
            skills: marketNames(item.skills || item.technologies, x => typeof x === 'string' ? x : x?.name || x?.title)
          })
        }
      }
    }
    const list = [...rows.values()]
    progress.size = list.length
    return list
  }
  if (source === 'parscoders') {
    const pathRx = /^\/project\/[0-9]+(?:\/[^/?#]+)?\/?$/
    if (page === 1) {
      try {
        const xml = await request('https://parscoders.com/rss/projects', {text:true, rss:true})
        if (/<rss\b/i.test(xml)) {
          const rssCards = parseRssProjects(xml, 'https://parscoders.com', pathRx)
          if (rssCards.length) { progress.size = rssCards.length; return rssCards }
        }
      } catch (e) {
        if (!/^http_404$/.test(String(e?.message || ''))) throw e
      }
    }
    const html = await request('https://parscoders.com/project' + qs, {text:true})
    if (isChallengePage(html)) throw Error('publisher_challenge')
    const cards = parseFreelanceCards(html, 'https://parscoders.com', pathRx, { ts, classPattern: 'project-card' })
    progress.size = cards.length
    return cards
  }
  if (source === 'anjammidam') {
    const html = await request('https://anjammidam.com/projects' + qs, {text:true})
    if (isChallengePage(html)) throw Error('publisher_challenge')
    const cards = parseFreelanceCards(html, 'https://anjammidam.com', /^\/projects?\/[^/?#]+\/?$/, { ts, classPattern: 'pl-card|project-card|item-card' })
    progress.size = cards.length
    return cards
  }
  if (source === 'freelancito') {
    const html = await request('https://freelancito.com/projects' + qs, {text:true})
    if (isChallengePage(html)) throw Error('publisher_challenge')
    const cards = parseFreelanceCards(html, 'https://freelancito.com', /^\/projects?\/[^/?#]+\/?$/, { ts, classPattern: 'rgbf-project-card|project-card' })
    progress.size = cards.length
    return cards
  }
  const boards = {
    jobiva: ['https://jobiva.ir', 'https://jobiva.ir/jobs', /^\/jobs\/[^/?#]+\/?$/],
    kardix: ['https://kardix.com', 'https://kardix.com/jobs', /^\/jobs\/[^/?#]+\/?$/],
    estekhdamsho: ['https://estekhdamsho.com', 'https://estekhdamsho.com/jobs', /^\/(?:jobs|job)\/[^/?#]+\/?$/],
    hamikar: ['https://hamikar.ir', 'https://hamikar.ir/jobs', /^\/jobs\/[^/?#]+\/?$/]
  }
  if (Object.hasOwn(boards, source)) {
    const [origin, base, pathRx] = boards[source]
    const html = await request(base + qs, {text:true})
    if (isChallengePage(html)) throw Error('publisher_challenge')
    const cards = parseBoardCards(html, origin, pathRx, { excludeExam: true, ts })
    progress.size = cards.length
    return cards
  }
  throw Error('market_source')
}

// An optional public, keyless, read-only MCP route with pre-verified schemas.
// One request only. No untrusted arguments, private input, account credentials
// or profile data. The scheduler separately enforces eligibility and budget.
async function marketGuest(source, { request, page = 1, progress = {} }) {
  if (!Number.isSafeInteger(page) || page < 1 || source==='jobinja' && page>500) throw Error('market_page')
  const operation = new Map([
    ['jobinja', ['iran-jobs', 'job_jobinja_search_jobs', {sort:'newest',...(page>1?{page}:{})}]],
    ['irantalent', ['irantalent', 'it_search_jobs', {}]]
  ]).get(source)
  if (!operation) throw Error('market_source')
  const [server,tool,args] = operation
  const raw = await request({
    jsonrpc:'2.0', id:1, method:'tools/call',
    params:{name:'call_tool',arguments:{server,tool,arguments:args}}
  })
  // Classify failures locally. Never retain upstream messages, arguments or payloads.
  function failure(value, fallback) {
    const message = (typeof value==='string' ? value : JSON.stringify(value) || '').slice(0,2000)
    if (/\b429\b|rate[ _-]?limit|too many requests|quota|limit exceeded|سقف درخواست|سهمیه/i.test(message)) return 'rate'
    if (/\b40[13]\b|unauthori[sz]ed|permission denied|access denied|forbidden|captcha|دسترسی غیرمجاز/i.test(message)) return 'denied'
    if (/invalid params|invalid arguments|validation error|unknown tool|tool not found/i.test(message)) return 'schema'
    return fallback
  }
  if (typeof raw !== 'string' || !raw.trim()) throw Error('market_structure_empty')
  if (raw.length > 300000) throw Error('market_structure_oversize')
  let result, reason = 'envelope'
  try {
    const body = raw.trim()
    const messages = body.startsWith('{') ? [body] : body.split(/\r?\n\r?\n/).slice(0,20)
      .map(event => event.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n'))
    for (const msg of messages) {
      if (!msg || msg === '[DONE]') continue
      const packet = JSON.parse(msg)
      if (packet?.jsonrpc !== '2.0' || packet.id !== 1) continue
      if (packet.error || packet.result?.isError) { reason=failure(packet.error || packet.result,'rpc'); break }
      let value = packet.result
      reason='payload'
      for (let i=0; i<7; i++) {
        if (typeof value === 'string') {
          try { value=JSON.parse(value) } catch { reason=failure(value,'text'); break }
        } else if (value?.error || value?.isError) { reason=failure(value,'rpc'); break }
        else if (Array.isArray(value?.jobs)) { result = value; break }
        else {
          const structured = value?.structuredContent
          value = structured && Object.keys(structured).length ? structured : value?.content?.[0]?.text ?? value?.result
          if (value==null) break
        }
      }
      break
    }
  } catch { reason='json' }
  if (!result) throw Error('market_structure_'+failure(raw,reason))
  const rows = new Map(), talent = source === 'irantalent'
  Object.assign(progress, {actual:result.page, last:result.pages, total:result.found, size:result.jobs.length})
  for (const item of result.jobs) {
    const title = marketLabel(item?.title)
    const company = marketLabel(talent ? item?.company?.name_fa || item?.company?.name : item?.company)
    if (!title || !company || typeof item.url !== 'string' || item.url.length > 1200) continue
    const pattern = talent ? /^https:\/\/www\.irantalent\.com\/job\/[a-zA-Z0-9_%.-]+\/[0-9]+$/ :
      /^https:\/\/jobinja\.ir\/companies\/[a-z0-9_.-]+\/jobs\/[a-z0-9]{3,15}$/i
    if (!pattern.test(item.url) || /(?:\.{2}|%2[ef5]|%5c)/i.test(item.url)) continue
    const mode = new Map([['remote','remote'],['hybrid','hybrid'],['on_site','onsite']]).get(item.work_type)
    rows.set(item.url, {title, company, url:item.url,
      city:marketLabel(item.city_fa || item.city,80),
      posted:marketDate(item.posted), ...(mode ? {mode} : {})})
  }
  return [...rows.values()]
}

export { marketExtra, marketGuest, extractJsonLdJobs }
