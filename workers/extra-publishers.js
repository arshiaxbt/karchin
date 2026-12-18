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
  const samples = groups?.find?.(g=>g.selector === '.border-bottom')?.results
  const cards = new Map()
  if (!Array.isArray(samples)) return []
  for (const sample of samples.slice(0,90)) {
    if (!(sample?.height>0 && sample?.width>0) || typeof sample.html !== 'string' || sample.html.length>30000) continue
    const html = sample.html
    if (/تکمیل ظرفیت|بسته شده|منقضی|غیرفعال|لغو استخدام|disabled\b|no longer accepting/i.test(html)) continue
    const headings = [...html.matchAll(/<(?:p|span|h[1-6])\b[^>]*class=["'][^"']*\btext-info\b[^"']*["'][^>]*>([\s\S]{1,450}?)<\/(?:p|span|h[1-6])>/ig)]
    if (headings.length !== 1) continue
    const actions = [...html.matchAll(/<(button|a)\b[^>]*>([\s\S]{1,600}?)<\/\1>/gi)]
    if (!actions.some(m=>/ارسال رزومه|درخواست همکاری|درخواست شغل|درخواست استخدام|درخواست این موقعیت|ثبت درخواست|مشاهده و درخواست|apply\b/i.test(publisherText(m[2])))) continue
    const title = dep.roleText(publisherText(headings[0][1]))
    const company = dep.roleText(row.name,110)
    const raw = /(?:location|map-pin)\.svg[^>]*>[\s\S]{0,250}?<span\b[^>]*>([\s\S]{1,130}?)<\/span>/i.exec(html)?.[1]
    const city = dep.roleText(publisherText(raw),70)
    if (!title || !company || !city || !dep.validTitle(title)) continue
    const id = row.source+':card:'+dep.hash([company,title,city].join('|'))
    const target = [title,city].map(v=>encodeURIComponent(v).replace(/-/g,'%2D')).join(',')
    cards.set(id,{id,source:row.source,title,company,city,url:row.url+'#:~:text='+target,
      basis:'employer-board',skills:[],posted:null,expires:null})
  }
  return [...cards.values()].slice(0,40)
}

async function publisherRenderCycle(env,ts,dep) {
  if (env.KC_RENDER_FREE !== 'free-v1' || typeof env.KC_BROWSER?.quickAction !== 'function') return
  const db = env.DB
  const since = hours=>new Date(Date.parse(ts)-hours*3600000).toISOString()
  const pending = await db.prepare("SELECT r.*,m.ts AS rendered FROM registry r LEFT JOIN monitor m ON m.id='render:'||r.id WHERE r.method='cando' AND r.status IN ('validated','no_links','no_valid_posting','failed','queued','pending') AND (m.ts IS NULL OR m.ts<?) ORDER BY m.ts, r.id").bind(since(23)).all()
  const row = pending.results.find(r=>r.url && dep.approved.get(r.id)===r.url)
  if (!row) return
  const key = 'render:'+row.id
  let stage = 'robots', status = 0
  try {
    const url = new URL(row.url)
    if (url.protocol!=='https:' || url.username || url.password || url.search || url.hash) return
    await dep.permitted(url.origin,[url.pathname])
    // The rolling hourly window per employer and the global cap are reserved
    // atomically before making the request. Failures also consume their slot.
    const lock = await db.prepare("INSERT OR IGNORE INTO monitor(id,data,ts) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM monitor WHERE id=? AND ts>=?) AND (SELECT count(*) FROM monitor WHERE id LIKE 'render:%' AND ts>=?)<40 AND (SELECT count(*) FROM monitor WHERE id GLOB 'render-slot:*' AND ts>=?)<40")
      .bind('render-slot:'+ts,'{}',ts,key,since(23),since(24),since(24)).run()
    if (!lock.meta?.changes) return
    await dep.monitor(env,key,{stage:'reserved'},ts)
    await db.prepare("DELETE FROM monitor WHERE id GLOB 'render-slot:*' AND ts<?").bind(since(25)).run()
    stage = 'browser'
    const response = await env.KC_BROWSER.quickAction('scrape',{
      url:url.href, elements:[{selector:'.border-bottom'},{selector:'.text-info'}],
      gotoOptions:{waitUntil:'networkidle2',timeout:7000},
      waitForTimeout:2400,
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
    } else if (typeof response?.json==='function') data=await response.json()
    stage = 'verify'
    const cards=publisherRenderedCards(row,data,dep)
    const groups = Array.isArray(data)?data:data?.result
    const code = {stage,status,count:cards.length,groups:groups?.[0]?.results?.length??0,
      headings:groups?.[1]?.results?.length??0,
      titled:groups?.[0]?.results?.filter(x=>/\btext-info\b/.test(x.html)).length??0,
      located:groups?.[0]?.results?.filter(x=>/location\.svg|map-pin\.svg/.test(x.html)).length??0,
      actions:groups?.[0]?.results?.filter(x=>/ارسال رزومه|درخواست|apply/i.test(x.html)).length??0}
    await dep.monitor(env,key,code,ts)
    if (!cards.length) return
    const active=await db.prepare("SELECT 1 AS ok FROM registry WHERE id=? AND url=? AND source=? AND method='cando' AND status NOT IN ('access_blocked','restricted','needs_review','not_postings','duplicate')").bind(row.id,row.url,row.source).first()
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

export { publisherLinks, publisherCards, publisherDetail, publisherRenderCycle, publisherRenderedCards }
