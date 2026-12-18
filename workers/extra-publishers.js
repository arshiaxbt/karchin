// Called only for an operator-approved index, after robots checks. Extract
// short facts from a card on that index, not descriptions or contact fields.
function publisherText(value) {
  if (typeof value !== 'string' || value.length > 2000) return ''
  const text = value.replace(/<[^>]{0,500}>/g,' ')
    .replace(/&amp;/gi,'&').replace(/&(?:nbsp|zwnj);/gi,' ')
    .replace(/[\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim()
  if (/[<>@]|https?:|www\.|(?:t|wa)\.me\/|(?:[\d۰-۹٠-٩][\- .()]*){7}/i.test(text)) return ''
  return text
}

function publisherAddress(row, href, allowed) {
  if (!href || href.length > 1500) return ''
  try {
    const target = new URL(href,row.url)
    if (target.protocol !== 'https:' || target.origin !== new URL(row.url).origin ||
        target.username || target.password || target.search || target.hash ||
        target.pathname.length > 1150 || /%(?:2f|5c|25|00)|\\|\.\./i.test(href)) return ''
    const path = decodeURIComponent(target.pathname)
    if (publisherText(path) !== path || !allowed(target.pathname)) return ''
    if (row.id === 3 && !/^\/jobs\/[a-z0-9]{4,16}\/[^/]+\/?$/i.test(path)) return ''
    if (row.id === 5 && (!/^\/[^/]+\/?$/.test(path) || !/استخدام|دعوت-به-همکاری/.test(path))) return ''
    return target.href
  } catch { return '' }
}

function publisherLinks(row,doc) {
  if (row.id !== 3) return []
  return [...doc.matchAll(/\sdata-href=["']([^"']{1,1100})["']/gi)].slice(0,50)
    .map(match=>publisherAddress(row,match[1],()=>true)).filter(Boolean)
}

function publisherCards(row,doc,ts,allowed,dep) {
  if (![3,5].includes(row.id) || row.method !== 'structured') return []
  const records = new Map()
  const index = ' ' + doc.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
  const sections = row.id === 3
    ? index.split(/(?=<div\b[^>]{0,350}\bclass=["'][^"']*\bjob-position-card\b[^"']*["'])/i)
    : index.split(/(?=<li\b[^>]{0,350}\bclass=["'][^"']*\bsearch-post-item\b[^"']*["'])/i)
  const field = (block, rule) => publisherText(rule.exec(block)?.[1])
  for (const section of sections.slice(1,51)) {
    const block = section.split(row.id === 3 ? /<\/section\s*>/i : /<\/li\s*>/i,1)[0].slice(0,18000)
    if (/منقضی|تکمیل ظرفیت|اتمام مهلت|تمدید مهلت|لغو استخدام|غیرفعال|بسته شده|مهلت تمام|آزمون استخدامی|اطلاعیه|نتایج آزمون|expired|position closed/i.test(block)) continue
    const age = field(block,/<(?:span|p|div)\b[^>]*\bclass=["'][^"']*\bdate\b[^"']*["'][^>]*>([\s\S]{1,250}?)<\/(?:span|p|div)>/i)
    if (!age || !dep.freshText(age) || /(?:^|\D)(?:30|۳۰)\s*روز/.test(age)) continue
    let title,company,city,href
    if (row.id === 3) {
      href = /\sdata-href=["']([^"']+)["']/i.exec(block)?.[1]
      title = field(block,/<h3\b[^>]*>\s*<a\b[^>]*\stitle=["']([^"']+)["']/i)
        || field(block,/<h3\b[^>]*>([\s\S]{1,480}?)<\/h3>/i)
      company = field(block,/<span\b[^>]*class=["'][^"']*\bcompany-name\b[^"']*["'][^>]*>([\s\S]{1,340}?)<\/span>/i)
      city = field(block,/<span\b[^>]*class=["']pull-right["'][^>]*>([\s\S]{1,350}?)<\/span>/i)
    } else {
      if (!/\sdata-id=["']\d+["']/.test(block)) continue
      href = [...block.matchAll(/<a\b[^>]*\shref=["']([^"']+)["']/gi)].map(m=>m[1]).find(x=>publisherAddress(row,x,allowed))
      title = field(block,/<strong\b[^>]*class=["']detail\s+title["'][^>]*>([\s\S]{1,400}?)<\/strong>/i)
      const details = [...block.matchAll(/<span\b[^>]*class=["']detail["'][^>]*>([\s\S]{1,400}?)<\/span>/gi)]
      if (details.length !== 3) continue
      company = publisherText(details[0][1])
      city = publisherText(details[1][1])
    }
    const url = publisherAddress(row,href,allowed)
    if (!url || !title || !company || !city || /حقوق|تمام وقت|پاره وقت|توافقی/.test(city)) continue
    const card = dep.directCard(row,title,company,city,url)
    if (card && !records.has(url)) records.set(url,card)
  }
  return [...records.values()]
}

function publisherDetail(row,doc,href,ts,dep) {
  if (row.id !== 5 || row.method !== 'structured' || !publisherAddress(row,href,()=>true)) return null
  const head = /<div\b[^>]*class=["']single-contacts-box["'][^>]*>([\s\S]{1,15000}?)<\/section>/i.exec(doc)?.[1]
  if (!head || !/(?:ارسال رزومه|اطلاعات تماس|درخواست همکاری|ثبت درخواست)/.test(head)) return null
  const get = rule => publisherText(rule.exec(head)?.[1])
  const age = get(/<(?:span|div)\b[^>]*class=["'](?:date|time)\b[^"']*["'][^>]*>([\s\S]{1,220}?)<\/(?:span|div)>/i)
  if (!dep.freshText(age)) return null
  const title = get(/<h1\b[^>]*>([\s\S]{1,480}?)<\/h1>/i)
  if (/نتایج|سوال|آزمون|تاریخ برگزاری|تقویم|دفترچه|اطلاعیه/.test(title)) return null
  const company = get(/<div\b[^>]*class=["']company-title\b[^"']*["'][^>]*>([\s\S]{1,350}?)<\/div>/i)
  const city = get(/<div\b[^>]*class=["']state["'][^>]*>([\s\S]{1,350}?)<\/div>/i)
  return dep.directCard(row,title,company,city,href) || null
}

export { publisherLinks, publisherCards, publisherDetail }
