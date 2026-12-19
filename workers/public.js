const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const equal=(a,b)=>a.length===b.length&&crypto.subtle.timingSafeEqual(enc.encode(a),enc.encode(b));
const cookieName='__Host-karchin-admin';
const age=12*60*60;
const common={
 'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive',
 'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Permissions-Policy':'camera=(), microphone=(), geolocation=()',
 'Content-Security-Policy':"default-src 'none';base-uri 'none';frame-ancestors 'none';form-action 'self';style-src 'unsafe-inline' https://fonts.googleapis.com;font-src https://fonts.gstatic.com;script-src 'self' 'unsafe-inline';worker-src 'self' blob:;connect-src 'self';img-src 'self' data:"
};
const respond=(body,status=200,extra={})=>new Response(body,{status,headers:{...common,'Content-Type':'text/html; charset=utf-8',...extra}});
const redirect=(value,seconds)=>respond(null,303,{Location:'/admin','Set-Cookie':cookieName+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+seconds});
const sign=async(secret,expires)=>{
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',key,enc.encode('kc-admin-v1:'+expires)));
};
async function authorized(req,secret){
 const m=/(?:^|;\s*)__Host-karchin-admin=(\d{10})\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('cookie')||'');
 if(!m||Number(m[1])*1000<=Date.now())return false;
 return equal(m[2],await sign(secret,m[1]))
}

const safe=(v,max)=>typeof v==='string'?v.replace(/[\u0000-\u001F\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,max):'';
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const validSource=s=>!!s&&/^[a-z0-9_-]{1,80}$/i.test(s.source)&&/^(?:[a-z0-9-]+\.)+[a-z]{2,30}$/i.test(s.hostname);

const normalizeJob=v=>String(v).normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[أإآ]/g,'ا').replace(/[^\p{L}\p{N}+#]/gu,'');
function publicSalary(value){
 if(!value||!['IRT','IRR','USD','EUR'].includes(value.currency))return null;
 const valid=x=>Number.isFinite(x)&&x>0&&x<=1e15?x:null;
 const min=valid(value.min),max=valid(value.max);
 if(!min&&!max||min&&max&&min>max)return null;
 return {min,max,currency:value.currency,period:['month','year','day','hour','week'].includes(value.period)?value.period:null}
}
function healthSummary(v){
 if(!v||!Array.isArray(v.alerts))return null;
 const limit=x=>Number.isFinite(x)?x:null;
 const c=v.coverage,groups=a=>Array.isArray(a)?a.slice(0,500).map(g=>({name:safe(g.name,100),total:limit(g.total),firstSeen:limit(g.firstSeen),published:limit(g.published),publicationUnknown:limit(g.publicationUnknown)})):[];
 const coverage=c&&c.windowHours===24?{
  asOf:iso(c.asOf),byCity:groups(c.byCity),byField:groups(c.byField),bySource:groups(c.bySource),
  ...Object.fromEntries(['total','firstSeen','published','publicationUnknown','knownDeadline','checked','direct','board','attributed','detailCorroborated','explicitApplication'].map(k=>[k,limit(c[k])])),
  sourcePolicies:Object.fromEntries(['registered','supplemental','held','limited','bulkGrantsVerified','review','restricted'].map(k=>[k,limit(c.sourcePolicies?.[k])]))
 }:null;
 return {coverage,status:['ok','warning','critical'].includes(v.status)?v.status:'unknown',heartbeatAt:iso(v.heartbeatAt),backupAt:iso(v.backupAt),lastSelfTestAt:iso(v.lastSelfTestAt),
 feeds:Array.isArray(v.feeds)?v.feeds.slice(0,400).map(f=>({source:safe(f.source,80),lastFailure:iso(f.lastFailure),recoveredAt:iso(f.recoveredAt),dueAt:iso(f.dueAt)})):[],
 alerts:v.alerts.slice(0,250).map(a=>({code:safe(a?.code,45),source:safe(a?.source,90),severity:a?.severity==='critical'?'critical':'warning',value:limit(a?.value),threshold:limit(a?.threshold)}))}
}
// Only verified, immutable PDF.js 4.10.38 files are served. Requests contain no file, document URL or referrer.
const pdfHashes={
 '/assets/pdf.min.mjs':'J/wqBXoA+SpDNK0G4X29clmRKVTp+392QAvMpf0ZCpw=',
 '/assets/pdf.worker.min.mjs':'G6oYRMicgKWyeXyRbnWrKSVL5G2OnLU8tjZNeq2EvjY='
};
async function readBoundedBytes(msg,max,requireBody=false){
 const cl=msg.headers.get('content-length');
 if(cl!==null&&(!/^\d+$/.test(cl.trim())||Number(cl)>max))throw Error('size');
 const reader=msg.body?.getReader();
 if(!reader){if(requireBody)throw Error('empty');return new Uint8Array(0)}
 const chunks=[];let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(!value?.byteLength)continue;
   total+=value.byteLength;
   if(total>max){reader.cancel().catch(()=>{});throw Error('size')}
   chunks.push(value);
  }
 }finally{reader.releaseLock()}
 if(requireBody&&total===0)throw Error('empty');
 const out=new Uint8Array(total);let offset=0;
 for(const c of chunks){out.set(c,offset);offset+=c.byteLength}
 return out;
}
/* KARCHIN_PDF_LICENSE */
// Read only the two compile-time pins. Every cold read is rechecked before execution.
async function pdfModule(origin,pathname,ctx,method,db){
 const key=new Request(origin+pathname+'?v=4.10.38.d1');
 const cache=typeof caches==='undefined'?null:caches.default;
 const headOnly=r=>method==='HEAD'?new Response(null,{headers:r.headers}):r;
 try{const hit=await cache?.match(key);if(hit)return headOnly(hit)}catch{}
 const file=pathname.split('/').pop();
 const size=file==='pdf.min.mjs'?352645:1375838;
 const status=[];
 async function verified(bytes,source){
  if(bytes.byteLength!==size)throw Error();
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  if(btoa(String.fromCharCode(...new Uint8Array(hash)))!==pdfHashes[pathname])throw Error();
  const response=new Response(bytes,{headers:{'Content-Type':'text/javascript; charset=utf-8','X-PDF-Source':source,'X-Content-Type-Options':'nosniff','Cache-Control':source==='d1'?'public, max-age=2592000, s-maxage=31536000, immutable':'public, max-age=300','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none';script-src 'self';connect-src 'self'"}});
  if(cache&&ctx)ctx.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return headOnly(response)
 }
 try{
  const {results}=await db.prepare('SELECT part,payload FROM kc_pdf_assets WHERE asset=? AND digest=? ORDER BY part').bind(file,pdfHashes[pathname]).all();
  if(results.length!==Math.ceil(size/98304))throw Error();
  const bytes=new Uint8Array(size);
  for(let i=0;i<results.length;i++){
   const {part,payload}=results[i],offset=98304*i,remaining=Math.min(98304,size-offset);
   if(part!==i||typeof payload!=='string'||payload.length!==4*Math.ceil(remaining/3))throw Error();
   if(typeof Uint8Array.fromBase64==='function')bytes.set(Uint8Array.fromBase64(payload),offset);
   else{
    const chunk=atob(payload);
    if(chunk.length!==remaining)throw Error();
    for(let p=0;p<remaining;p++)bytes[offset+p]=chunk.charCodeAt(p)
   }
  }
  return await verified(bytes,'d1')
 }catch{status.push('local-unavailable')}
 for(const base of ['https://cdn.jsdelivr.net/npm/','https://unpkg.com/','https://cdnjs.cloudflare.com/ajax/libs/pdf.js/']){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),7500);
  let stage='response';
  try{
   const url=base+(base.includes('cdnjs.cloudflare.com')?'4.10.38/':'pdfjs-dist@4.10.38/build/')+file;
   const r=await fetch(url,{redirect:'manual',signal:ctrl.signal});
   stage=String(r.status);
   const cl=r.headers.get('Content-Length');
   if(!r.ok||(cl!==null&&(!/^\d+$/.test(cl.trim())||Number(cl)>1800000))){status.push(stage);continue}
   const bytes=await readBoundedBytes(r,1800000);
   stage='hash';
   return await verified(bytes,'edge-fallback')
  }catch{status.push(stage+'-error')}finally{clearTimeout(timer)}
 }
 return respond(null,503,{'X-Asset-Status':status.join(',')})
}
// A verified board can live at the root of a publisher's domain. Accept a
// root URL only for an exact, card-specific text fragment on that same board.
function verifiedRootCard(row,src,url){
 const proof=row.sourceEvidence;
 if(row.applyOnBoard!==true||row.basis!=='board'||proof?.confirmedTitle!==true||
    proof.companyBasis!=='board'||proof.application!=='board-action'||
    url.pathname!=='/'||url.search||url.hash.length>1500)return false;
 const title=safe(row.title,220),city=safe(row.city,100);
 if(!title||title!==row.title||city!==row.city)return false;
 try{
  const base=url.origin+'/';
  if(new URL(src.indexUrl).href!==base)return false;
  const target=[title,city||'دورکاری'].map(s=>encodeURIComponent(s).replace(/-/g,'%2D')).join(',');
  return row.url===base+'#:~:text='+target;
 }catch{return false}
}
function publicData(data){
 const catalogs=new Map((data.sources||[]).filter(validSource).map(s=>[s.source,s]));
 const aggregatorHost=/(?:^|\.)(?:irantalent\.com|jobinja\.ir|jobvision\.ir|karboom\.io|e-estekhdam\.com|iranestekhdam\.ir|karbord\.io|quera\.org|divar\.ir|sheypoor\.com|karlancer\.com|ponisha\.ir|parscoders\.com|anjammidam\.com|freelancito\.com|jobiva\.ir|kardix\.com|estekhdamsho\.com|hamikar\.ir|jobyabi\.com)$/i;
 const jobs=[],seen=new Set(),cross=new Map();
 const now=Date.now();
 for(const r of data.jobs||[]){
  if(r.validated!==true||r.stale||r.suspect||r.suspicious||r.discoveryOnly||r.closed===true||r.active===false||r.source==='divar')continue;
  const src=catalogs.get(r.source);const host=src?.hostname;if(!host)continue;
  // The private publisher adapter sets both markers only for authorized
  // partner records. Neither a URL nor another registry row is sufficient.
  if(r.source==='r7'||/(?:^|\.)divar\.ir$/i.test(host)){
   if(r.source!=='r7'||host!=='divar.ir'||r.basis!=='partner-feed'||r.sourceEvidence?.match!=='partner-feed'||
      r.applyOnBoard===true||typeof r.url!=='string'||!/^https:\/\/divar\.ir\/v\/[A-Za-z0-9_-]{1,120}$/.test(r.url))continue
  }
  const lastSeen=iso(r.lastSeen),postedAt=iso(r.postedAt),expiresAt=iso(r.expiresAt);
  if(!lastSeen||now-Date.parse(lastSeen)>=86400000||(expiresAt&&Date.parse(expiresAt)<=now))continue;
  let u;try{u=new URL(r.url)}catch{continue}
  if(u.protocol!=='https:'||u.hostname!==host||u.port||u.username||u.password)continue;
  if(!u.pathname.replace(/\//g,'')&&!verifiedRootCard(r,src,u))continue;
  // This publisher identifies each posting by a single numeric parameter.
  // Never preserve unrelated parameters or collapse two jobs to the index.
  const bulletin=r.source==='r11';
  if(bulletin&&(u.origin+'/'!==src.indexUrl||u.pathname!=='/news.php'||
     !/^\?p=[1-9]\d{0,8}$/.test(u.search)||u.hash||u.href!==r.url||r.applyOnBoard===true))continue;
  if(r.applyOnBoard!==true||!/^#:~:text=[^&#]{1,1500}$/.test(u.hash))u.hash='';
  if(!bulletin)for(const key of [...new Set(u.searchParams.keys())]){
   const vals=u.searchParams.getAll(key);
   if(!/^(?:id|jobId|position|job_id|job|vacancy_id|offer_id|jid|jobid|career_id)$/i.test(key)||vals.length!==1||!/^[a-z0-9_-]{1,150}$/i.test(vals[0]))u.searchParams.delete(key);
  }
  const url=u.href,title=safe(r.title,220),company=safe(r.company,150),city=safe(r.city,100),sourceName=safe(src?.company,100)||u.hostname;
  const applyOnBoard=r.applyOnBoard===true;const canonical=url.replace(/\/+$/,'');const key=applyOnBoard?canonical+'|'+[normalizeJob(company),normalizeJob(title),normalizeJob(city)].join('|'):canonical;
  if(!title||!company||seen.has(key)||url.length>2048||!applyOnBoard&&key===src?.indexUrl?.replace(/\/+$/,''))continue;
  seen.add(key);
  const rawDesc=typeof r.description==='string'?r.description.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,' ').replace(/<[^>]*>/g,' ').replace(/[\u0000-\u001F\u007f\u202a-\u202e\u2066-\u2069\s]+/g,' ').trim():'';
  const description=safe(rawDesc,1600);
  const skills=Array.isArray(r.skills)?Array.from(new Set(r.skills.map(x=>safe(x,80)).filter(Boolean))):[];
  const pair=r.requirements||{},hasProof=[2,3].includes(r.evidenceVersion);
  const arr=v=>Array.isArray(v)?Array.from(new Set(v.map(x=>safe(x,80)).filter(Boolean))):[];
  const limit=v=>Number.isFinite(v)&&v>=0&&v<=60?v:null;
  const extra=hasProof?{
   evidenceVersion:r.evidenceVersion,
   compensation:publicSalary(r.compensation),freshness:{refreshDelayed:r.freshness?.refreshDelayed===true,verifiedAt:lastSeen,dated:!!postedAt,ageHours:Math.max(0,Math.floor((now-Date.parse(lastSeen))/3600000))},
   skillEvidence:Array.isArray(r.skillEvidence)?r.skillEvidence.slice(0,60).filter(e=>['required','preferred','mentioned','alternative'].includes(e?.kind)).map(e=>({skill:safe(e.skill,80),kind:e.kind,source:safe(e.source,96)})):[],
   requiredSkills:arr(r.requiredSkills).slice(0,25),preferredSkills:arr(r.preferredSkills).slice(0,25),
   alternativeSkillGroups:Array.isArray(r.alternativeSkillGroups)?r.alternativeSkillGroups.map(arr).filter(x=>x.length).slice(0,6):[],
   requirements:{minYears:limit(pair.minYears),maxYears:limit(pair.maxYears),seniority:['intern','junior','mid','senior','lead','manager'].includes(pair.seniority)?pair.seniority:null,employmentType:['full-time','part-time'].includes(pair.employmentType)?pair.employmentType:null}
  }:{};
  const e=r.sourceEvidence,sourceEvidence=e?{
   availableModes:Array.isArray(e.availableModes)?[...new Set(e.availableModes.filter(x=>['onsite','remote','hybrid'].includes(x)))]:[],
   confirmedTitle:e.confirmedTitle===true,companyBasis:['detail','index','posting','board'].includes(e.companyBasis)?e.companyBasis:null,
   application:['action-and-form','action-text','action-link','detail-only','board-action','index-link'].includes(e.application)?e.application:null
  }:null;
  const job={...extra,employerDisclosed:typeof r.employerDisclosed==='boolean'?r.employerDisclosed:null,sourceEvidence,brand:safe(r.brand,150)||null,occupation:safe(r.occupation,100)||null,title,company,city,url,applyOnBoard,source:r.source,sourceName,workMode:['hybrid','onsite','remote'].includes(r.workMode)?r.workMode:null,remote:r.workMode==='hybrid'?null:r.workMode==='remote'?true:r.workMode==='onsite'?false:typeof r.remote==='boolean'?r.remote:null,lastSeen,postedAt,expiresAt,description,skills};
  const modeKey=job.workMode||(job.remote===true?'remote':job.remote===false?'onsite':'');
  const ref=[normalizeJob(company),normalizeJob(title),normalizeJob(city),modeKey].join('|');
  const existing=cross.get(ref);
  if(existing&&!/نامشخص|محرمانه|کارفرما$/.test(company)){
   const incomingIsAgg=aggregatorHost.test(u.hostname);
   const existingIsAgg=aggregatorHost.test(new URL(existing.url).hostname);
   if((!incomingIsAgg&&existingIsAgg)||(!job.applyOnBoard&&existing.applyOnBoard&&(!incomingIsAgg||existingIsAgg))){
    existing.url=job.url;
    existing.source=job.source;
    existing.sourceName=job.sourceName;
    existing.applyOnBoard=job.applyOnBoard;
    existing.sourceEvidence=job.sourceEvidence;
    existing.id=publicJobId(existing);
   }
   existing.skills=Array.from(new Set([...existing.skills,...skills])).slice(0,35);
   if(existing.requiredSkills||job.requiredSkills)existing.requiredSkills=Array.from(new Set([...(existing.requiredSkills||[]),...(job.requiredSkills||[])])).slice(0,25);
   if(existing.preferredSkills||job.preferredSkills)existing.preferredSkills=Array.from(new Set([...(existing.preferredSkills||[]),...(job.preferredSkills||[])])).slice(0,25);
   if(existing.alternativeSkillGroups||job.alternativeSkillGroups){
    const seenGroups=new Set(),mergedGroups=[];
    for(const g of [...(existing.alternativeSkillGroups||[]),...(job.alternativeSkillGroups||[])]){
     const sig=JSON.stringify(g);
     if(!seenGroups.has(sig)){seenGroups.add(sig);mergedGroups.push(g)}
     if(mergedGroups.length>=6)break;
    }
    existing.alternativeSkillGroups=mergedGroups;
   }
   if(existing.skillEvidence||job.skillEvidence){
    const seenEv=new Set(),mergedEv=[];
    for(const ev of [...(existing.skillEvidence||[]),...(job.skillEvidence||[])]){
     const sig=ev.skill+'|'+ev.kind;
     if(!seenEv.has(sig)){seenEv.add(sig);mergedEv.push(ev)}
     if(mergedEv.length>=60)break;
    }
    existing.skillEvidence=mergedEv;
   }
   if(!existing.compensation&&job.compensation)existing.compensation=job.compensation;
   if(!existing.workMode&&job.workMode)existing.workMode=job.workMode;
   if(existing.remote===null&&job.remote!==null)existing.remote=job.remote;
   if(job.postedAt&&(!existing.postedAt||Date.parse(job.postedAt)<Date.parse(existing.postedAt)))existing.postedAt=job.postedAt;
   if(!existing.expiresAt&&job.expiresAt)existing.expiresAt=job.expiresAt;
   if(job.requirements){
    if(!existing.requirements)existing.requirements={...job.requirements};
    else for(const rk of ['minYears','maxYears','seniority','employmentType'])if(existing.requirements[rk]===null&&job.requirements[rk]!==null)existing.requirements[rk]=job.requirements[rk];
   }
   if(job.evidenceVersion&&(!existing.evidenceVersion||job.evidenceVersion>existing.evidenceVersion))existing.evidenceVersion=job.evidenceVersion;
   if(!existing.freshness&&job.freshness)existing.freshness=job.freshness;
   if(description.length>existing.description.length)existing.description=description;
   continue
  }
  job.id=publicJobId(job);
  jobs.push(job);cross.set(ref,job);
 }
 return {jobs}
}
function adminSource(s){
 const err=String(s.error||''),lastSuccess=iso(s.lastSuccess),lastAttempt=iso(s.lastAttempt);
 let status='ok',label='به‌روز',detail='';
 if(err.includes('manual_snapshot')){status='manual';label='دستی';detail='بررسی خودکار فعلاً انجام نمی‌شود.'}
 else if(err==='pending'||(!err&&!lastSuccess)){status='pending';label='در انتظار بررسی'}
 else if(err){status='error';label='خطای دریافت';
  detail=/robots|access_restricted|crawl_delay/.test(err)?'محدودیت دسترسی به منبع':/structure|unexpected_count|empty_index|empty_sitemap/.test(err)?'ساختار یا تعداد آگهی‌ها تغییر کرده است.':/oversize|archive_full/.test(err)?'حجم داده از سقف مجاز بیشتر است.':/^((index|sitemap)_\d{3})$/.test(err)?'پاسخ ناموفق منبع با کد '+err.slice(-3):'بررسی منبع ناموفق بود.'}
 else if(Date.now()-Date.parse(lastSuccess)>86400000){status='stale';label='بیش از یک روز'}
 return {source:s.source,company:safe(s.company,100),lastSuccess,lastAttempt,status,label,detail}
}
// Only called after owner authorization. A registry label is a check
// outcome, not proof that any posting survived the public filters.
function dashboardSources(health,jobs){
 const sources=new Map(),counts=new Map(),unavailable=health.feedUnavailable===true;
 for(const job of jobs)counts.set(job.source,(counts.get(job.source)||0)+1);
 for(const row of health.sources||[]){
  if(!validSource(row))continue;
  const item=adminSource(row);
  sources.set(item.source,{...item,count:counts.get(item.source)||0})
 }
 if(Array.isArray(health.registryStates))for(const row of health.registryStates){
  const key=row?.source;
  if(typeof key!=='string'||!/^[a-z0-9_-]{1,80}$/i.test(key))continue;
  const count=counts.get(key)||0;
  const lastAttempt=iso(row.lastAttempt),lastSuccess=iso(row.lastSuccess);
  const state=row.state;
  let status,label,detail='';
  if(state==='not_postings'||state==='duplicate'){
    status='unsupported';label=state==='duplicate'?'منبع تکراری':'فاقد فهرست شغلی'
  }else if(row.held){
    status='restricted';label=state==='needs_review'?'نیازمند بررسی مجوز':'محدودیت دریافت'
  }else if(row.failed){
    status=count?'retained':'error';label=count?'آگهی‌های قبلی · خطای دریافت':'خطای دریافت';
    detail=count?'تا پایان اعتبار هر آگهی، آخرین نسخهٔ تأییدشده نمایش داده می‌شود.':'بررسی اخیر با خطا روبه‌رو شده است.'
   }else if(unavailable){
    status='unknown';label='فهرست آگهی‌ها در دسترس نیست'
  }else if(count){
    status='ok';label='دارای آگهی تأییدشده';
    if(state==='queued')detail='بررسی آگهی‌های دیگر این منبع ادامه دارد.'
  }else if(state==='queued'){
    status='queued';label='در صف بررسی آگهی'
  }else if(!lastAttempt&&!lastSuccess&&['pending','unknown','observed'].includes(state)){
    status='untried';label='هنوز بررسی نشده'
  }else{
    status='empty';label='بدون آگهی قابل نمایش';
    detail=state==='no_links'?'پیوند واجد شرایطی پیدا نشد.':state==='no_valid_posting'?'آگهی‌های بررسی‌شده تأیید نشدند.':'در فهرست فعلی آگهی تأییدشده و غیرتکراری از این منبع نیست.'
  }
  sources.set(key,{source:key,company:safe(row.company,100),lastAttempt,lastSuccess,count:unavailable?null:count,status,label,detail})
 }
 const rows=[...sources.values()];
 const visible=rows.filter(s=>s.count>0);
 const coverage={};
 if(Number.isSafeInteger(health.registryCoverage?.registered))coverage.registered=health.registryCoverage.registered;
 if(!unavailable){
  coverage.active=visible.length;
  coverage.retained=visible.filter(s=>s.status==='retained').length
 }
 return {sources:rows,coverage,feedUnavailable:unavailable}
}
async function readFeed(env,path){
 const res=await env.FEED.fetch('https://internal/'+path,{method:'GET'});
 if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw Error();
 return res.json()
}
const json=(v,publicRead=false)=>respond(JSON.stringify(v),200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':publicRead?'public, max-age=60, s-maxage=120':'private, no-store','Cross-Origin-Resource-Policy':'same-origin'});
const restricted={'Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:",'Referrer-Policy':'same-origin'};
const karchinLogoSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="13" fill="#093e35"/><path d="M8 20q9-2 12 7 3-14 13-17-3 16-13 21Q11 30 8 20" fill="#dbff7e"/><path d="M9 8q13 1 10 12Q10 18 9 8" fill="#73e1be"/></svg>';
/* KARCHIN_LINKEDIN_GATEWAY */
/* KARCHIN_MCP */
/* KARCHIN_SEMANTIC_GATEWAY */
/* KARCHIN_DISCOVERY */
/* KARCHIN_GUIDE */
async function handle(req,env,ctx){
 const {pathname,origin}=new URL(req.url);
 const get=req.method==='GET'||req.method==='HEAD';
 const head=req.method==='HEAD';
 if(pathname==='/assets/pdfjs-license.txt')return get?respond(head?null:pdfLicense,200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=86400'}):respond(null,405,{Allow:'GET, HEAD'});
 if(Object.hasOwn(pdfHashes,pathname))return get?pdfModule(origin,pathname,ctx,req.method,env.OWNER_DB):respond(null,405,{Allow:'GET, HEAD'});
 if(pathname==='/favicon.ico')return get?respond(head?null:karchinLogoSvg,200,{'Content-Type':'image/svg+xml','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}):respond(null,405,{Allow:'GET, HEAD'});
 if(pathname==='/robots.txt')return get?respond(head?null:'User-agent: *\nAllow: /\nAllow: /mcp-guide\nDisallow: /admin\nDisallow: /api/\nDisallow: /mcp\nSitemap: '+origin+'/sitemap.xml\n',200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=86400','X-Robots-Tag':'index, follow'}):respond(null,405,{Allow:'GET, HEAD'});
 if(pathname==='/sitemap.xml'){
  if(!get)return respond(null,405,{Allow:'GET, HEAD'});
  const safeOrigin=origin.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>'+safeOrigin+'/</loc></url>\n  <url><loc>'+safeOrigin+'/mcp-guide</loc></url>\n</urlset>\n';
  return respond(head?null:xml,200,{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=3600','X-Robots-Tag':'index, follow'});
 }
 if(pathname==='/manifest.json'){
  if(!get)return respond(null,405,{Allow:'GET, HEAD'});
  const manifest=JSON.stringify({name:'کارچین',short_name:'کارچین',description:'فرصت‌های شغلی ایران',dir:'rtl',lang:'fa',theme_color:'#103b39',background_color:'#f8f8f4',display:'standalone',start_url:'/',icons:[{src:'/favicon.ico',sizes:'any',type:'image/svg+xml'}]});
  return respond(head?null:manifest,200,{'Content-Type':'application/manifest+json; charset=utf-8','Cache-Control':'public, max-age=86400'});
 }
 if(pathname==='/api/linkedin')return handleLinkedIn(req,env);
 if(pathname==='/api/semantic/status')return corpusStatus(req,env,ctx);
 if(pathname==='/api/discover')return handleSemantic(req,env,ctx,true);
 if(pathname==='/api/semantic')return handleSemantic(req,env,ctx);
 if(pathname==='/mcp'||pathname==='/mcp/')return mcpHandler(req,env.FEED,ctx,origin,env.MCP_LIMIT);
 if(pathname==='/mcp-guide')return get?respond(head?null:mcpGuide,200,{'X-Robots-Tag':'index, follow','Cache-Control':'public, max-age=300'}):respond(null,405,{Allow:'GET, HEAD'});
 if(pathname==='/'||pathname==='/api/jobs'){
  if(!get)return respond(null,405,{Allow:'GET, HEAD'});
  if(pathname==='/'){
   const licensed=env.KC_LINKEDIN_APPROVAL==='licensed-ir-v1'&&env.KC_LINKEDIN_PROVIDER&&env.KC_LINKEDIN_KEY&&typeof env.KC_LINKEDIN_SERVICE?.fetch==='function'&&typeof env.KC_LINKEDIN_LIMIT?.limit==='function';
   const semantic=corpusAvailable(env);
   let page=licensed?APP.replace('<html ', '<html data-kc-linkedin="enabled" '):APP;
   if(semantic)page=page.replace('<html ', '<html data-kc-semantic="enabled" data-kc-discover="enabled" ');
   return respond(head?null:page,200,{'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'index, follow'})
  }
  const cache=typeof caches==='undefined'?null:caches.default;
  const cacheKey=new Request(origin+'/api/jobs?v=12');
  const cacheControl='public, max-age=60, s-maxage=120';
  const inm=req.headers.get('if-none-match');
  const matchesEtag=tag=>!!tag&&!!inm&&inm.split(',').some(t=>t.trim()===tag);
  const notModified=tag=>new Response(null,{status:304,headers:{...common,'Cache-Control':cacheControl,'Cross-Origin-Resource-Policy':'same-origin',ETag:tag}});
  const headOr=r=>head?new Response(null,{status:r.status,headers:r.headers}):r;
  try{
   const cached=await cache?.match(cacheKey);
   if(cached){
    const cEtag=cached.headers.get('etag');
    if(matchesEtag(cEtag))return notModified(cEtag);
    return headOr(cached)
   }
  }catch{}
  try{
   const data=publicData(await readFeed(env,'jobs'));
   const bodyStr=JSON.stringify(data);
   const etag='W/"'+(await digest(bodyStr)).slice(0,16)+'"';
   const out=respond(bodyStr,200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':cacheControl,'Cross-Origin-Resource-Policy':'same-origin',ETag:etag});
   if(cache&&ctx)ctx.waitUntil(cache.put(cacheKey,out.clone()).catch(()=>{}));
   if(matchesEtag(etag))return notModified(etag);
   return headOr(out)
  }catch{return respond(null,503)}
 }
 return newAuth(req,env,pathname,origin,get)
}

const shaTag=async(env,mode,payload)=>sign(env.KC_SESSION_KEY,'auth:'+mode+':'+payload);
const hash64=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const field=(id,label,attr)=>'<label style="margin-top:12px" for="'+id+'">'+label+'</label><input id="'+id+'" dir="ltr" type="password" required autocapitalize="none" spellcheck="false" '+attr+'>';
async function page(env,row,mode,warning='',status=200){
 const setup=mode==='setup',login=mode==='login';
 const salt=hex(crypto.getRandomValues(new Uint8Array(20)));
 const stamp=salt+'.'+(Math.floor(Date.now()/1000)+1800);
 const challenge=stamp+'.'+await shaTag(env,'challenge',mode+':'+stamp);
 const body=(setup?field('once','کد یک‌بارمصرف مدیر','name="code" maxlength="48" autocomplete="one-time-code"'):field('previous','رمز فعلی مدیر','maxlength="256" autocomplete="current-password"'))+(login?'':'<p>با مدیر رمزهای مرورگر یک رمز تصادفی و یکتا با دست‌کم ۱۶ کاراکتر بساز و ذخیره کن. رمز را برای کسی نفرست.</p>'+field('fresh','رمز جدید','minlength="16" maxlength="256" autocomplete="new-password"')+field('confirm','تکرار رمز جدید','minlength="16" maxlength="256" autocomplete="new-password"'));
 const heading=setup?'فعال‌سازی مدیریت':login?'مدیریت کارچین':'تغییر رمز مدیر';
 const button=setup?'تعیین رمز و ورود':login?'ورود':'ذخیرهٔ رمز و ورود دوباره';
 const back=mode==='password'?'/admin':'/';
 const link=mode==='password'?'بازگشت به مدیریت':'بازگشت به سایت عمومی';
 const currentSalt=row?.salt||'';
 const html=GATE.replace('%FIELDS%',()=>body).replace('%HEADING%',()=>heading).replace('%MODE%',()=>mode).replace('%BUTTON%',()=>button).replace('%WARNING%',()=>warning).replace('%BACK%',()=>back).replace('%LINK%',()=>link).replace('%CURRENT_SALT%',()=>currentSalt).replace('%FRESH_SALT%',()=>salt).replace('%CHALLENGE%',()=>challenge);
 return respond(html,status,status===429?{...restricted,'Retry-After':'60'}:restricted)
}
async function newAuth(req,env,pathname,origin,get){
 if(!['/admin','/admin/','/admin/setup','/admin/login','/admin/logout','/admin/password','/admin/api/overview'].includes(pathname))return respond(null,404);
 const post=req.method==='POST';
 if(!post&&!get)return respond(null,405);
 if(post){
  if(req.headers.get('origin')!==origin||!['same-origin',null].includes(req.headers.get('sec-fetch-site')))return respond(null,403);
  if(pathname==='/admin/logout')return redirect('',0);
  if(!['/admin/setup','/admin/login','/admin/password'].includes(pathname))return respond(null,405);
  const cl=req.headers.get('content-length');
  if(!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')||(cl!==null&&(!/^\d+$/.test(cl.trim())||Number(cl)<=0||Number(cl)>2048)))return respond(null,400)
 }
 if(!env.OWNER_DB||!env.KC_SESSION_KEY)return respond(null,503);
 const db=env.OWNER_DB;
 const row=await db.prepare('SELECT setup_hash,expires_at,salt,verifier,epoch FROM kc_owner_auth WHERE id=1').first();
 const active=!!row?.verifier;
 const signer=active?await shaTag(env,'session',row.epoch+':'+row.verifier):'';
 const granted=active&&await authorized(req,signer);
 if(pathname==='/admin/api/overview'){
  if(!granted)return respond(null,401);
  try{
   const health=await readFeed(env,'health?overview=1');
   if(!Array.isArray(health.jobs)&&health.feedUnavailable!==true)throw Error('Missing private overview');
   const visible=health.feedUnavailable?{jobs:[]}:publicData(health);
   return json({...visible,operations:healthSummary(health.operations),...dashboardSources(health,visible.jobs)})
  }catch{return respond(null,503)}
 }
 const mode=pathname==='/admin/password'?'password':active?'login':'setup';
 if(mode==='password'&&!granted)return respond(null,401);
 if(get){
   if(mode==='password')return page(env,row,mode);
   if(!['/admin','/admin/'].includes(pathname))return respond(null,405);
   if(granted)return respond(ADMIN,200,restricted);
   return page(env,row,mode,active?'':row&&row.expires_at*1000<=Date.now()?'کد منقضی شده است.':'کد یک‌بارمصرف را اینجا وارد کن و رمز دائمی خودت را بساز.')
 }
 if(pathname!=='/admin/'+mode)return respond(null,409);
 const failed=(text,code=401)=>page(env,row,mode,text,code);
 const ip=req.headers.get('CF-Connecting-IP')||'unknown';
 const ipKey=await digest('admin-ip:'+ip);
 const modeKey=await digest('admin-mode:'+mode+':'+ip);
 if(!(await env.LOGIN_LIMIT.limit({key:ipKey})).success||!(await env.LOGIN_LIMIT.limit({key:modeKey})).success)return failed('کمی صبر کن و یک دقیقهٔ دیگر دوباره تلاش کن.',429);
 let rawBody;
 try{rawBody=new TextDecoder('utf-8',{fatal:true}).decode(await readBoundedBytes(req,2048,true))}catch{return respond(null,400)}
 const form=new URLSearchParams(rawBody);
 let record=row;
 if(mode==='setup'){
  const code=(form.get('code')||'').trim();
  const candidate=await digest(code);
  if(!row||!hash64(row.setup_hash)||!equal(candidate,row.setup_hash)||row.expires_at*1000<=Date.now())return failed('کد معتبر نیست یا منقضی شده است.')
 }else{
  const current=form.get('current');
  if(!hash64(current)||!equal(row.verifier,await shaTag(env,'password',row.salt+':'+current)))return failed('رمز فعلی درست نیست.')
 }
 if(mode!=='login'){
  const next=form.get('next');
  const challenge=form.get('challenge')||'';
  const parts=challenge.split('.');
  if(!hash64(next)||!/^[0-9a-f]{40}\.\d{10}\.[0-9a-f]{64}$/.test(challenge)||+parts[1]*1000<Date.now()||!equal(parts[2],await shaTag(env,'challenge',mode+':'+parts[0]+'.'+parts[1])))return failed('صفحه منقضی شده است. دوباره تلاش کن.',400);
  const salt=parts[0],verifier=await shaTag(env,'password',salt+':'+next);
  const op=mode==='setup'?
   db.prepare('UPDATE kc_owner_auth SET setup_hash=NULL,expires_at=NULL,salt=?,verifier=?,epoch=epoch+1,changed_at=unixepoch() WHERE id=1 AND verifier IS NULL AND setup_hash=? AND expires_at>unixepoch() RETURNING verifier,epoch').bind(salt,verifier,row.setup_hash):
   db.prepare('UPDATE kc_owner_auth SET salt=?,verifier=?,epoch=epoch+1,changed_at=unixepoch() WHERE id=1 AND epoch=? AND verifier=? RETURNING verifier,epoch').bind(salt,verifier,row.epoch,row.verifier);
  record=await op.first();
  if(!record)return respond('درخواست قبلاً انجام شده یا زمان آن به پایان رسیده است.',409,restricted);
  if(mode==='password')return redirect('',0)
 }
 const until=String(Math.floor(Date.now()/1000)+age);
 const signed=await shaTag(env,'session',record.epoch+':'+record.verifier);
 return redirect(until+'.'+await sign(signed,until),age)
}

export default {scheduled:indexTick,async fetch(req,env,ctx){try{return await handle(req,env,ctx)}catch{return respond(null,500)}}};
