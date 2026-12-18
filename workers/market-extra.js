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

// Read only the public, unfiltered search landing page. Require a real project
// destination and title. Never invent links from a heading or follow the API.
function marketProjectCards(doc) {
  const rows = new Map()
  const headings = new Map()
  const key = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
  const titleOf = s => marketLabel(s.replace(/<[^>]+>/g,' ').replace(/&amp;/gi,'&').replace(/&(?:nbsp|zwnj);/gi,' '))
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
  const visible = doc.replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
  // Overlay links may have a sibling heading. Only accept a unique heading
  // whose literal text matches the entire slug after punctuation folding.
  for (const match of visible.matchAll(/<h4\b[^>]*>([\s\S]{1,1000}?)<\/h4\s*>/gi)) {
    const title = titleOf(match[1])
    if (!title || title.length < 4) continue
    const id = key(title)
    if (id) headings.set(id, headings.has(id) ? '' : title)
    if (headings.size >= 100) break
  }
  const anchors = /<a\b[^>]{0,2500}?\shref=["'](?:https:\/\/www\.karlancer\.com)?\/projects\/([^"'/?#]{1,1500})["'][^>]{0,1500}>([\s\S]{0,25000}?)<\/a\s*>/gi
  for (const match of visible.matchAll(anchors)) {
    const heading = /<h4\b[^>]*>([\s\S]{1,1000}?)<\/h4\s*>/i.exec(match[2])?.[1]
    const raw = heading || (!match[2].includes('<') && match[2].trim()) || ''
    add(raw,match[1])

  }
  return [...rows.values()]
}

// Public metadata only. The caller checks source status, robots and response size.
// Never follow an upstream destination URL, fetch profiles or mirror free-form text.
async function marketExtra(source, { request, page = 1, progress = {} }) {
  if (!Number.isSafeInteger(page) || page < 1) throw Error('market_page')
  const suffix = page > 1 ? '&page=' + page : ''
  const rows = new Map()
  if (source === 'quera') {
    const html = await request('https://quera.org/magnet/jobs?order=new' + suffix, {text:true})
    const meta = /<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script\s*>/i.exec(html)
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
  } else if (source === 'karlancer') {
    const url = 'https://www.karlancer.com/search' + (page > 1 ? '?page=' + page : '')
    const html = await request(url, {text:true})
    if (/<title[^>]*>[^<]*(?:captcha|access denied|just a moment)|cf-chl-/i.test(html)) throw Error('publisher_challenge')
    return marketProjectCards(html)
  } else throw Error('market_source')
  return [...rows.values()]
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

export { marketExtra, marketGuest }
