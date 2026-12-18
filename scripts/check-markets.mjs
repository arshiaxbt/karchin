// Temporary, single public metadata reachability check. No listing content logged.
if (process.argv[2] !== '--public-metadata') throw Error('explicit public metadata check required')
const op = 'jobinja'
const stats = {op, calls:0}
async function request(payload) {
  if (stats.calls++) throw Error('unexpected repeat')
  const response = await fetch('https://mcp.mcpfarsi.ir/mcp/free', {
    method:'POST', redirect:'manual', signal:AbortSignal.timeout(24000),
    headers:{'User-Agent':'KarchinBot/1.0 (public job metadata)','Accept':'application/json, text/event-stream','Content-Type':'application/json','MCP-Protocol-Version':'2025-06-18'},
    body:JSON.stringify(payload)
  })
  stats.status=response.status
  stats.sse=response.headers.get('content-type')?.includes('text/event-stream') === true
  if (!response.ok) {await response.body?.cancel(); throw Error('http')}
  let size=0,text=''
  const decoder = new TextDecoder()
  for await (const chunk of response.body) {
    if ((size+=chunk.length)>300000) throw Error('oversize')
    text += decoder.decode(chunk,{stream:true})
  }
  text += decoder.decode()
  stats.bytes=size
  stats.rpcError=/"error"\s*:/.test(text)
  stats.sessionRequired=/session id|not initialized/i.test(text)
  stats.hasItems=/"(?:jobs|results)\\?"\s*:/.test(text)
  stats.wrapped=/"content"\s*:/.test(text)
  return text
}
try {
  const cards = await marketGuest(op,{request})
  stats.cards=cards.length
} catch (error) {
  stats.reason = /^(?:market_structure|oversize|http)$/.test(error.message)?error.message:'unavailable'
}
console.log('market-guest-probe',JSON.stringify(stats))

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

function marketFreelance(projects) {
  const rows = new Map()
  if (!Array.isArray(projects)) throw Error('market_structure')
  for (const job of projects.slice(0,50)) {
    const title = marketLabel(job?.title)
    if (!title || job.is_expired || typeof job.url !== 'string' || job.url.length > 1500) continue
    let slug
    try { slug = decodeURIComponent(job.url) } catch { continue }
    const match = /^[\p{L}\p{N}\p{M}._\u200c-]{1,230}-([a-z0-9]{6,40})$/iu.exec(slug)
    if (!match || !marketLabel(slug,275)) continue
    rows.set(match[1], {
      title, company: '', city: marketLabel(job.city,80),
      url: 'https://www.karlancer.com/projects/' + encodeURIComponent(slug),
      posted: marketDate(job.published_at), expires: marketDate(job.hire_deadline),
      ...(job.is_onsite === true ? {mode:'onsite'} : {}),
      skills: marketNames(job.skills, x => x?.name)
    })
  }
  return [...rows.values()]
}

// An optional public, keyless, read-only MCP route with pre-verified schemas.
// One request only. No untrusted arguments, private input, account credentials
// or profile data. The scheduler separately enforces eligibility and budget.
async function marketGuest(source, { request }) {
  const operation = new Map([
    ['jobinja', ['iran-jobs', 'job_jobinja_search_jobs', {sort:'newest'}]],
    ['irantalent', ['irantalent', 'it_search_jobs', {}]],
    ['karlancer', ['karlancer', 'kl_projects', {order:'newest'}]]
  ]).get(source)
  if (!operation) throw Error('market_source')
  const [server,tool,args] = operation
  const raw = await request({
    jsonrpc:'2.0', id:1, method:'tools/call',
    params:{name:'call_tool',arguments:{server,tool,arguments:args}}
  })
  if (typeof raw !== 'string' || raw.length > 300000) throw Error('market_structure')
  let result
  try {
    const body = raw.trim()
    const messages = body.startsWith('{') ? [body] : body.split(/\r?\n\r?\n/).slice(0,20)
      .map(event => event.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n'))
    for (const msg of messages) {
      if (!msg || msg === '[DONE]') continue
      const packet = JSON.parse(msg)
      if (packet.jsonrpc !== '2.0' || packet.id !== 1) continue
      if (packet.error || packet.result?.isError) break
      let value = packet.result
      for (let i=0; i<5; i++) {
        if (typeof value === 'string') value = JSON.parse(value)
        else if (value?.error || value?.isError) break
        else if (value?.jobs || value?.results) { result = value; break }
        else value = value?.structuredContent ?? value?.content?.[0]?.text ?? value?.result
      }
      break
    }
  } catch { throw Error('market_structure') }
  if (source === 'karlancer') {
    const prefix = 'https://www.karlancer.com/projects/'
    if (!Array.isArray(result?.results)) throw Error('market_structure')
    return marketFreelance(result.results.slice(0,50).filter(p=>typeof p?.url==='string' && p.url.startsWith(prefix))
      .map(p=>({title:p.title,url:p.url.slice(prefix.length),city:p.city,is_onsite:p.onsite,
        skills: Array.isArray(p.skills) ? p.skills.slice(0,40).map(name=>({name})) : []})))
  }
  if (!Array.isArray(result?.jobs)) throw Error('market_structure')
  const rows = new Map(), talent = source === 'irantalent'
  for (const item of result.jobs.slice(0,40)) {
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


async function read(url,limit=1000000,partial=false,hops=0){
 const r=await fetch(url,{headers:{'User-Agent':'KarchinBot/1.0 (public job metadata)'},redirect:'manual',signal:AbortSignal.timeout(12000)});
 if(!r.ok){await r.body?.cancel();if(hops<2&&[301,302,307,308].includes(r.status)&&r.headers.has('location')){const from=new URL(url),to=new URL(r.headers.get('location'),from);if(to.origin===from.origin&&!to.username&&!to.password&&!to.search&&!to.hash&&to.pathname.replace(/\/$/,'')===from.pathname.replace(/\/$/,'')&&to.pathname!==from.pathname)return read(to.href,limit,partial,hops+1);}return {status:r.status,text:''}}
 const dec=new TextDecoder();let text='',size=0;
 for await(const chunk of r.body){if((size+=chunk.length)>limit){if(partial)break;throw Error('oversize');}text+=dec.decode(chunk,{stream:true})}
 return {status:r.status,text:text+dec.decode(),etag:r.headers.get('etag'),modified:r.headers.get('last-modified')};
}
function matches(rule,path){
 const end=rule.endsWith('$');
 const strs=(end?rule.slice(0,-1):rule).split('*');
 if(!path.startsWith(strs[0]))return false;
 if(strs.length===1)return !end||strs[0]===path;
 let i=strs[0].length;
 for(let j=1;j<strs.length;j++){
 const s=strs[j];
 if(end&&j===strs.length-1)return path.slice(i).endsWith(s);
 const p=path.indexOf(s,i);if(p<0)return false;i=p+s.length;
 }
 return true;
}
async function permitted(origin,paths){
 const r=await read(origin+'/robots.txt',512000);
 if([404,410].includes(r.status))return ()=>true;
 if(r.status!==200)throw Error('robots_'+r.status);
 const denied=[];let match=false,seen=false;
 for(const line of r.text.split(/\r?\n/)){
 const x=/^\s*([\w-]+)\s*:\s*([^#\s]*)/.exec(line);
 if(!x)continue;
 const key=x[1].toLowerCase(),rule=x[2].toLowerCase();
 if(key==='user-agent'){if(seen)match=false;seen=false;match ||= rule==='*'||rule==='karchinbot';continue}
 if(!match)continue;seen=true;
 if(key==='crawl-delay'&&Number(rule)>0){
 throw Error('crawl_delay');
 }
 if(key==='disallow'&&rule){
 denied.push(rule);if(paths.some(path=>matches(rule,path.toLowerCase())))throw Error('robots_denied');
 }
 }
 return path=>!denied.some(r=>matches(r,path.toLowerCase()));
}

for (const [origin, path] of [['https://www.karlancer.com','/search'], ['https://jobinja.ir','/jobs']]) {
  const stat={origin}
  try {
    await permitted(origin,[path])
    const {status,text}=await read(origin+path,1500000,true)
    stat.status=status
    if(status===200)Object.assign(stat,{
      bytes:new TextEncoder().encode(text).length,
      projectLinks:(text.match(/<a\b[^>]*href=["'][^"']*\/projects\//gi)||[]).length,
      anyProjects:(text.match(/\/projects\//g)||[]).length,
      nextData:/__NEXT_DATA__/.test(text),
      nuxt:/__NUXT/.test(text),
      listItem:/c-jobListView__item/.test(text),
      titleLink:/c-jobListView__titleLink/.test(text),
      jobLinks:(text.match(/\/companies\/[^/"' ]+\/jobs\//gi)||[]).length,
      captcha:/captcha/i.test(text),
      challenge:/cloudflare|challenge-platform/i.test(text)
    })
  }catch(error){stat.reason=/^(robots_[a-z0-9_]+|crawl_delay|oversize)$/.test(error.message)?error.message:'unavailable'}
  console.log('market-html-probe',JSON.stringify(stat))
}
