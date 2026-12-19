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
function decodeEntitiesBounded(value) {
  return String(value || '').replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z][a-z0-9]{1,7});/gi, (full, body) => {
    const low = body.toLowerCase()
    if (low === 'amp') return '&'
    if (low === 'lt') return '<'
    if (low === 'gt') return '>'
    if (low === 'quot') return '"'
    if (low === 'apos') return "'"
    if (low === 'nbsp' || low === 'zwnj') return ' '
    if (low === 'ndash') return '–'
    if (low === 'mdash') return '—'
    if (low === 'laquo') return '«'
    if (low === 'raquo') return '»'
    if (low === 'rlm' || low === 'lrm') return ''
    if (low[0] === '#') {
      const code = low[1] === 'x' ? parseInt(low.slice(2), 16) : parseInt(low.slice(1), 10)
      if (code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)) return String.fromCodePoint(code)
      return ''
    }
    return full
  })
}
function decodeEntities(value) {
  return decodeEntitiesBounded(value)
}
const rawSkipTags = new Set(['script', 'style', 'title', 'textarea', 'noscript', 'xmp', 'svg', 'template'])
const chromeSkipTags = new Set(['nav', 'aside', 'form', 'select', 'button', 'dialog'])
const blockBreakTags = new Set(['p', 'div', 'li', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr', 'td', 'th', 'br', 'hr', 'section', 'article', 'header', 'footer', 'blockquote', 'pre'])
// Linear-time HTML stripper (indexOf forward scan, avoids catastrophic regex backtracking on unclosed '<').
function stripHtmlLinear(html, { preserveLines = false, skipChrome = false } = {}) {
  const src = String(html || '')
  const len = src.length
  let lowerSrc = null
  const out = []
  let i = 0
  while (i < len) {
    const lt = src.indexOf('<', i)
    if (lt < 0) { out.push(src.slice(i)); break }
    if (lt > i) out.push(src.slice(i, lt))
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4)
      if (end < 0) break
      i = end + 3
      continue
    }
    const gt = src.indexOf('>', lt + 1)
    if (gt < 0) break
    let pos = lt + 1
    const closing = src[pos] === '/'
    if (closing) pos++
    while (pos < gt && src.charCodeAt(pos) <= 32) pos++
    let nameEnd = pos
    while (nameEnd < gt) {
      const ch = src.charCodeAt(nameEnd)
      if ((ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || (ch >= 48 && ch <= 57)) nameEnd++
      else break
    }
    const tag = src.slice(pos, nameEnd).toLowerCase()
    if (!closing && (rawSkipTags.has(tag) || (skipChrome && chromeSkipTags.has(tag)))) {
      if (lowerSrc === null) lowerSrc = src.toLowerCase()
      const closeToken = '</' + tag
      let search = gt + 1
      let closePos = -1
      while (search < len) {
        const hit = lowerSrc.indexOf(closeToken, search)
        if (hit < 0) break
        const nextCh = lowerSrc.charCodeAt(hit + closeToken.length)
        if (nextCh === 62 || nextCh <= 32 || nextCh === 47) { closePos = hit; break }
        search = hit + closeToken.length
      }
      if (closePos < 0) break
      const closeEnd = src.indexOf('>', closePos)
      i = closeEnd < 0 ? len : closeEnd + 1
      if (preserveLines) out.push('\n')
      continue
    }
    if (blockBreakTags.has(tag)) out.push(preserveLines ? '\n' : ' ')
    i = gt + 1
  }
  const text = decodeEntitiesBounded(out.join(''))
  if (preserveLines) {
    return text.replace(/\r/g, '').replace(/[ \t\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  }
  return text.replace(/\s+/g, ' ').trim()
}
function stripNoise(html) {
  const src = String(html || '')
  const lower = src.toLowerCase()
  const len = src.length
  const out = []
  let i = 0
  while (i < len) {
    const lt = src.indexOf('<', i)
    if (lt < 0) { out.push(src.slice(i)); break }
    if (lt > i) out.push(src.slice(i, lt))
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4)
      if (end < 0) break
      i = end + 3
      continue
    }
    const gt = src.indexOf('>', lt + 1)
    if (gt < 0) break
    let pos = lt + 1
    const isClose = src[pos] === '/'
    if (isClose) pos++
    let nameEnd = pos
    while (nameEnd < gt) {
      const ch = lower.charCodeAt(nameEnd)
      if ((ch >= 97 && ch <= 122) || (ch >= 48 && ch <= 57)) nameEnd++
      else break
    }
    const tag = lower.slice(pos, nameEnd)
    if (!isClose && (tag === 'script' || tag === 'style' || tag === 'template' || tag === 'noscript')) {
      const needle = '</' + tag
      let s = gt + 1, endPos = -1
      while (s < len) {
        const hit = lower.indexOf(needle, s)
        if (hit < 0) break
        const nc = lower.charCodeAt(hit + needle.length)
        if (nc === 62 || nc <= 32 || nc === 47) { endPos = hit; break }
        s = hit + needle.length
      }
      if (endPos < 0) break
      const closeGt = src.indexOf('>', endPos)
      i = closeGt < 0 ? len : closeGt + 1
      continue
    }
    out.push(src.slice(lt, gt + 1))
    i = gt + 1
  }
  return out.join('')
}
function sanitizeBaseSalary(sal) {
  if (!sal || typeof sal !== 'object') return null
  const currency = typeof sal.currency === 'string' ? sal.currency.toUpperCase() : ''
  if (!/^(?:IRR|IRT|USD|EUR)$/.test(currency)) return null
  const v = sal.value && typeof sal.value === 'object' ? sal.value : sal
  const min = Number(v.minValue ?? v.min ?? v.value)
  const max = Number(v.maxValue ?? v.max ?? v.value ?? (v.minValue ?? v.min ?? v.value))
  if (!Number.isFinite(min) || !Number.isFinite(max) || (min === 0 && max === 0) || min <= 0 || max < min) return null
  const unitText = typeof v.unitText === 'string' && /^(?:HOUR|DAY|WEEK|MONTH|YEAR)$/i.test(v.unitText) ? v.unitText.toUpperCase() : undefined
  return { currency, value: { minValue: min, maxValue: max, ...(unitText ? { unitText } : {}) } }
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
    const dest = new URL(decodeEntitiesBounded(raw), origin)
    if (dest.protocol !== 'https:' || dest.origin !== origin || dest.username || dest.password ||
        dest.search || dest.hash || dest.href.length > 1800 || !pathRegex.test(dest.pathname)) return ''
    return dest.href
  } catch { return '' }
}

function parseJsonLdSafe(raw) {
  try { return JSON.parse(raw) } catch {}
  try { return JSON.parse(raw.replace(/,\s*([}\]])/g, '$1')) } catch { return null }
}
function extractJsonLdJobs(html, origin, pathRegex, max = 100, ts = null) {
  const rows = new Map()
  const now = ts && Number.isFinite(Date.parse(ts)) ? Date.parse(ts) : Date.now()
  let blocks = 0
  for (const match of String(html || '').matchAll(/<script\b[^>]{0,300}\btype=["']application\/ld\+json["'][^>]{0,300}>([\s\S]{1,250000}?)<\/script\s*>/gi)) {
    if (++blocks > 30 || rows.size >= max) break
    const parsed = parseJsonLdSafe(match[1])
    if (!parsed) continue
    const stack = [parsed]
    let visited = 0
    while (stack.length && visited < 250 && rows.size < max) {
      visited++
      const node = stack.pop()
      if (!node || typeof node !== 'object') continue
      if (Array.isArray(node)) {
        for (const item of node.slice(0, 80)) if (item && typeof item === 'object') stack.push(item)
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
        const title = marketLabel(stripHtmlLinear(node.title), 170)
        if (!title || closedPostingRx.test(title)) continue
        const org = typeof node.hiringOrganization === 'string' ? node.hiringOrganization : node.hiringOrganization?.name
        const company = marketLabel(stripHtmlLinear(org), 110)
        const loc = Array.isArray(node.jobLocation) ? node.jobLocation[0] : node.jobLocation
        const city = marketLabel(stripHtmlLinear(loc?.address?.addressLocality || loc?.address?.addressRegion || ''), 80)
        const posted = marketDate(node.datePosted)
        const mode = node.jobLocationType === 'TELECOMMUTE' ? 'remote' : undefined
        const empRaw = Array.isArray(node.employmentType) ? node.employmentType[0] : node.employmentType
        const employment = marketLabel(stripHtmlLinear(empRaw), 60)
        const rawSkills = Array.isArray(node.skills) ? node.skills : typeof node.skills === 'string' ? node.skills.split(',') : []
        const skills = marketNames(rawSkills, x => stripHtmlLinear(x))
        const pay = sanitizeBaseSalary(node.baseSalary)
        rows.set(url, {
          title, company, city, url, posted, ...(expires ? { expires } : {}),
          ...(mode ? { mode } : {}), ...(employment ? { employment } : {}),
          ...(skills.length ? { skills } : {}),
          ...(pay ? { pay } : {})
        })
      } else {
        for (const child of [node['@graph'], node.itemListElement, node.item, node.mainEntity, node.hasPart]) {
          if (child && typeof child === 'object') stack.push(child)
        }
      }
    }
  }
  return [...rows.values()]
}
function parseSitemapLocs(xml, origin, pathRegex, max = 1000) {
  const src = String(xml || '')
  const out = new Set()
  let pos = 0
  while (pos < src.length && out.size < max) {
    const start = src.indexOf('<loc>', pos)
    const startAttr = src.indexOf('<loc ', pos)
    let hit = -1
    if (start >= 0 && startAttr >= 0) hit = Math.min(start, startAttr)
    else hit = start >= 0 ? start : startAttr
    if (hit < 0) break
    const gt = src.indexOf('>', hit)
    if (gt < 0) break
    const end = src.indexOf('</loc>', gt + 1)
    if (end < 0) break
    let inner = src.slice(gt + 1, end).trim()
    if (inner.startsWith('<![CDATA[') && inner.endsWith(']]>')) inner = inner.slice(9, -3).trim()
    const cleanUrl = safeCardUrl(inner, origin, pathRegex)
    if (cleanUrl) out.add(cleanUrl)
    pos = end + 6
  }
  return [...out]
}
function parseJobivaDetail(html, url) {
  const src = String(html || '')
  if (isChallengePage(src)) return null
  const titleMatch = /<title\b[^>]{0,200}>([\s\S]{1,500}?)<\/title\s*>/i.exec(src)
  const rawTitleTag = titleMatch ? stripHtmlLinear(titleMatch[1]) : ''
  const strippedTag = rawTitleTag.replace(/\s*[|｜]\s*جابیوا.*$/i, '').replace(/\s*[|｜]\s*jobiva.*$/i, '').trim()
  let title = '', company = ''
  const splitMatch = /^(.{2,170}?)\s*(?:—|–|-)\s*(?:استخدام در|فرصت شغلی در|در)\s+(.{2,110})$/.exec(strippedTag)
  if (splitMatch) {
    title = marketLabel(splitMatch[1], 170)
    company = marketLabel(splitMatch[2], 110)
  }
  if (!title || !company) {
    for (const m of src.matchAll(/<script\b[^>]{0,300}\btype=["']application\/ld\+json["'][^>]{0,300}>([\s\S]{1,120000}?)<\/script\s*>/gi)) {
      const parsed = parseJsonLdSafe(m[1])
      if (!parsed) continue
      const nodes = Array.isArray(parsed) ? parsed : Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed]
      for (const n of nodes) {
        if (n?.['@type'] !== 'BreadcrumbList' || !Array.isArray(n.itemListElement)) continue
        const names = n.itemListElement.map(el => marketLabel(stripHtmlLinear(el?.name || el?.item?.name || ''), 170)).filter(Boolean)
        const last = names.at(-1)
        const parsedBc = last && /^(.{2,170}?)\s*(?:—|–|-)\s*(?:استخدام در|در)\s+(.{2,110})$/.exec(last)
        if (parsedBc) {
          title = title || marketLabel(parsedBc[1], 170)
          company = company || marketLabel(parsedBc[2], 110)
        } else if (!title && last && last !== 'خانه' && last !== 'فرصت‌های شغلی') {
          title = last
        }
      }
    }
  }
  if (!title || !company || closedPostingRx.test(title) || examOrNewsRx.test(title)) return null
  const descMatch = /<meta\b[^>]{0,250}\bname=["']description["'][^>]{0,250}\bcontent=["']([^"']{1,600})["'][^>]*>/i.exec(src)
    || /<meta\b[^>]{0,250}\bcontent=["']([^"']{1,600})["'][^>]{0,250}\bname=["']description["'][^>]*>/i.exec(src)
  const desc = descMatch ? stripHtmlLinear(descMatch[1]) : ''
  const cityHit = /(?:در\s+(?:شهر\s+)?|موقعیت\s*[:：]?\s*|شهر\s*[:：]?\s*)(تهران|مشهد|اصفهان|شیراز|تبریز|کرج|اهواز|قم|رشت|یزد|کرمان|ارومیه|قزوین|بندرعباس|همدان|ساری|گرگان|اراک|دورکاری)/.exec(desc)?.[1] || ''
  const mode = /دورکاری|\bremote\b/i.test(desc) ? 'remote' : /هیبرید|\bhybrid\b/i.test(desc) ? 'hybrid' : undefined
  return {
    title, company, city: marketLabel(cityHit, 80), url, posted: null,
    ...(mode ? { mode } : {})
  }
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
  const field = (body, rx, limit = 150) => marketLabel(stripHtmlLinear(rx.exec(body)?.[1] || ''), limit)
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
      || (hMatch ? marketLabel(stripHtmlLinear(hMatch[2]), 170) : '')
      || field(block, /<a\b[^>]{0,600}\shref=["'][^"']+["'][^>]{0,300}>([\s\S]{1,300}?)<\/a>/i, 170)
    if (!finalTitle || closedPostingRx.test(finalTitle) || excludeExam && examOrNewsRx.test(finalTitle)) continue
    const details = [...block.matchAll(/<span\b[^>]{0,200}\bclass=["']detail["'][^>]{0,200}>([\s\S]{1,400}?)<\/span>/gi)]
      .map(m => marketLabel(stripHtmlLinear(m[1]), 110))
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
    const title = marketLabel(decodeEntitiesBounded(get('title')), 170)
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
  const cls = classPattern || 'rgbf-project-card|project-card|pl-card|item-card|card-project'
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
    const title = marketLabel(stripHtmlLinear(rawTitle), 170)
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
  const titleOf = s => marketLabel(stripHtmlLinear(s))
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
    const cards = parseBoardCards(html, 'https://www.e-estekhdam.com', /^\/[a-z0-9]{6}-[^/?#]+\/?$/i,
      { excludeExam: true, ts, classPattern: 'search-post-item|job-card|job-item|estekhdam-item' })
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
    const pathRx = /^\/jobs\/[0-9]+(?:\/[^/?#]+)?\/?$/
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
    if (!rows.size) {
      for (const card of parseBoardCards(html, 'https://karbord.io', pathRx, { excludeExam: true, ts })) {
        rows.set(card.url, card)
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
    const cards = parseFreelanceCards(html, 'https://anjammidam.com', /^\/projects?\/[^/?#]+(?:\/[^/?#]+)?\/?$/, { ts, classPattern: 'pl-card|project-card|item-card|card-project' })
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
  if (source === 'jobiva') {
    const pathRx = /^\/jobs\/[0-9a-f]+\/[^/?#]+\/?$/i
    let sitemapXml = ''
    try {
      sitemapXml = await request('https://jobiva.ir/sitemap.xml', { text: true, xml: true })
    } catch (e) {
      if (!/^http_(?:404|410)$/.test(String(e?.message || ''))) throw e
    }
    if (sitemapXml && /<(?:sitemapindex|urlset)\b/i.test(sitemapXml)) {
      const childMaps = parseSitemapLocs(sitemapXml, 'https://jobiva.ir', /^\/jobs-\d+\.xml$/i, 10)
      const perBatch = 4
      const chunkCap = childMaps.length > 1 ? 250 : 500
      let jobUrls = []
      if (childMaps.length) {
        const mapIdx = Math.floor((page - 1) / chunkCap) % childMaps.length
        const childXml = await request(childMaps[mapIdx], { text: true, xml: true })
        jobUrls = parseSitemapLocs(childXml, 'https://jobiva.ir', pathRx, 10000)
      } else {
        jobUrls = parseSitemapLocs(sitemapXml, 'https://jobiva.ir', pathRx, 10000)
      }
      progress.total = jobUrls.length
      if (jobUrls.length > 0) progress.last = Math.min(chunkCap, Math.ceil(jobUrls.length / perBatch))
      const start = ((page - 1) % chunkCap) * perBatch
      const slice = jobUrls.slice(start, start + perBatch)
      const out = []
      for (const jobUrl of slice) {
        if (rows.has(jobUrl)) continue
        try {
          const detailHtml = await request(jobUrl, { text: true })
          if (isChallengePage(detailHtml)) throw Error('publisher_challenge')
          const card = parseJobivaDetail(detailHtml, jobUrl)
          if (card) { rows.set(jobUrl, card); out.push(card) }
        } catch (e) {
          if (e?.message === 'publisher_challenge' || /^robots_/.test(String(e?.message || ''))) throw e
        }
      }
      progress.size = out.length
      return out
    }
    const html = await request('https://jobiva.ir/jobs' + qs, { text: true })
    if (isChallengePage(html)) throw Error('publisher_challenge')
    const cards = parseBoardCards(html, 'https://jobiva.ir', pathRx, { excludeExam: true, ts })
    progress.size = cards.length
    return cards
  }
  const boards = {
    kardix: ['https://kardix.com', 'https://kardix.com/jobs', /^\/jobs\/[^/?#]+\/?$/],
    // Dead DNS (EAI_AGAIN verified 2026-12-19) — retained only for explicit inactive diagnostics.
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

export { marketExtra, marketGuest, extractJsonLdJobs, stripHtmlLinear, decodeEntitiesBounded, sanitizeBaseSalary, parseSitemapLocs, parseJobivaDetail }
