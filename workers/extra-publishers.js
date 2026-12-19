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

// An SSR record is evidence only when the exact job link is on the page.
// Read named public fields only. Drop query headers and unrelated payloads.
function publisherNumbered(row,doc,ts,allowed,dep) {
  const script=/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(doc)
  if (!script || script[1].length>1500000) return []
  let queries
  try {queries=JSON.parse(script[1]).props.pageProps.dehydratedState.queries} catch {return []}
  if (!Array.isArray(queries)) return []
  const links=new Map(),records=new Map()
  for (const match of doc.matchAll(/<a\b[^>]*\shref=["']([^"']{1,160})["']/ig)) {
    try {
      const url=new URL(match[1],row.url)
      const id=/^\/jobs\/([1-9]\d{0,14})\/?$/.exec(url.pathname)?.[1]
      if (id && !url.search && !url.hash && !url.username && !url.password &&
          url.origin===new URL(row.url).origin && allowed(url.pathname)) links.set(id,url.href)
    } catch {}
  }
  const name=v=>publisherText(typeof v==='string'?v:v?.name??v?.name_fa??v?.title??v?.display_name)
  for (const query of queries.slice(0,20)) {
    const data=query?.state?.data?.data
    if (!Array.isArray(data)) continue
    for (const item of data.slice(0,60)) {
      const url=links.get(String(item?.id))
      if (!url || item.active===false || item.is_active===false || item.expired || item.is_expired) continue
      const posted=dep.asDate(item.published_at),age=Date.parse(ts)-Date.parse(posted)
      if (!posted || !(age>=0 && age<30*86400000)) continue
      const card=dep.directCard(row,name(item.title),name(item.company),name(item.city),url,posted)
      if (card) records.set(url,card)
    }
  }
  return [...records.values()]
}

// Convert only the last seven Iranian calendar dates. Future, stale and
// invalid dates cannot match the lookup, including at a year boundary.
function publisherOpenProjects(doc,ts) {
  const calendar=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{
    timeZone:'Asia/Tehran',year:'numeric',month:'numeric',day:'numeric'})
  const days=new Map(),rows=[]
  const now=Date.parse(ts)
  for (let n=0;n<7;n++) {
    const d=new Date(now-n*86400000)
    const p=Object.fromEntries(calendar.formatToParts(d).map(x=>[x.type,x.value]))
    days.set([p.year,p.month,p.day].join('/'),Math.floor((d.getTime()+12600000)/86400000)*86400000-12600000)
  }
  for(const match of doc.matchAll(/<article\b[^>]*class=["'][^"']*\bpl-card\b[^"']*["'][^>]*>([\s\S]{1,26000}?)<\/article>/ig)) {
    const block=match[1]
    if (!/\bpl-action-primary\b/i.test(block) || /لغو شده|بسته شده|منقضی|پایان مهلت|اتمام پروژه|pl-card--closed/.test(block)) continue
    const age=/<span\b[^>]*class=["']pl-date["'][^>]*>([^<]{1,90})<\/span>/i.exec(block)?.[1]
    const date=age?.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).match(/(14\d{2})\/(\d\d?)\/(\d\d?)[،,\s]+(\d\d?):(\d\d)/)
    if (!date || +date[4]>23 || +date[5]>59) continue
    const time=days.get(date.slice(1,4).map(Number).join('/'))+(Number(date[4])*60+Number(date[5]))*60000
    if (!Number.isFinite(time) || time>now) continue
    const a=/<h3\b[^>]*class=["']pl-project-title["'][^>]*>\s*<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]{1,400}?)<\/a>/i.exec(block)
    if (a) rows.push([a[1],publisherText(a[2]),new Date(time).toISOString()])
  }
  return rows
}

function publisherRss(doc,dep) {
  const rows=[]
  if (!/<rss\b/i.test(doc)) return []
  for (const match of doc.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/ig)) {
    if (rows.length >= 50) break
    const block=match[1].replace(/<(description|content:encoded)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    const get=tag=>{
      const hit=new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]{1,1400}?)</'+tag+'>','i').exec(block)
      return hit?.[1].trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/i,'$1').trim() || ''
    }
    const rawDate=get('pubDate') || get('dc:date') || get('published')
    const posted=rawDate?dep.asDate(rawDate):null
    if (!rawDate || posted) rows.push([get('link'),publisherText(get('title').replace(/&quot;/gi,'"').replace(/&apos;/gi,"'")),posted])
  }
  return rows
}

// Public project feed. Only title, timestamp and a same-publisher permalink
// leave this parser. The publisher is labelled as the platform, not employer.
function publisherProjects(row,doc,ts,allowed,dep,undated=false) {
  const rss=row.id===45
  const path=rss ? /^\/project\/[1-9]\d{0,14}(?:\/[^/]+)?\/?$/ : /^\/projects\/[A-Z]{3}\d{4}\/[^/]+\/?$/
  const basis=rss?'publisher-rss':'publisher-card'
  const records = new Map()
  const origin = new URL(row.url).origin
  const label = dep.roleText(row.name,64)
  if (!label || !Number.isFinite(Date.parse(ts))) return []
  for (const [href,rawTitle,posted] of rss?publisherRss(doc,dep):publisherOpenProjects(doc,ts)) {
    const age=Date.parse(ts)-Date.parse(posted)
    if (undated ? posted || !rss : !posted || !(age>=0 && age<(rss?3:7)*86400000)) continue
    const title=dep.roleText(rawTitle)
    if (!title || !dep.validTitle(title) || /&#|منقضی|لغو شد|تکمیل ظرفیت|بسته شده|پایان مهلت|اتمام پروژه|expired|closed/i.test(title)) continue
    if (!href || /\.\.|\\|%(?:2f|5c|25|00)/i.test(href)) continue
    let dest
    try {dest=new URL(href,row.url)} catch {continue}
    if (dest.origin!==origin || dest.protocol!=='https:' || dest.username || dest.password ||
        dest.search || dest.hash || dest.pathname.length>950 ||
        !path.test(dest.pathname) ||
        !allowed(dest.pathname)) continue
    try {
      const slug=decodeURIComponent(dest.pathname).split('/')[3]
      if (slug && !publisherText(slug)) continue
    } catch {continue}
    const url=dest.href,id=row.source+':project:'+dep.hash(url)
    const facts=dep.factual({title,url},'',{title,datePosted:posted},basis,true)
    facts.employerDisclosed=false
    records.set(id,{id,source:row.source,title,company:'پروژهٔ فریلنسری · '+label,city:'',url,posted,
      expires:null,skills:facts.skills,basis,facts})
  }
  return [...records.values()]
}

// Read only the fields visibly paired on a public vacancy card. No
// description, profile, phone number or employer account enters the feed.
function publisherFactualCards(row,doc,ts,allowed,dep) {
  const root=new URL(row.url)
  const now=Date.parse(ts)
  if (!Number.isFinite(now) || root.protocol!=='https:' || root.username || root.password || root.search || root.hash) return []
  const visible=' '+doc.replace(/<!--[\s\S]*?-->/g,'').replace(/<(?:script|style|template|noscript)\b[^>]*>[\s\S]*?<\/(?:script|style|template|noscript)>/gi,'')
  const rows=new Map()
  const field=(body,rule)=>publisherText(rule.exec(body)?.[1])
  const closed=/(?:لغو شده|بسته شده|غیرفعال|غیر فعال|منقضی|تکمیل ظرفیت|اتمام مهلت|پایان مهلت|پایان یافته|منصرف شده|اتمام پروژه|expired|closed|\bdisabled\b)/i
  const digits=value=>value.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c))
  const recent=value=>/^(?:امروز|دیروز|لحظاتی پیش|همین الان|چند لحظه پیش|(?:[1-9]|[1-5]\d)\s*(?:دقیقه|ساعت)\s*(?:پیش|قبل)|(?:[1-9]|1\d|2\d)\s*روز\s*(?:پیش|قبل)|[1-3]\s*هفته\s*(?:پیش|قبل))$/.test(digits(value))
  function add(raw,pattern,title,city='',posted=null) {
    if (!raw || raw.length>960 || /[\s\\#@]|\.\.|%(?:2e|2f|5c|00|25|3f|23|40|0a|0d)/i.test(raw)) return
    let dest
    try {
      dest=new URL(raw,row.url)
      if (/[\u0000-\u001f<>@\u202a-\u202e\u2066-\u2069]|(?:^|\D)(?:0|\+98)9\d{9}(?!\d)/.test(digits(decodeURIComponent(dest.pathname)))) return
    } catch {return}
    const path=dest.pathname+dest.search
    if (dest.origin!==root.origin || dest.username || dest.password || !pattern.test(path) || !allowed(path)) return
    if (!title || title.length>170 || !dep.validTitle(title) || closed.test(title) ||
        /&#|\/\/|(?:\.{3}|…)$|هدیه برای ثبت|ثبت[ ‌]نام رایگان|فروش اکانت|درخواست کار|جویای کار|کار می[ ‌]خواهم/.test(title)) return
    const url=dest.href
    const label=dep.roleText(row.name,64)
    if (!label) return
    const facts=dep.factual({title,url},'',{title,datePosted:posted},'publisher-card',true)
    facts.employerDisclosed=false
    const prefix=[13,15,40].includes(row.id)?'آگهی استخدام · ':'پروژهٔ فریلنسری · '
    const card={id:row.source+':'+dep.hash(url),source:row.source,title,city,company:prefix+label,
      url,basis:'publisher-card',posted,expires:null,skills:facts.skills,facts}
    rows.set(url,card)
  }
  if (row.id===57 || row.id===46) {
    const employer=row.id===57
    const blocks=employer
      ?visible.split(/(?=<(?:article|div)\b[^>]{0,320}\sclass=["'](?:[^"']*\s)?ad-card(?=["'\s]))/i)
      :visible.split(/(?=<(?:article|div|a|li)\b[^>]{0,320}\sclass=["'](?:[^"']*\s)?rgbf-project-card(?=["'\s]))/i)
    for (const section of blocks.slice(1,81)) {
      const block=section.slice(0,16000).split(/<\/(?:section|article)>/i,1)[0]
      const path=employer?/^\/project\/[^/?#]{1,880}-[1-9]\d{0,8}\/?$/:/^\/projects\/(?!(?:category|page|tag)\/?$)[^/?#]{1,880}\/?$/
      const links=[...block.matchAll(/<a\b[^>]{0,700}\shref=["']([^"']{1,1000})["'][^>]{0,700}>/ig)]
        .filter(m=>!employer || /\bad-card-link\b/i.test(m[0]))
      const targets=new Set()
      for (const m of links) {
        try {
          const u=new URL(m[1],row.url)
          if (path.test(u.pathname)) targets.add(m[1])
        } catch {}
      }
      if (targets.size!==1) continue
      let title,age
      if (employer) {
        const head=block.split(/<p\b[^>]*\bad-description\b/i,1)[0]
        if (!/\brole-employer\b/.test(head) || !/\bdate-employer\b/.test(head) ||
            /(?:role-|date-)freelancer\b/i.test(head) || closed.test(head)) continue
        title=field(head,/<h3\b[^>]*\bad-title\b[^>]*>([\s\S]{1,500}?)<\/h3>/i)
        age=field(head,/<div\b[^>]*\bdate-new\b[^>]*>([\s\S]{1,400}?)<\/div>/i)
      } else {
        const card=block.replace(/<p\b[^>]*\brgbf-project-card-excerpt\b[^>]*>[\s\S]*?<\/p>/ig,'')
        if (closed.test(card) || !/(?:پیشنهاد بده|ارسال پیشنهاد|باز،?\s*در انتظار پیشنهاد|کم رقابت)/.test(card)) continue
        title=field(card,/<h3\b[^>]*\brgbf-project-card-title\b[^>]*>([\s\S]{1,1200}?)<\/h3>/i)
        age=field(card,/>\s*((?:[۰-۹٠-٩\d]+)\s*(?:روز|ساعت|دقیقه|هفته)\s*(?:پیش|قبل)|امروز|دیروز)\s*</i)
      }
      if (recent(age)) add([...targets][0],path,title)
    }
  }
  if (row.id===13) {
    for (const match of visible.matchAll(/<a\b([^>]{1,1250}[\s"']employments-item(?=[\s"'])[^>]{0,800})>([\s\S]{1,16000}?)<\/a>/ig)) {
      const body=match[2]
      if (closed.test(body) || !/\bemployments-card-head\b/.test(body)) continue
      const href=/\shref=["']([^"']{1,320})["']/i.exec(match[1])?.[1]
      const title=field(body.replace(/<small\b[^>]*>[\s\S]*?<\/small>/ig,''),/<span\b[^>]*\bemployments-card-title\b[^>]*>([\s\S]{1,450}?)<\/span>/i)
      // Tag count varies by listing. Inspect the publisher's date field
      // and the metadata rows only. A title, badge or keyword may contain
      // 'today' without identifying the posting date.
      const meta=body.replace(/<svg\b[^>]*>[\s\S]*?<\/svg>|<img\b[^>]*>/ig,'')
        .replace(/[\u200c-\u200f\u2060\ufeff]/g,' ')
      const footer=[...meta.matchAll(/<div\b[^>]*\bfooter-item\b[^>]*>([\s\S]{1,1400}?)<\/div>/ig)].map(m=>publisherText(m[1]))
      const posted=field(meta,/<div\b[^>]*\bemployments-item-card-footer-text\b[^>]*>([\s\S]{1,1800}?)<\/div>/i)
      const residual=meta
        .replace(/<span\b[^>]*\bemployments-card-(?:title|cta)\b[^>]*>[\s\S]*?<\/span>/ig,'')
        .replace(/<small\b[^>]*>[\s\S]*?<\/small>/ig,'')
        .replace(/<div\b[^>]*\bemployments-tag\b[^>]*>[\s\S]*?<\/div>/ig,'')
        .split(/<[^>]{1,1200}>/).map(publisherText)
      const dates=[posted,...footer.slice(1),...residual].map(s=>s.replace(/^(?:(?:زمان|تاریخ)\s+)?(?:انتشار(?:\s+آگهی)?|منتشر شده|درج آگهی)\s*[:：]?\s*/,''))
      const action=field(body,/<span\b[^>]*\bemployments-card-cta\b[^>]*>([\s\S]{1,240}?)<\/span>/i)
      if (footer.length<2 || footer.length>3 || !dates.some(recent) || !/درخواست استخدام|ارسال رزومه/.test(action)) continue
      const city=footer[0]
      if (!city || recent(city) || city.length>70 || !/[آ-ی]/.test(city) || /توافقی|حقوق|تومان|نیاز|دسته|نامشخص/.test(city)) continue
      add(href,/^\/nw-[1-9]\d{0,14}\/?$/,title,city)
    }
  }
  if (row.id===15) {
    const days=publisherRecentDays(ts)
    const sections=visible.split(/(?=<(?:div|article)\b[^>]{0,300}\bclass=["'][^"']*\bjob-header-row\b)/i)
    for (const section of sections.slice(1,81)) {
      const part=section.split(/<\/(?:article|section)>/i,1)[0].slice(0,8000)
      if (!/\bbtn-apply\b/.test(part) || closed.test(part)) continue
      const rawDate=field(part,/<(?:span|div|small)\b[^>]*\bjob-date\b[^>]*>([\s\S]{1,250}?)<\/(?:span|div|small)>/i)
      const date=digits(rawDate).match(/(?:^|📅\s*)(14\d{2}\/\d{1,2}\/\d{1,2})$/)
      const posted=date && days.get(date[1].split('/').map(Number).join('/'))
      const title=field(part,/<(?:a|span|div|h[1-6])\b[^>]*\bclass=["'][^"']*\bjob-title(?=["'\s])[^>]*>([\s\S]{1,450}?)<\/(?:a|span|div|h[1-6])>/i)
      const city=field(part.replace(/<[^>]{1,600}>/g,' '),/📍\s*([آ-ی‌ \-]{2,70})/u)
      const href=/<a\b[^>]*\shref=["']([^"']*job-details\.php\?id=\d+)["']/i.exec(part)?.[1]
      if (!posted || !city) continue
      add(href,/^\/job\/job-details\.php\?id=[1-9]\d{0,14}$/,title,city,posted)
    }
  }
  if (row.id===40) {
    // The classified index also contains job seekers, equipment, real
    // estate and course ads. Only explicit medical hiring titles qualify.
    const days=publisherRecentDays(ts)
    const sections=visible.split(/(?=<div\b[^>]{0,350}\bclass=["'][^"']*\balijm-ad-item\b)/i)
    for (const section of sections.slice(1,81)) {
      const part=section.split(/<div\b[^>]*\bad-excerpt\b/i,1)[0].slice(0,9000)
      const title=field(part,/<h2\b[^>]*>([\s\S]{1,660}?)<\/h2>/i)
      if (closed.test(part) || !/^(?:نیازمند|استخدام|دعوت به همکاری)\s/.test(title) ||
          !/(?:پزشک|داروساز|دندانپزشک|منشی|تکنسین|پرستار|بهیار|ماما|متخصص|پیراپزشک|کارشناس آزمایشگاه|فیزیوتراپ|روانشناس|دستیار دندان|جراح)/.test(title) ||
          /خرید|فروش|اجاره|همخانه|جویای|واگذاری|هستم|سهام|آماده همکاری|کارگاه|وبینار|تجهیزات|سرمایه|آموزش|شرکت در دوره|وام/.test(title)) continue
      const link=/<a\b[^>]*\bad-item-link\b[^>]*>/i.exec(part)?.[0]
      const href=link && /\shref=["']([^"']+)["']/i.exec(link)?.[1]
      const age=field(part,/<span\b[^>]*\bad-date\b[^>]*>([\s\S]{1,450}?)<\/span>/i)
      const date=digits(age).match(/^(\d{1,2})\s+([آ-ی]+)\s+(14\d{2})$/)
      const month=date && 'فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند'.split(' ').indexOf(date[2])+1
      const posted=date && days.get([+date[3],month,+date[1]].join('/'))
      if (!posted && !recent(age)) continue
      add(href,/^\/[1-9]\d{0,14}\/[^/?#]{1,880}\/?$/,title,'',posted||null)
    }
  }
  if (row.id===55) {
    for (const match of visible.matchAll(/<article\b[^>]*\bclass=["'][^"']*\bproject-card(?=["'\s])[^>]*>([\s\S]{1,30000}?)<\/article>/ig)) {
      const body=match[1].replace(/<p\b[^>]*\bproject-card__description\b[^>]*>[\s\S]*?<\/p>/ig,'')
      if (closed.test(body)) continue
      const heading=/<h2\b[^>]*\bproject-card__title\b[^>]*>([\s\S]{1,2500}?)<\/h2>/i.exec(body)?.[1]
      if (!heading) continue
      const title=field(heading,/<span\b[^>]*>([\s\S]{1,450}?)<\/span>/i)
      const href=/<a\b[^>]*\shref=["']([^"']+)["']/i.exec(heading)?.[1]
      const id=/\/project\/([1-9]\d{0,14})\/[^/?#]+\/?$/.exec(href)?.[1]
      const action=/<a\b[^>]*\bproject-card__action--proposal\b[^>]*>/i.exec(body)?.[0]
      const target=action && /\shref=["']([^"']+)["']/i.exec(action)?.[1]
      if (!id || !target) continue
      let proposal
      try {proposal=new URL(target,row.url)} catch {continue}
      if (proposal.origin!==root.origin || proposal.username || proposal.password || proposal.hash || proposal.search ||
          /^\/project\/[^/]+\/[^/]+\/([1-9]\d{0,14})\/?$/.exec(proposal.pathname)?.[1]!==id) continue
      const age=field(body,/<span\b[^>]*\bproject-card__published\b[^>]*>[\s\S]{0,280}?<span\b[^>]*>([^<]{1,90})<\/span>/i)
      if (recent(age)) add(href,/^\/project\/[1-9]\d{0,14}\/[^/?#]+\/?$/,title)
    }
  }
  return [...rows.values()]
}

function publisherCards(row,doc,ts,allowed,dep) {
  if (row.method !== 'structured') return []
  if ([13,15,40,46,55,57].includes(row.id)) return publisherFactualCards(row,doc,ts,allowed,dep)
  if (row.id===9) return publisherNumbered(row,doc,ts,allowed,dep)
  if (row.id===45 || row.id===52) return publisherProjects(row,doc,ts,allowed,dep)
  if (![3,5].includes(row.id)) return []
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

// Strict recent Jalali date lookup, preserving Tehran local midnight.
// Invalid dates and days outside the recent window never match.
function publisherRecentDays(ts) {
  const now=Date.parse(ts)
  const days=new Map()
  if (!Number.isFinite(now)) return days
  const fmt=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{
    timeZone:'Asia/Tehran',year:'numeric',month:'numeric',day:'numeric'})
  for (let n=0;n<29;n++) {
    const current=now-n*86400000
    const p=Object.fromEntries(fmt.formatToParts(current).map(v=>[v.type,Number(v.value)]))
    days.set([p.year,p.month,p.day].join('/'),new Date(Math.floor((current+12600000)/86400000)*86400000-12600000).toISOString())
  }
  return days
}

// A project timeline lists all possible states, even on a closed job.
// Match the current-status heading and the immediately following value only.
function publisherActiveProject(row,doc,href,ts,dep) {
  const url=new URL(href,row.url)
  if (row.method!=='structured' || url.protocol!=='https:' || url.username || url.password ||
      url.search || url.hash || url.origin!==new URL(row.url).origin ||
      !/^\/project\/[1-9]\d{0,14}\/[^/]+\/?$/.test(url.pathname) ||
      /%(?:25|2f|5c|00|40|23|3f|0a|0d)/i.test(url.pathname)) throw Error('no_job_schema')
  const visible=doc.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
  const heads=[...visible.matchAll(/<h1\b[^>]*>([\s\S]{1,660}?)<\/h1>/ig)]
  const title=heads.length===1 && publisherText(heads[0][1])
  const label=dep.roleText(row.name,64)
  if (!label || !title || title.length>170 || !dep.validTitle(title) ||
      /&#|منقضی|لغو شد|بسته شده|اتمام پروژه|مشاهده پروژه/.test(title)) throw Error('no_job_schema')
  const clean=value=>value.replace(/<[^>]{0,1500}>/g,' ').replace(/(?:&nbsp;|&zwnj;|[\s‌\u200e\u200f])+/g,' ')
    .replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
  const headings=[...visible.matchAll(/<h2\b[^>]*>([\s\S]{1,700}?)<\/h2>/ig)]
  const indexes=headings.map(h=>clean(h[1]).replace(/[:：]/g,'').trim())
  const statusIndex=indexes.indexOf('آخرین وضعیت پروژه'), infoIndex=indexes.indexOf('اطلاعات پروژه')
  if (infoIndex<0 || statusIndex<=infoIndex || indexes.lastIndexOf('آخرین وضعیت پروژه')!==statusIndex) throw Error('no_job_schema')
  const after=i=>clean(visible.slice(headings[i].index+headings[i][0].length,headings[i+1]?.index)).trim()
  if (!/^آماده دریافت پیشنهاد(?:ها| ها)(?:\s|$)/.test(after(statusIndex))) throw Error('closed')
  const info=after(infoIndex)
  const date=/تاریخ ثبت\s*[:：]?\s*(\d{1,2})\s+([آ-ی]+)\s+(14\d{2})(?:\s|$)/.exec(info)
  const month=date && 'فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند'.split(' ').indexOf(date[2])+1
  const posted=date && publisherRecentDays(ts).get([+date[3],month,+date[1]].join('/'))
  if (!posted) throw Error('old_or_undated')
  const basis='publisher-detail',id=row.source+':project:'+dep.hash(url.href)
  const facts=dep.factual({title,url:url.href},'',{title,datePosted:posted},basis,true)
  facts.employerDisclosed=false
  facts.applicationEvidence='detail-only'
  return {id,source:row.source,title,company:'پروژهٔ فریلنسری · '+label,city:'',url:url.href,posted,
    expires:null,skills:facts.skills,basis,facts}
}

// An undated index does not establish recency. Accept the individual
// vacancy only when its displayed ad number matches its public permalink.
function publisherExactVacancy(row,doc,href,dep) {
  const url=new URL(href,row.url)
  const id=/^\/nw-([1-9]\d{0,14})\/?$/.exec(url.pathname)?.[1]
  if (!id || row.method!=='structured' || url.protocol!=='https:' || url.username || url.password ||
      url.search || url.hash || url.origin!==new URL(row.url).origin) throw Error('no_job_schema')
  const visible=doc.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
  const headings=[...visible.matchAll(/<h1\b[^>]*>([\s\S]{1,660}?)<\/h1>/ig)]
  const title=headings.length===1 && publisherText(headings[0][1])
  const label=dep.roleText(row.name,64)
  if (!label || !title || title.length>170 || !dep.validTitle(title) ||
      /&#|منقضی|لغو شد|بسته شده|درخواست کار|جویای کار/.test(title)) throw Error('no_job_schema')
  const panel=visible.slice(headings[0].index+headings[0][0].length).replace(/<[^>]{0,1800}>/g,' ')
    .replace(/(?:&nbsp;|&zwnj;|[\s‌\u200e\u200f])+/g,' ').replace(/ي/g,'ی').replace(/ك/g,'ک')
    .replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).trim().slice(0,1200)
  const posted=/^((?:\d{1,3}\s*(?:روز|ساعت|دقیقه|هفته)\s*(?:پیش|قبل)|امروز|دیروز|چند لحظه پیش|همین الان))\s*(?:\||[،؛-])?\s*کد آگهی\s*[:：]?\s*(\d+)(?!\d)/.exec(panel)
  if (!posted || posted[2]!==id || !dep.freshText(posted[1])) throw Error('old_or_undated')
  const place=/موقعیت مکانی\s*[:：]?\s*([آ-یـ \-()]{2,70}?)\s*(?:تحصیلات|محل فعالیت|مزایا|مهارت|نوع همکاری|جنسیت|دسته بندی)/.exec(panel)?.[1]
  const city=publisherText(place)
  if (!city || /نامشخص|توافقی|مشخص نشده/.test(city)) throw Error('no_job_schema')
  const basis='publisher-detail',facts=dep.factual({title,url:url.href},'',{title},basis,true)
  facts.employerDisclosed=false
  facts.applicationEvidence='detail-only'
  return {id:row.source+':'+dep.hash(url.href),source:row.source,title,company:'آگهی استخدام · '+label,city,
    url:url.href,posted:null,expires:null,skills:facts.skills,basis,facts}
}

function publisherDetail(row,doc,href,ts,dep) {
  if (row.id===13) return publisherExactVacancy(row,doc,href,dep)
  if (row.id===55) return publisherActiveProject(row,doc,href,ts,dep)
  // A numbered vacancy may continue to the strict JobPosting validator.
  // Never treat category routes, application pages or tracking links as jobs.
  if (row.id === 9) {
    const url = new URL(href,row.url)
    if (row.method !== 'structured' || url.protocol !== 'https:' ||
        url.origin !== new URL(row.url).origin || url.username || url.password ||
        url.search || url.hash || !/^\/jobs\/[1-9]\d{0,14}\/?$/.test(url.pathname)) {
      throw Error('no_job_schema')
    }
    return null
  }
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

// Read visible cards from pre-approved employer career boards. The text
// fragment points at the matching card on the employer's shared list.
function publisherRenderedCards(row,reply,dep) {
  const groups = Array.isArray(reply) ? reply : reply?.result
  const samples = groups?.filter?.(g=>['.border-bottom','div:has(> div > p.text-info):has(> button)'].includes(g.selector)).flatMap(g=>g.results||[])
  const cards = new Map()
  if (!Array.isArray(samples)) return []
  for (const sample of samples.slice(0,90)) {
    if (!(sample?.height>0 && sample?.width>0) || typeof sample.html !== 'string' || sample.html.length>30000) continue
    const html = sample.html
    if (/تکمیل ظرفیت|بسته شده|منقضی|غیرفعال|لغو استخدام|disabled\b|no longer accepting/i.test(html)) continue
    const headings = [...html.matchAll(/<(?:p|span|h[1-6])\b[^>]*class=["'][^"']*\btext-info\b[^"']*["'][^>]*>([\s\S]{1,450}?)<\/(?:p|span|h[1-6])>/ig)]
    if (headings.length !== 1) continue
    const clickable=html.replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi,'')
    const actions = [...clickable.matchAll(/<(button|a)\b[^>]*>([\s\S]{1,600}?)<\/\1>/gi)]
    if (!actions.some(m=>/ارسال رزومه|درخواست همکاری|درخواست شغل|درخواست استخدام|درخواست این موقعیت|ثبت درخواست|مشاهده و درخواست|مشاهده جزئیات|apply\b/i.test(publisherText(m[2])))) continue
    const title = dep.roleText(publisherText(headings[0][1]))
    const company = dep.roleText(row.name,110)
    const locations = [...html.matchAll(/(?:location|map-pin)[\w.-]{0,55}\.svg[^>]*>[\s\S]{0,250}?<span\b[^>]*>([\s\S]{1,130}?)<\/span>/ig)]
    if (locations.length !== 1) continue
    const city = dep.roleText(publisherText(locations[0][1]),70)
    if (!title || !company || !city || !dep.validTitle(title)) continue
    const id = row.source+':card:'+dep.hash([company,title,city].join('|'))
    const target = [title,city].map(v=>encodeURIComponent(v).replace(/-/g,'%2D')).join(',')
    cards.set(id,{id,source:row.source,title,company,city,url:row.url+'#:~:text='+target,
      basis:'board',skills:[],posted:null,expires:null})
  }
  return [...cards.values()].slice(0,40)
}

// Optional secondary board only after a full day of regular rendering.
// A failed request (even robots.txt) consumes its own daily attempt. The
// regular queue always wins, and two of the 40 daily slots remain spare.
async function spareBoard(db,ts,since,dep){
 if (!dep.spareCards || !dep.approved.has(132)) return
 const key='render-spare:132'
 const mark=await db.prepare("SELECT ts FROM monitor WHERE id=?").bind(key).first()
 if (!mark) {
   await db.prepare("INSERT OR IGNORE INTO monitor(id,data,ts) VALUES(?,'{}',?)").bind(key,ts).run()
   return
 }
 if (mark.ts>=since(25)) return
 const candidate=await db.prepare("SELECT * FROM registry WHERE id=132 AND method='employer' AND status IN ('validated','no_links','no_valid_posting','failed','queued','pending')").first()
 if (!candidate || candidate.url!==dep.approved.get(132)) return
 const activeCando="(SELECT count(*) FROM registry WHERE method='cando' AND status IN ('validated','no_links','no_valid_posting','failed','queued','pending'))"
 const claim=await db.prepare(`UPDATE monitor SET ts=? WHERE id=? AND ts<? AND ${activeCando}>0 AND (SELECT count(*) FROM registry r JOIN monitor m ON m.id='render:'||r.id WHERE r.method='cando' AND r.status IN ('validated','no_links','no_valid_posting','failed','queued','pending') AND m.ts>=? AND json_extract(m.data,'$.stage')='verify')=${activeCando} AND (SELECT count(*) FROM monitor WHERE id GLOB 'render-slot:*' AND ts>=?)=${activeCando} AND (SELECT count(*) FROM monitor WHERE id GLOB 'render-slot:*' AND ts>=?)<39`)
   .bind(ts,key,since(25),since(23),since(24),since(24)).run()
 if (claim.meta?.changes===1) return candidate
}

async function publisherRenderCycle(env,ts,dep) {
  if (env.KC_RENDER_FREE !== 'free-v1' || typeof env.KC_BROWSER?.quickAction !== 'function') return
  const db = env.DB
  const since = hours=>new Date(Date.parse(ts)-hours*3600000).toISOString()
  const pending = await db.prepare("SELECT r.*,m.ts AS rendered,m.data AS priorRender FROM registry r LEFT JOIN monitor m ON m.id='render:'||r.id WHERE r.method='cando' AND r.status IN ('validated','no_links','no_valid_posting','failed','queued','pending') AND (m.ts IS NULL OR m.ts<?) ORDER BY m.ts, r.id").bind(since(23)).all()
  const ordinary = pending.results.find(r=>r.url && dep.approved.get(r.id)===r.url)
  const row = ordinary || await spareBoard(db,ts,since,dep)
  if (!row) return
  const key = 'render:'+row.id
  let stage = 'robots', status = 0
  try {
    const url = new URL(row.url)
    if (url.protocol!=='https:' || url.username || url.password || url.search || url.hash) return
    const allowed=await dep.permitted(url.origin,[url.pathname])
    // The rolling hourly window per employer and the global cap are reserved
    // atomically before making the request. Failures also consume their slot.
    const lock = await db.prepare("INSERT OR IGNORE INTO monitor(id,data,ts) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM monitor WHERE id=? AND ts>=?) AND (SELECT count(*) FROM monitor WHERE id LIKE 'render:%' AND ts>=?)<40 AND (SELECT count(*) FROM monitor WHERE id GLOB 'render-slot:*' AND ts>=?)<40")
      .bind('render-slot:'+ts,'{}',ts,key,since(23),since(24),since(24)).run()
    if (!lock.meta?.changes) return
    await dep.monitor(env,key,{stage:'reserved'},ts)
    await db.prepare("DELETE FROM monitor WHERE id GLOB 'render-slot:*' AND ts<?").bind(since(25)).run()
    // A prior six-row shell without a single title can be an incomplete
    // hydration. At the next normal visit wait for a visible heading, without
    // adding a second navigation or stacking waits. No evidence is inferred.
    let wait = {waitForTimeout:3200}
    if (ordinary && typeof row.priorRender==='string') {
      let prior
      try {prior=JSON.parse(row.priorRender)} catch {}
      if (prior?.stage==='verify' && prior.status===200 && prior.count===0 &&
          prior.groups===6 && prior.headings===0 && prior.titled===0 &&
          prior.located===0 && prior.actions===0 && !prior.failed)
        wait={waitForSelector:{selector:'.text-info',visible:true,timeout:5800}}
    }
    stage = 'browser'
    const response = await env.KC_BROWSER.quickAction('scrape',{
      url:url.href, elements:ordinary?[{selector:'.border-bottom'},{selector:'.text-info'},
        {selector:'div:has(> div > p.text-info):has(> button)'}]:[{selector:'.job-card'}],
      gotoOptions:{waitUntil:'networkidle2',timeout:8000},
      ...wait,
      rejectResourceTypes:['image','font','media']
    })
    status=Number.isInteger(response?.status)?response.status:0
    stage='decode'
    let data=response
    if (response?.body && typeof response.body.getReader==='function') {
      if (!response.ok) {await response.body.cancel(); throw Error('unavailable')}
      let bytes=0, raw=''
      const decoder=new TextDecoder()
      for await (const chunk of response.body) {
        if ((bytes+=chunk.length)>1300000) throw Error('oversize')
        raw += decoder.decode(chunk,{stream:true})
      }
      data=JSON.parse(raw+decoder.decode())
    } else if (typeof response?.json==='function') {
      if (response?.ok === false) throw Error('unavailable')
      if (typeof response?.text==='function') {
        const raw=await response.text()
        if (new TextEncoder().encode(raw).length>1300000) throw Error('oversize')
        data=JSON.parse(raw)
      } else {
        data=await response.json()
        if (new TextEncoder().encode(JSON.stringify(data)).length>1300000) throw Error('oversize')
      }
    }
    stage = 'verify'
    const cards=ordinary?publisherRenderedCards(row,data,dep):dep.spareCards(row,data,ts,allowed)
    const groups = Array.isArray(data)?data:data?.result
    const code = {stage,status,count:cards.length,groups:groups?.[0]?.results?.length??0,
      headings:groups?.[1]?.results?.length??0,
      titled:groups?.[0]?.results?.filter(x=>/\btext-info\b/.test(x.html)).length??0,
      located:groups?.[0]?.results?.filter(x=>/location\.svg|map-pin\.svg/.test(x.html)).length??0,
      actions:groups?.[0]?.results?.filter(x=>/ارسال رزومه|درخواست|apply/i.test(x.html)).length??0}
    await dep.monitor(env,key,code,ts)
    if (!cards.length) return
    const active=await db.prepare("SELECT 1 AS ok FROM registry WHERE id=? AND url=? AND source=? AND method=? AND status NOT IN ('access_blocked','restricted','needs_review','not_postings','duplicate')").bind(row.id,row.url,row.source,ordinary?'cando':'employer').first()
    if (!active) return
    stage='publish'
    await dep.accept(env,row,cards,ts)
    await dep.backup(env,row.source,ts)
  } catch (error) {
    const reason=/timeout|timed out/i.test(error?.message)?'timeout':
      /invalid|validation|parameter/i.test(error?.message)?'invalid':
      /quota|limit/i.test(error?.message)?'quota':
      ['oversize','unavailable'].includes(error?.message)?error.message:'unknown'
    await dep.monitor(env,key,{stage,status,failed:true,reason},ts)
  }
}

// Optional canonical slug only. Never follow a second hop, a changed project
// identity, tracking parameters, altered origin or disallowed detail path.
function publisherCanonical(from,location,allowed) {
  if (typeof location!=='string' || !location || location.length>1100 ||
      /[\\?#]|%(?:2f|5c|25|00)|\.\./i.test(location)) return ''
  try {
    const current=new URL(from),target=new URL(location,current.href)
    const project=/^\/project\/([1-9]\d{0,14})(?:\/([^/]+))?\/?$/
    const id=project.exec(current.pathname)?.[1],next=project.exec(target.pathname)
    if (!id || id!==next?.[1] || !next[2] || target.protocol!=='https:' ||
        current.origin!==target.origin || target.username || target.password ||
        target.search || target.hash || target.pathname===current.pathname ||
        !publisherText(decodeURIComponent(next[2])) || !allowed(target.pathname)) return ''
    return target.href
  } catch {return ''}
}

// An RSS item without a date is only a discovery hint. Confirm its heading
// and an explicit open-for-bids state on the same permitted project page.
// Do not infer publication dates from the fetch time or feed order.
async function publisherVerifyProject(row,env,doc,ts,allowed,cards,dep) {
  const key='publisherProjects:'+row.id
  const info={state:'no-candidates',next:0}
  try {
    const saved=await env.DB.prepare('SELECT data,ts FROM monitor WHERE id=?').bind(key).first()
    const old=saved?JSON.parse(saved.data):{}
    if (old.state==='denied' && (!saved?.ts || Date.parse(ts) - Date.parse(saved.ts) < 7 * 86400000)) {info.state='denied';return}
    const candidates=publisherProjects(row,doc,ts,allowed,dep,true)
    info.available=candidates.length
    if (!candidates.length) return
    const index=Number.isInteger(old.next)&&old.next>=0&&old.next<candidates.length?old.next:0
    const entry=candidates[index]
    info.next=(index+1)%candidates.length
    info.state='unavailable'
    let res=await dep.read(entry.url,1200000,false,0,true)
    info.status=res.status
    if ([301,302,307,308].includes(res.status)) {
      const canonical=publisherCanonical(entry.url,res.location,allowed)
      if (!canonical) {info.state='redirect-rejected';return}
      res=await dep.read(canonical,1200000,false,0,true)
      info.status=res.status
      entry.url=canonical
      entry.id=row.source+':project:'+dep.hash(canonical)
    }
    if ([401,403,429].includes(res.status)) {info.state='denied';return}
    if (res.status!==200) return
    const page=res.text.replace(/<(script|style|template|noscript|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
      .replace(/<!--[\s\S]*?-->/g,'')
    if (/cf-chl-|\bchallenge-platform\b|<title>\s*(?:captcha|access denied|just a moment)/i.test(page)) {
      info.state='denied'
      return
    }
    const norm=s=>publisherText(s).replace(/[‌\s\u200e\u200f]+/g,' ').replace(/ي/g,'ی').replace(/ك/g,'ک').trim()
    const title=norm(entry.title)
    const headers=[...page.matchAll(/<(h1|h2|title)\b[^>]*>([\s\S]{1,660}?)<\/\1>/ig)]
    const matched=title && headers.some(m=>{
      const text=norm(m[2]).replace(/\s*[-|–]\s*پارس\s*کدرز.*$/,'')
      return text===title || text==='پروژه '+title
    })
    if (!matched) {info.state='unmatched';return}
    const visible=page.replace(/<[^>]{0,800}>/g,' ').replace(/(?:&nbsp;|&zwnj;|[\s‌\u200e\u200f])+/g,' ')
    const normalized=visible.replace(/ي/g,'ی').replace(/ك/g,'ک')
    if (!/(?:^|\s)باز\s*\(\s*آماده دریافت پیشنهاد\s*\)/.test(normalized) ||
        /وضعیت\s*(?:پروژه)?\s*[:：]?\s*(?:بسته|لغو|اتمام|تکمیل|منقضی|در حال انجام)|پروژه بسته شده|پروژه لغو شده/.test(normalized)) {
      info.state='not-open'
      return
    }
    entry.basis='publisher-detail'
    entry.facts.applicationEvidence='detail-only'
    cards.push(entry)
    info.state='verified'
  } catch {
    info.state='unavailable'
  } finally {
    try {
      await env.DB.prepare('INSERT OR REPLACE INTO monitor(id,data,ts) VALUES(?,?,?)').bind(key,JSON.stringify(info),ts).run()
    } catch {}
  }
}

// One extra public page per refresh. Advance only through numbered links
// seen on the preceding page. A failed tail never erases a healthy index.
async function publisherMore(row,env,doc,ts,allowed,cards,dep) {
  if (row.method!=='structured') return
  if (row.id===45) return publisherVerifyProject(row,env,doc,ts,allowed,cards,dep)
  if (![3,5,9,13,46,52,55,57].includes(row.id) || !cards.length) return
  const root=new URL(row.url)
  if (root.protocol!=='https:' || root.username || root.password || root.search || root.hash) return
  const pagination=html=>{
    const pages=new Set()
    let last=null
    const visible=html.replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
      .replace(/<!--[\s\S]*?-->/g,'')
    for (const match of visible.matchAll(/<(a|link)\b[^>]{0,800}\shref=["']([^"']{1,450})["'][^>]{0,800}>/ig)) {
      const ending=/\?page=([1-9]\d*)$/.exec(match[2])
      if (!ending || /\\|\.\.|%|#|&/.test(match[2])) continue
      const page=Number(ending[1])
      if (!Number.isSafeInteger(page)) continue
      try {if (new URL(match[2],row.url).href!==root.href+ending[0]) continue} catch {continue}
      if (/\srel=["']last["']/i.test(match[0])) last=last===null?page:Math.min(last,page)
      if (match[1].toLowerCase()==='a' || /\srel=["']next["']/i.test(match[0])) pages.add(page)
    }
    return {pages,last}
  }
  const key='publisherPages:'+row.id
  const info={initial:cards.length,next:2,extra:0,state:'first-page'}
  try {
    const saved=await env.DB.prepare('SELECT data,ts FROM monitor WHERE id=?').bind(key).first()
    const old=saved?JSON.parse(saved.data):{}
    if (old.state==='denied' && (!saved?.ts || Date.parse(ts) - Date.parse(saved.ts) < 7 * 86400000)) {info.state='denied';return}
    const head=pagination(doc)
    if (!head.pages.has(2) || head.last===1) return
    const page=Number.isSafeInteger(old.next) && old.next>=2 && old.next===old.page+1 &&
      old.state==='verified' && (!head.last || old.next<=head.last) ? old.next : 2
    info.page=page
    const path=root.pathname+'?page='+page
    if (!allowed(path)) {info.state='robots';return}
    info.state='unavailable'
    const res=await dep.read(root.origin+path,2200000)
    if (res.status!==200) {
      if ([401,403,429].includes(res.status)) info.state='denied'
      return
    }
    if (/cf-chl-|\bchallenge-platform\b|<title>\s*(?:captcha|access denied|just a moment)/i.test(res.text)) {
      info.state='denied'
      return
    }
    const seen=new Set(cards.map(x=>x.url))
    const more=publisherCards(row,res.text,ts,allowed,dep).filter(x=>!seen.has(x.url))
    if (!more.length) {info.state='empty';return}
    const signature=dep.hash(more.map(x=>x.url).sort().join('\n'))
    const recent=page>2 && Array.isArray(old.recent)?old.recent.slice(-31):[]
    if (recent.includes(signature)) {info.state='duplicate';return}
    const tail=pagination(res.text)
    if (tail.last && tail.last<page) {info.state='past-last';return}
    cards.push(...more)
    info.extra=more.length
    info.state='verified'
    if (tail.pages.has(page+1) && (!head.last||page<head.last) && (!tail.last||page<tail.last)) {
      info.recent=[...recent,signature]
      info.next=page+1
    }
  } catch {
    info.state='unavailable'
  } finally {
    try {
      await env.DB.prepare('INSERT OR REPLACE INTO monitor(id,data,ts) VALUES(?,?,?)').bind(key,JSON.stringify(info),ts).run()
    } catch {}
  }
}

const epSnappBrands = new Map([
  ['snapp', 'اسنپ'],
  ['food', 'اسنپ‌فود'], ['snappfood', 'اسنپ‌فود'],
  ['box', 'اسنپ‌باکس'], ['snappbox', 'اسنپ‌باکس'],
  ['trip', 'اسنپ‌تریپ'], ['snapptrip', 'اسنپ‌تریپ'],
  ['store', 'اسنپ‌استور'], ['snappstore', 'اسنپ‌استور'],
  ['supply', 'اسنپ‌ساپلای'], ['snappsupply', 'اسنپ‌ساپلای'],
  ['doctor', 'اسنپ‌دکتر'], ['snappdoctor', 'اسنپ‌دکتر'],
  ['kitchen', 'اسنپ‌کیچن'], ['snappkitchen', 'اسنپ‌کیچن'],
  ['pay', 'اسنپ‌پی'], ['snapppay', 'اسنپ‌پی'],
  ['market', 'اسنپ‌مارکت'], ['snappmarket', 'اسنپ‌مارکت'],
  ['shop', 'اسنپ‌شاپ'], ['snappshop', 'اسنپ‌شاپ'],
  ['express', 'اسنپ‌اکسپرس'], ['snappexpress', 'اسنپ‌اکسپرس'],
  ['pro', 'اسنپ‌پرو'], ['snapppro', 'اسنپ‌پرو'],
  ['barcode', 'بارکد']
])
const epClosedRx = /منقضی|تکمیل ظرفیت|اتمام مهلت|پایان مهلت|پایان یافته|بسته شده|غیر\s*فعال|لغو (?:استخدام|شده)|no longer accepting|position closed|job expired/i
const epCityRx = /(?:تهران|مشهد|اصفهان|شیراز|تبریز|کرج|اهواز|قم|رشت|یزد|کرمان|ارومیه|قزوین|بندرعباس|همدان|ساری|گرگان|اراک|دورکاری|Tehran|Mashhad|Isfahan|Shiraz|Tabriz|Karaj|Remote)/i
const epSkipRawTags = new Set(['script', 'style', 'title', 'textarea', 'noscript', 'svg', 'template'])
const epBreakTags = new Set(['p', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr', 'br', 'section', 'article'])

function epPlainText(html, { preserveLines = false } = {}) {
  const src = String(html || '')
  const len = src.length
  let lower = null
  const parts = []
  let i = 0
  while (i < len) {
    const lt = src.indexOf('<', i)
    if (lt < 0) { parts.push(src.slice(i)); break }
    if (lt > i) parts.push(src.slice(i, lt))
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4)
      if (end < 0) break
      i = end + 3
      continue
    }
    const gt = src.indexOf('>', lt + 1)
    if (gt < 0) break
    let p = lt + 1
    const closing = src[p] === '/'
    if (closing) p++
    while (p < gt && src.charCodeAt(p) <= 32) p++
    let ne = p
    while (ne < gt && /[a-z0-9]/i.test(src[ne])) ne++
    const tag = src.slice(p, ne).toLowerCase()
    if (!closing && epSkipRawTags.has(tag)) {
      if (lower === null) lower = src.toLowerCase()
      const endTag = '</' + tag
      let s = gt + 1, hit = -1
      while (s < len) {
        const at = lower.indexOf(endTag, s)
        if (at < 0) break
        const c = lower.charCodeAt(at + endTag.length)
        if (c === 62 || c <= 32 || c === 47) { hit = at; break }
        s = at + endTag.length
      }
      if (hit < 0) break
      const closeGt = src.indexOf('>', hit)
      i = closeGt < 0 ? len : closeGt + 1
      if (preserveLines) parts.push('\n')
      continue
    }
    if (epBreakTags.has(tag)) parts.push(preserveLines ? '\n' : ' ')
    i = gt + 1
  }
  const decoded = parts.join('')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&apos;|&#39;/gi, "'")
    .replace(/&(?:nbsp|zwnj);/gi, ' ').replace(/&(?:rlm|lrm);/gi, '')
    .replace(/&#(x[0-9a-f]{1,6}|\d{1,7});/gi, (_, n) => {
      const code = n[0].toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : Number(n)
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : ''
    })
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, '')
  if (preserveLines) return decoded.replace(/\r/g, '').replace(/[ \t\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return decoded.replace(/\s+/g, ' ').trim()
}
function epSanitizeField(raw, limit = 170) {
  const text = epPlainText(raw).replace(/\s+/g, ' ').trim()
  if (!text || text.length > limit || /[<>@]|https?:|www\.|(?:t|wa)\.me\/|(?:[\d۰-۹٠-٩][\- .()]*){7}/i.test(text)) return ''
  return text
}
function epSafeUrl(raw, origin, pathRegex) {
  if (typeof raw !== 'string' || !raw || raw.length > 1500 || /[\s\\#@]|\.\.|%(?:2e|2f|5c|00|25|3f|23|40|0a|0d)/i.test(raw)) return ''
  try {
    const u = new URL(raw, origin)
    if (u.protocol !== 'https:' || u.origin !== origin || u.username || u.password || u.search || u.hash || !pathRegex.test(u.pathname)) return ''
    return u.href
  } catch { return '' }
}
function epHash(v) {
  let a = 2166136261, b = 5381
  for (const c of String(v)) { a = Math.imul(a ^ c.charCodeAt(0), 16777619); b = Math.imul(b, 33) ^ c.charCodeAt(0) }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}
function epJsonLdNodes(html) {
  const nodes = []
  for (const m of String(html || '').matchAll(/<script\b[^>]{0,300}\btype=["']application\/ld\+json["'][^>]{0,300}>([\s\S]{1,250000}?)<\/script\s*>/gi)) {
    let parsed = null
    try { parsed = JSON.parse(m[1]) } catch { try { parsed = JSON.parse(m[1].replace(/,\s*([}\]])/g, '$1')) } catch {} }
    if (!parsed) continue
    const stack = [parsed]
    let seen = 0
    while (stack.length && seen < 200) {
      seen++
      const n = stack.pop()
      if (!n || typeof n !== 'object') continue
      if (Array.isArray(n)) { for (const x of n.slice(0, 80)) if (x && typeof x === 'object') stack.push(x); continue }
      const t = n['@type']
      if (t === 'JobPosting' || (Array.isArray(t) && t.includes('JobPosting'))) nodes.push(n)
      else for (const child of [n['@graph'], n.itemListElement, n.item, n.mainEntity, n.hasPart]) if (child && typeof child === 'object') stack.push(child)
    }
  }
  return nodes
}
function epSitemapIds(xml, origin, itemRegex, max = 200) {
  const out = new Set()
  const src = String(xml || '')
  let pos = 0
  while (pos < src.length && out.size < max) {
    const hit = src.indexOf('<loc>', pos)
    if (hit < 0) break
    const end = src.indexOf('</loc>', hit + 5)
    if (end < 0) break
    const raw = src.slice(hit + 5, end).trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1').trim()
    try {
      const u = new URL(raw)
      if (u.protocol === 'https:' && u.origin === origin && !u.username && !u.password && !u.search && !u.hash) {
        const match = itemRegex.exec(u.pathname)
        if (match?.[1]) out.add(match[1])
      }
    } catch {}
    pos = end + 6
  }
  return [...out]
}

// Multi-brand Snapp Group portal: /fa/jobs/<brand>/<id> (or /en/jobs/<brand>/<id>)
function parseSnappGroup(html, origin = 'https://careers.snappgroup.net', allowed = () => true, source = 'snappgroup') {
  const pathRx = /^\/(?:fa|en)\/jobs\/([a-z0-9-]+)\/([0-9]+)\/?$/i
  const out = new Map()
  const brandCompany = slug => epSnappBrands.get(slug.toLowerCase()) || ('اسنپ‌گروپ · ' + slug)
  for (const n of epJsonLdNodes(html)) {
    const href = epSafeUrl(n.url, origin, pathRx)
    if (!href || out.has(href) || !allowed(new URL(href).pathname)) continue
    const [, brand, key] = pathRx.exec(new URL(href).pathname)
    const title = epSanitizeField(n.title, 170)
    const company = epSanitizeField(typeof n.hiringOrganization === 'string' ? n.hiringOrganization : n.hiringOrganization?.name, 110) || brandCompany(brand)
    const loc = Array.isArray(n.jobLocation) ? n.jobLocation[0] : n.jobLocation
    const city = epSanitizeField(loc?.address?.addressLocality || loc?.address?.addressRegion || '', 70)
    if (!title || epClosedRx.test(title) || (n.validThrough && Date.parse(n.validThrough) <= Date.now())) continue
    out.set(href, { id: source + ':' + brand.toLowerCase() + ':' + key, source, company, title, city, url: href })
  }
  for (const m of String(html || '').matchAll(/<a\b[^>]{0,600}\shref=["']([^"']{1,500})["'][^>]{0,400}>([\s\S]{0,6000}?)<\/a\s*>/gi)) {
    const href = epSafeUrl(m[1], origin, pathRx)
    if (!href || out.has(href) || !allowed(new URL(href).pathname)) continue
    if (epClosedRx.test(m[2])) continue
    const [, brand, key] = pathRx.exec(new URL(href).pathname)
    const heading = /<h[1-6]\b[^>]{0,250}>([\s\S]{1,400}?)<\/h[1-6]>/i.exec(m[2])?.[1]
    const rawParts = epPlainText(m[2], { preserveLines: true }).split('\n').map(s => s.trim()).filter(Boolean)
    const title = epSanitizeField(heading || rawParts.find(p => p.length >= 3 && !/^(مشاهده|ارسال رزومه|جزئیات|apply|view)/i.test(p)) || '', 170)
    if (!title || epClosedRx.test(title) || title.length < 3) continue
    const city = epSanitizeField(epPlainText(m[2]).match(epCityRx)?.[0] || '', 70)
    out.set(href, { id: source + ':' + brand.toLowerCase() + ':' + key, source, company: brandCompany(brand), title, city, url: href })
    if (out.size >= 150) break
  }
  return [...out.values()]
}

// SnappFood WordPress careers portal: /job-details/<id>
function parseSnappFood(html, origin = 'https://careers.snappfood.ir', allowed = () => true, source = 'snappfood', company = 'اسنپ‌فود') {
  const pathRx = /^\/job-details\/([0-9]+)\/?$/
  const out = new Map()
  for (const n of epJsonLdNodes(html)) {
    const href = epSafeUrl(n.url, origin, pathRx)
    if (!href || out.has(href) || !allowed(new URL(href).pathname)) continue
    const key = pathRx.exec(new URL(href).pathname)[1]
    const title = epSanitizeField(n.title, 170)
    if (!title || epClosedRx.test(title) || (n.validThrough && Date.parse(n.validThrough) <= Date.now())) continue
    const loc = Array.isArray(n.jobLocation) ? n.jobLocation[0] : n.jobLocation
    const city = epSanitizeField(loc?.address?.addressLocality || '', 70)
    out.set(href, { id: source + ':' + key, source, company, title, city, url: href })
  }
  for (const m of String(html || '').matchAll(/<a\b[^>]{0,600}\shref=["']([^"']{1,500})["'][^>]{0,400}>([\s\S]{0,6000}?)<\/a\s*>/gi)) {
    const href = epSafeUrl(m[1], origin, pathRx)
    if (!href || out.has(href) || !allowed(new URL(href).pathname)) continue
    if (epClosedRx.test(m[2])) continue
    const key = pathRx.exec(new URL(href).pathname)[1]
    const heading = /<h[1-6]\b[^>]{0,250}>([\s\S]{1,400}?)<\/h[1-6]>/i.exec(m[2])?.[1]
    const rawParts = epPlainText(m[2], { preserveLines: true }).split('\n').map(s => s.trim()).filter(Boolean)
    const title = epSanitizeField(heading || rawParts.find(p => p.length >= 3 && !/^(مشاهده|ارسال رزومه|جزئیات|درخواست|apply|view)/i.test(p)) || '', 170)
    if (!title || epClosedRx.test(title) || title.length < 3) continue
    const city = epSanitizeField(epPlainText(m[2]).match(epCityRx)?.[0] || '', 70)
    out.set(href, { id: source + ':' + key, source, company, title, city, url: href })
    if (out.size >= 150) break
  }
  return [...out.values()]
}

// Digikala careers: /sitemap.xml + /job-positions/<id>/
function parseDigikalaSitemap(xml, origin = 'https://careers.digikala.com', allowed = () => true) {
  return epSitemapIds(xml, origin, /^\/job-positions\/(\d+)\/?$/, 200).filter(id => allowed('/job-positions/' + id + '/'))
}
function parseDigikalaDetail(html, url) {
  const src = String(html || '')
  const key = /^\/job-positions\/(\d+)\/?$/.exec(new URL(url).pathname)?.[1]
  if (!key) return null
  const h1 = /<h1\b[^>]{0,250}>([\s\S]{1,500}?)<\/h1>/i.exec(src)?.[1]
  const jsonLd = epJsonLdNodes(src)[0]
  const title = epSanitizeField(h1 || jsonLd?.title || '', 160)
  if (!title || title.length < 3 || /not found|error|خطا|صفحه پیدا|فرصت‌های شغلی|در حال بارگذاری/i.test(title) || epClosedRx.test(title)) return null
  const cityRaw = /aria-label=["']City["'][^>]*>([\s\S]{0,160}?)<\//i.exec(src)?.[1] || jsonLd?.jobLocation?.address?.addressLocality || ''
  const city = epSanitizeField(cityRaw, 65)
  return { id: 'digikala:' + key, title, city, company: 'دیجی‌کالا', source: 'digikala', url }
}

// Tapsi careers: /jobs/<id> + /sitemap.xml
function parseTapsiListing(doc, origin = 'https://careers.tapsi.ir', allowed = () => true) {
  const seen = new Set()
  for (const m of String(doc || '').matchAll(/["'](?:https:\/\/careers\.tapsi\.ir)?\/jobs\/(\d+)\/?["']/g)) {
    if (allowed('/jobs/' + m[1])) seen.add(m[1])
  }
  if (!seen.size) {
    for (const id of epSitemapIds(doc, origin, /^\/jobs\/(\d+)\/?$/, 200)) {
      if (allowed('/jobs/' + id)) seen.add(id)
    }
  }
  return [...seen]
}
function parseTapsiDetail(html, url) {
  const src = String(html || '')
  const key = /^\/jobs\/(\d+)\/?$/.exec(new URL(url).pathname)?.[1]
  if (!key) return null
  const h1 = /<h1\b[^>]{0,250}>([\s\S]{1,500}?)<\/h1>/i.exec(src)?.[1]
  const jsonLd = epJsonLdNodes(src)[0]
  const title = epSanitizeField(h1 || jsonLd?.title || '', 170)
  if (!title || title.length < 3 || /not found|error|خطا|صفحه پیدا|فرصت‌های شغلی|در حال بارگذاری/i.test(title)) return null
  if (!/ارسال رزومه|apply|درخواست همکاری|job description|شرح شغل/i.test(src) || epClosedRx.test(src)) return null
  const cityRaw = jsonLd?.jobLocation?.address?.addressLocality || epPlainText(src).match(epCityRx)?.[0] || ''
  return { id: 'tapsi:' + key, title, city: epSanitizeField(cityRaw, 65), company: 'تپسی', source: 'tapsi', url }
}

// SnappTrip HRCando-backed detail / card parser
function parseSnappTripDetail(html, url, allowed = () => true) {
  const src = String(html || '')
  const u = new URL(url)
  const keyMatch = /\/job-detail\/([0-9a-f-]{36})\/?$/i.exec(u.pathname)
  if (!keyMatch || !allowed(u.pathname)) return null
  const h1 = /<h1\b[^>]{0,250}>([\s\S]{1,500}?)<\/h1>/i.exec(src)?.[1]
  const roleInfo = /<(?:p|span|h[1-6])\b[^>]{0,250}\bclass=["'][^"']*\btext-info\b[^"']*["'][^>]{0,250}>([\s\S]{1,400}?)<\/(?:p|span|h[1-6])>/i.exec(src)?.[1]
  const jsonLd = epJsonLdNodes(src)[0]
  const title = epSanitizeField(h1 || roleInfo || jsonLd?.title || '', 170)
  if (!title || title.length < 3 || /not found|error|خطا|صفحه پیدا|فرصت‌های شغلی|در حال بارگذاری/i.test(title)) return null
  if (!/ارسال رزومه|apply now|apply for this job|درخواست همکاری/i.test(src) || epClosedRx.test(src)) return null
  const loc = /(?:location|map-pin)[\w.-]{0,55}\.svg[^>]*>[\s\S]{0,250}?<span\b[^>]*>([\s\S]{1,130}?)<\/span>/i.exec(src)?.[1] || jsonLd?.jobLocation?.address?.addressLocality || ''
  return { id: 'snapptrip:' + keyMatch[1].toLowerCase(), title, city: epSanitizeField(loc, 65), company: 'اسنپ‌تریپ', source: 'snapptrip', url: u.href }
}

// Generic Karboom employer portal parser (*.karboom.io/jobs, jobs.shilafood.co/jobs, jobs.isunco.com/jobs, etc.)
function parseKarboomPortal(cfg, html, allowed = () => true) {
  const [source, company, base, , pattern] = cfg
  const origin = new URL(base).origin
  const pathRx = new RegExp(pattern || '^/jobs/[a-z0-9]{4,16}(?:/[^/?#]+)?/?$', 'i')
  const out = new Map()
  const src = String(html || '')
  const splitter = src.includes('js-filter-item') ? /\bjs-filter-item\b/i : src.includes('js-job-card') ? /\bjs-job-card\b/i : /\bjob-position-card\b/i
  for (const card of src.split(splitter).slice(1, 101)) {
    if (epClosedRx.test(card)) continue
    const titleRaw = /<h[2-4]\b[^>]{0,250}>([\s\S]{1,400}?)<\/h[2-4]>/i.exec(card)?.[1]
    const cityRaw = /<span\b[^>]{0,250}\b(?:md-text-size|pull-right|city|location)\b[^>]{0,200}>([\s\S]{1,200}?)<\/span>/i.exec(card)?.[1] || ''
    const dataHref = /\sdata-href=["']([^"']{1,600})["']/i.exec(card)?.[1]
    const hrefRaw = dataHref || /\shref=["']((?:https:\/\/[^/"']+)?\/jobs\/[a-z0-9]{4,16}(?:\/[^"'?#]+)?\/?)["']/i.exec(card)?.[1]
    const url = epSafeUrl(hrefRaw, origin, pathRx)
    if (!url || !allowed(new URL(url).pathname)) continue
    const title = epSanitizeField(titleRaw, 170)
    if (!title || title.length < 3 || epClosedRx.test(title)) continue
    const city = epSanitizeField(cityRaw, 65)
    const key = new URL(url).pathname.replace(/\/$/, '').split('/').pop()
    out.set(url, { id: source + ':' + key, source, company, title, city, url })
  }
  for (const n of epJsonLdNodes(src)) {
    const url = epSafeUrl(n.url, origin, pathRx)
    if (!url || out.has(url) || !allowed(new URL(url).pathname)) continue
    if (n.validThrough && Date.parse(n.validThrough) <= Date.now()) continue
    const title = epSanitizeField(n.title, 170)
    if (!title || epClosedRx.test(title)) continue
    const loc = Array.isArray(n.jobLocation) ? n.jobLocation[0] : n.jobLocation
    const city = epSanitizeField(loc?.address?.addressLocality || '', 65)
    const key = new URL(url).pathname.replace(/\/$/, '').split('/').pop()
    out.set(url, { id: source + ':' + key, source, company, title, city, url })
  }
  return [...out.values()]
}

// Optional public Telegram channel web-preview parser (https://t.me/s/<channel>).
// STRICTLY disabled by default unless caller passes { enabled: true, allowedChannels: [...] }.
// Public read-only HTML preview only; strips all emails, phones, @handles, and invite links.
const epTgHireRx = /(?:استخدام|دعوت به همکاری|موقعیت شغلی|فرصت شغلی|جذب نیرو|نیازمند|we['’]?re hiring|\bhiring\b|#استخدام|#job\b|#hiring\b)/i
const epTgRejectRx = /(?:جویای کار|آماده همکاری|رزومه خودم|فروش اکانت|فروش ویلا|اجاره|وام|وبینار|دوره آموزشی|کارگاه|مسابقه|تکمیل ظرفیت|منقضی|بسته شده|closed|expired)/i

function parseTelegramJobPost(blockHtml, channel, { source } = {}) {
  const ch = String(channel || '').replace(/^@/, '').trim().toLowerCase()
  if (!/^[a-z0-9_]{4,64}$/.test(ch)) return null
  const src = String(blockHtml || '')
  const postAttr = /data-post=["']([a-z0-9_]{4,64})\/([1-9]\d{0,12})["']/i.exec(src)
  if (!postAttr || postAttr[1].toLowerCase() !== ch) return null
  const msgId = postAttr[2]
  const timeMatch = /<time\b[^>]{0,180}\bdatetime=["']([^"']{10,40})["']/i.exec(src)
  const rawDate = timeMatch?.[1]
  const posted = rawDate && Number.isFinite(Date.parse(rawDate)) ? new Date(Date.parse(rawDate)).toISOString() : null
  const textMatch = /<div\b[^>]{0,250}\bclass=["'][^"']*\btgme_widget_message_text\b[^"']*["'][^>]*>([\s\S]{1,12000}?)<\/div\s*>/i.exec(src)
  if (!textMatch) return null
  const lines = epPlainText(textMatch[1], { preserveLines: true }).split('\n').map(l => l.trim()).filter(Boolean)
  const joined = lines.join(' ')
  if (!joined || !epTgHireRx.test(joined) || epTgRejectRx.test(joined)) return null
  const cleanLine = l => l.replace(/#\S+/g, '').replace(/@[a-z0-9_]{4,}/gi, '').replace(/https?:\/\/\S+/gi, '').replace(/t\.me\/\S+/gi, '').replace(/^[\s\-–•*▪▸🔹🔸✅📌💼]+/, '').replace(/\s+/g, ' ').trim()
  let title = '', company = '', city = ''
  for (const line of lines.slice(0, 14)) {
    const tHit = /^(?:عنوان(?:\s*شغلی)?|موقعیت(?:\s*شغلی)?|شغل|position|role|title)\s*[:：-]\s*(.+)$/i.exec(line)
    if (tHit && !title) { title = epSanitizeField(cleanLine(tHit[1]), 160); continue }
    const cHit = /^(?:شرکت|سازمان|کارفرما|company|employer)\s*[:：-]\s*(.+)$/i.exec(line)
    if (cHit && !company) { company = epSanitizeField(cleanLine(cHit[1]), 100); continue }
    const lHit = /^(?:شهر|موقعیت مکانی|محل کار|location|city)\s*[:：-]\s*(.+)$/i.exec(line)
    if (lHit && !city) { city = epSanitizeField(cleanLine(lHit[1]), 65); continue }
  }
  if (!title) {
    const candidateLine = lines.map(cleanLine).find(l => l.length >= 6 && l.length <= 130 && !/^(?:شرح|مهارت|شرایط|مزایا|ارسال|نحوه|تماس)/.test(l))
    if (candidateLine) title = epSanitizeField(candidateLine.replace(/^(?:استخدام|جذب)\s+/, ''), 160)
  }
  if (!title || title.length < 4) return null
  if (!city) city = epSanitizeField(joined.match(epCityRx)?.[0] || '', 65)
  const url = 'https://t.me/' + ch + '/' + msgId
  const srcKey = source || ('tg_' + ch)
  return {
    id: srcKey + ':' + epHash(url),
    source: srcKey,
    title,
    company: company || ('کانال عمومی · ' + ch),
    city,
    url,
    posted,
    expires: null,
    basis: 'telegram-public',
    skills: [],
    employerDisclosed: Boolean(company)
  }
}

function parseTelegramChannelPreview(html, channel, opts = {}) {
  if (opts?.enabled !== true) return []
  const ch = String(channel || '').replace(/^@/, '').trim().toLowerCase()
  const allow = Array.isArray(opts.allowedChannels) ? opts.allowedChannels.map(x => String(x || '').replace(/^@/, '').toLowerCase()) : []
  if (!/^[a-z0-9_]{4,64}$/.test(ch) || (allow.length && !allow.includes(ch))) return []
  const src = String(html || '')
  const out = new Map()
  const blocks = src.split(/(?=<div\b[^>]{0,250}\bclass=["'][^"']*\btgme_widget_message_wrap\b)/i).slice(1, 51)
  for (const block of blocks) {
    const item = parseTelegramJobPost(block, ch, opts)
    if (item && !out.has(item.url)) out.set(item.url, item)
    if (out.size >= 30) break
  }
  return [...out.values()]
}

export {
  publisherMore, publisherLinks, publisherCards, publisherDetail, publisherRenderCycle, publisherRenderedCards,
  parseSnappGroup, parseSnappFood, parseDigikalaSitemap, parseDigikalaDetail,
  parseTapsiListing, parseTapsiDetail, parseSnappTripDetail, parseKarboomPortal,
  parseTelegramJobPost, parseTelegramChannelPreview
}
