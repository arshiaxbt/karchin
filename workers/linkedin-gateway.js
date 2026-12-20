const careerJson = r => /^application\/json(?:;\s*charset=utf-8)?$/i.test(r.headers.get('content-type') || '')
async function readCareerJson(r, max, sparql=false) {
  if (!r.body || !(careerJson(r)||(sparql&&/^application\/sparql-results\+json(?:;|$)/i.test(r.headers.get('content-type')||''))) || Number(r.headers.get('content-length')) > max) throw Error()
  const reader = r.body.getReader()
  const bytes = new Uint8Array(max)
  let n = 0
  try {
    for (;;) {
      const {done, value} = await reader.read()
      if (done) break
      if (n + value.length > max) throw Error()
      bytes.set(value, n)
      n += value.length
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal:true }).decode(bytes.subarray(0,n)))
}

// Look up only exact, unambiguous current identifiers. No profile page or
// user-supplied URL is fetched. Keep occupations separate from employment.
function careerQuery(id) {
  if(typeof id!=='string'||!/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]{0,119}$/u.test(id))throw Error()
  const key=JSON.stringify(id)
  return `SELECT DISTINCT ?person ?kind ?itemLabel ?roleLabel ?start ?end WHERE {
    ?person wdt:P6634 ${key} ; wdt:P31 wd:Q5 ; p:P6634 ?link .
    ?link ps:P6634 ${key} ; a wikibase:BestRank .
    FILTER NOT EXISTS { ?link pq:P582 ?ended }
    FILTER NOT EXISTS { ?other wdt:P6634 ${key} FILTER(?other != ?person) }
    VALUES (?prop ?claim ?kind) {
      (p:P108 ps:P108 "employer")
      (p:P39 ps:P39 "position")
      (p:P106 ps:P106 "occupation")
    }
    ?person ?prop ?statement .
    ?statement a wikibase:BestRank ; ?claim ?item .
    OPTIONAL { ?statement pq:P39 ?role }
    OPTIONAL { ?statement pq:P580 ?start }
    OPTIONAL { ?statement pq:P582 ?end }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "fa,en". }
  } ORDER BY DESC(?start) LIMIT 40`
}

function careerHistory(rows) {
  if(!Array.isArray(rows)||rows.length>40)throw Error()
  if(!rows.length)return null
  const person=rows[0].person?.value
  const qid=/^https?:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d*)$/.exec(person)?.[1]
  if(!qid||rows.some(r=>r.person?.value!==person))return null
  const label=field=>{
    const v=field?.value
    if(!['fa','en'].includes(field?.['xml:lang'])||typeof v!=='string'||v.length>150||
      !/^[\p{L}\p{M}\p{N}\u200c +#.,،()&'’–_-]+$/u.test(v)||/^Q\d+$/.test(v))return ''
    return v.trim()
  }
  const year=field=>field && /^(19\d\d|20\d\d)-/.exec(field.value)?.[1]
  const entries=new Set(), occupations=new Set()
  let hasPosition=false
  for(const row of rows){
    const value=label(row.itemLabel),kind=row.kind?.value
    if(!value)continue
    if(kind==='occupation'){occupations.add(value);continue}
    if(kind!=='position'&&kind!=='employer')continue
    const start=year(row.start),end=year(row.end)
    if((row.start&&!start)||(row.end&&!end)||(start&&end&&end<start))continue
    const role=kind==='employer'?label(row.roleLabel):value
    if(role)hasPosition=true
    entries.add([role&&'سمت '+role,kind==='employer'&&'کارفرما '+value,
      start&&'از '+start,end&&'تا '+end].filter(Boolean).join(' | '))
  }
  // An employer alone is not a job title. Never attach occupations to
  // particular employers or interpret an absent end date as "present".
  if(!entries.size||(!hasPosition&&!occupations.size))return null
  const lines=[...entries]
  if(occupations.size)lines.push('حوزه‌های شغلی ثبت‌شده '+[...occupations].join('، '))
  return {qid,text:lines.join('\n')}
}

async function handlePublicCareer(request,env) {
  const reply=(status,data={})=>Response.json(data,{status,headers:{
    'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'
  }})
  if(request.method!=='POST')return reply(405)
  const url=new URL(request.url)
  if(url.search||request.headers.get('origin')!==url.origin||
    ![null,'same-origin'].includes(request.headers.get('sec-fetch-site')))return reply(403)
  if(!careerJson(request))return reply(415)
  let query
  try{
    const body=await readCareerJson(request,1024)
    if(body?.consent!=='self-wikidata-v1'||Object.keys(body).length!==2)return reply(400)
    query=careerQuery(body.id)
  }catch{return reply(400)}
  const ctrl=new AbortController(),stop=()=>ctrl.abort()
  const timer=setTimeout(stop,15000)
  request.signal.addEventListener('abort',stop,{once:true})
  try{
    const limit=await env.KC_AI_LIMIT?.limit({key:'wikidata:'+(request.headers.get('cf-connecting-ip')||'anonymous')})
    if(!limit)return reply(503)
    if(!limit.success)return reply(429)
    if(request.signal.aborted||ctrl.signal.aborted)return reply(408)
    const result=await fetch('https://query.wikidata.org/sparql',{
      method:'POST',redirect:'manual',signal:ctrl.signal,
      headers:{'User-Agent':'Karchin/1.0 (https://github.com/arshiaxbt/karchin)',
        Accept:'application/sparql-results+json','Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({query,format:'json'}).toString()
    })
    if(!result.ok||result.redirected){await result.body?.cancel();return reply(result.status===429?429:503)}
    const data=await readCareerJson(result,65536,true)
    const history=careerHistory(data.results?.bindings)
    return history?reply(200,history):reply(404)
  }catch{return reply(ctrl.signal.aborted?504:503)}
  finally{clearTimeout(timer);request.signal.removeEventListener('abort',stop)}
}

// This endpoint is inert without an explicitly approved private Service Binding.
// Neither the request nor the response may select the destination or supply a URL.
async function handleLinkedIn(request, env = {}) {
  const respond = (status, body = {}) => Response.json(body, { status, headers: {
    'Cache-Control': 'no-store, private', 'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin'
  } })
  const provider = env.KC_LINKEDIN_PROVIDER
  const key = env.KC_LINKEDIN_KEY
  if (env.KC_LINKEDIN_APPROVAL !== 'licensed-ir-v1' ||
      typeof provider !== 'string' || !/^[\p{L}\p{M}\p{N} .،,()_-]{3,100}$/u.test(provider) || !provider.trim() ||
      typeof key !== 'string' || !/^[\x21-\x7e]{32,256}$/.test(key) ||
      typeof env.KC_LINKEDIN_SERVICE?.fetch !== 'function' ||
      typeof env.KC_LINKEDIN_LIMIT?.limit !== 'function') return respond(404)

  const url = new URL(request.url)
  if (url.protocol !== 'https:' || url.pathname !== '/api/linkedin' || url.search) return respond(400)
  if (request.method === 'GET') return respond(200, { provider })
  if (request.method !== 'POST') return respond(405)
  if (request.headers.get('origin') !== url.origin ||
      (request.headers.has('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin')) return respond(403)
  if (!careerJson(request)) return respond(415)

  let input
  try { input = await readCareerJson(request, 1536) } catch { return respond(400) }
  if (input?.consent !== 'self-summary-v1' || input.provider !== provider) return respond(403)
  const id = input.id
  if (Object.keys(input).length !== 3 || typeof id !== 'string' ||
      !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]{0,119}$/u.test(id)) return respond(400)

  // Do not forward visitor IPs, browser credentials, incoming headers or full URLs.
  const ctrl = new AbortController()
  const stop = () => ctrl.abort()
  if (request.signal.aborted) return respond(408)
  request.signal.addEventListener('abort', stop, {once:true})
  const timer = setTimeout(stop, 8500)
  try {
    const limit = await env.KC_LINKEDIN_LIMIT.limit({key:request.headers.get('cf-connecting-ip') || 'anonymous'})
    if (!limit.success) return respond(429)
    if (ctrl.signal.aborted) return respond(504)
    const reply = await env.KC_LINKEDIN_SERVICE.fetch('https://adapter.invalid/v1/linkedin/summary', {
      method:'POST', redirect:'error', signal:ctrl.signal,
      headers:{Authorization:'Bearer ' + key, 'Content-Type':'application/json', 'Cache-Control':'no-store'},
      body:JSON.stringify({id, consent:input.consent, provider})
    })
    if (reply.status === 404 || reply.status === 403) return respond(422)
    if (reply.status !== 200 || reply.redirected) return respond(502)
    const data = await readCareerJson(reply, 24576)
    if (ctrl.signal.aborted) return respond(504)
    if (data?.id !== id || data.permitted !== true || !Array.isArray(data.positions) ||
        data.positions.length > 15 || !Array.isArray(data.skills) || data.skills.length > 50) return respond(502)
    // Emit only short occupation/skill labels and dates. Never relay raw provider text.
    const term = value => {
      if (typeof value !== 'string' || !value.trim() || value.length > 100 ||
          !/^[\p{L}\p{M}\p{N}\u200c +#.,،()&_-]+$/u.test(value) ||
          value.replace(/[^\p{N}]/gu,'').length >= 7 ||
          /\b(?:www\.|[a-z0-9-]+\.(?:ir|com|org|io|co|app|dev|me|ai|edu|gov)\b)/i.test(value)) throw Error()
      return value.trim()
    }
    const date = value => {
      if (value == null || value === '') return ''
      if (typeof value !== 'string' || !/^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(value)) throw Error()
      return value
    }
    const positions = data.positions.map(p => {
      const start = date(p.start), end = p.end === 'present' ? 'present' : date(p.end)
      if (start && end && end !== 'present' && (end.length === 4 ? end + '-12' : end) < start) throw Error()
      return {title:term(p.title), start, end}
    })
    const skills = [...new Set(data.skills.map(term))]
    if (!positions.length && !skills.length) return respond(422)
    return respond(200, {positions, skills})
  } catch {
    return respond(ctrl.signal.aborted ? 504 : 502)
  } finally {
    clearTimeout(timer)
    request.signal.removeEventListener('abort', stop)
  }
}

// Offline mapping example for the separately deployed private service. Never
// called by the public HTTP handler. Permission must be checked independently.
function mapCoreEmployee(record, id) {
  if (!id || record?.is_deleted !== 0 || record.professional_network_canonical_shorthand_name !== id ||
      !Array.isArray(record.experience)) throw Error('Unusable or ambiguous record')
  const date = (year, month) => {
    if (!Number.isInteger(year) || year < 1900 || year > 2099) return ''
    return String(year) + (Number.isInteger(month) && month >= 1 && month <= 12 ? '-' + String(month).padStart(2,'0') : '')
  }
  const positions = record.experience
    .filter(x => typeof x?.position_title === 'string' && x.position_title.trim())
    .sort((a,b) => (a.order_in_profile ?? Infinity) - (b.order_in_profile ?? Infinity))
    .slice(0,15)
    .map(x => ({
      title:x.position_title.trim(), start:date(x.date_from_year, x.date_from_month),
      end:x.active_experience === 1 ? 'present' : date(x.date_to_year, x.date_to_month)
    }))
  // Inferred and historical skills are not evidence of current proficiency.
  return { id, positions, skills:[] }
}

export { handlePublicCareer, careerHistory, handleLinkedIn, mapCoreEmployee }
