import { factual, asDate, normalizeFacts, tokensForSkills } from './facts.js'
import { marketApproved, marketCycle, mergeMarketRows } from './markets.js'
import { marketExtra, marketGuest } from './market-extra.js'
import { publisherMore, publisherLinks, publisherCards, publisherDetail, publisherRenderCycle } from './extra-publishers.js'
import { employerNewsLink, employerNewsJob } from './employer-board.js'
import { indexedEmployer, currentEmployerDetail } from './strict.js'

async function read(url,limit=1000000,partial=false,hops=0,manual=false){
 const r=await fetch(url,{headers:{'User-Agent':'KarchinBot/1.0 (public job metadata)'},redirect:'manual',signal:AbortSignal.timeout(12000)});
 if(!r.ok){await r.body?.cancel();
 if(manual)return {status:r.status,text:'',location:r.headers.get('location')};
 if(hops<2&&[301,302,307,308].includes(r.status)&&r.headers.has('location')){const from=new URL(url),to=new URL(r.headers.get('location'),from);if(to.origin===from.origin&&!to.username&&!to.password&&!to.search&&!to.hash&&to.pathname.replace(/\/$/,'')===from.pathname.replace(/\/$/,'')&&to.pathname!==from.pathname)return read(to.href,limit,partial,hops+1);}return {status:r.status,text:''}}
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
 const groups=[];let current=null,inRules=false;
 for(const line of r.text.split(/\r?\n/)){
 const x=/^\s*([\w-]+)\s*:\s*([^#]*)/.exec(line);
 if(!x)continue;
 const key=x[1].toLowerCase(),rule=x[2].trim().split(/\s/)[0].toLowerCase();
 if(key==='user-agent'){
 if(!current||inRules){current={agents:[],rules:[],crawlDelay:0};groups.push(current);inRules=false}
 if(rule)current.agents.push(rule);
 continue;
 }
 if(!current)continue;
 inRules=true;
 if(key==='crawl-delay'&&Number(rule)>0){current.crawlDelay=Math.max(current.crawlDelay,Number(rule))}
 else if(key==='allow'&&rule){current.rules.push({allow:true,rule})}
 else if(key==='disallow'&&rule){current.rules.push({allow:false,rule})}
 }
 const exact=groups.filter(g=>g.agents.some(a=>a==='karchinbot'));
 const selected=exact.length?exact:groups.filter(g=>g.agents.includes('*'));
 if(selected.some(g=>g.crawlDelay>0))throw Error('crawl_delay');
 const rules=selected.flatMap(g=>g.rules);
 const isAllowed=path=>{
 const p=path.toLowerCase();
 let best=null;
 for(const entry of rules){
 if(!matches(entry.rule,p))continue;
 if(!best||entry.rule.length>best.rule.length||entry.rule.length===best.rule.length&&entry.allow)best=entry;
 }
 return !best||best.allow;
 };
 if(paths.some(path=>!isAllowed(path)))throw Error('robots_denied');
 return isAllowed;
}
function clean(v){
 return String(v??'').replace(/<[^>]{0,500}>/g,' ').replace(/&(?:nbsp|zwnj|amp|quot|#39|#x27);/gi,s=>({'&amp;':'&','&quot;':'"','&zwnj;':'‌'}[s]||' ')).replace(/[\s\u200e\u200f]+/g,' ').trim();
}
function parse([source,company,base],html){
 const out=new Map(),origin=new URL(base).origin;
 function add(key,title,city,path){
 title=clean(title);city=clean(city);
 if(!key||title.length<3||title.length>180||/[<>]/.test(title+city)||city.length>90||!/^\/[a-z0-9\/%_.-]+$/i.test(path)||path.includes('..'))return;
 const id=source+':'+key;
 out.set(id,{id,source,company,title,city,url:origin+path});
 }
 if(source==='digiexpress'){
 const s=/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
 if(!s)throw Error('structure');
 const p=JSON.parse(s[1]).props.pageProps;
 for(const j of p.opportunitiesData.data){
 if(!j.active||!j.visible||!/^\d+$/.test(String(j.id)))continue;
 const loc=typeof j.location==='object'?j.location?.name:j.location;
 add(j.id,j.name||j.name_en,loc,'/opportunities/'+j.id);
 const job=out.get(source+':'+j.id);if(job&&typeof j.body==='string'&&j.body.length)job.facts=factual(job,j.body,j,'employer-index-fields');
 }
 }else{
 for(const a of html.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi)){
 let u;try{u=new URL(a[1],base)}catch{continue}
 if(u.origin!==origin)continue;
 const path=u.pathname,body=a[2],parts=body.split(/<[^>]+>/).map(clean).filter(Boolean);
 if(source==='tapsi'||source==='badesaba'){
 const key=/^\/jobs\/(\d+)\/?$/.exec(path)?.[1];
 if(!key)continue;
 const ti=parts.findIndex(t=>/^(Position|عنوان شغلی|موقعیت شغلی|موقعیت)[:：]?$/i.test(t));
 const ci=parts.findIndex(t=>/^(City|Location|شهر|محل کار)[:：]?$/i.test(t));
 const title=ti>=0?parts[ti+1]:parts.find(p=>p.length>=3&&!/مشاهده|ارسال رزومه/.test(p));
 add(key,title,ci>=0?parts[ci+1]:'','/jobs/'+key);
 }else if(source==='digikala'){
 const key=/^\/job-positions\/(\d+)\/?$/.exec(path)?.[1];
 if(!key)continue;
 const label=l=>body.match(new RegExp('aria-label=["\\\']'+l+'["\\\'][^>]*>([\\s\\S]*?)<\\/', 'i'))?.[1];
 add(key,label('Job Title')||parts[0],label('City'),'/job-positions/'+key+'/');
 }else{
 const key=/\/job-detail\/([0-9a-f-]{36})\/?$/i.exec(path)?.[1];
 if(!key||!path.startsWith(new URL(base).pathname))continue;
 add(key,parts[0],parts[1],path);
 }
 }
 }
 return [...out.values()];
}
const cityNames=new Map(Object.entries({tehran:'تهران',mashhad:'مشهد',isfahan:'اصفهان',esfahan:'اصفهان',karaj:'کرج',shiraz:'شیراز',tabriz:'تبریز',rasht:'رشت',kerman:'کرمان',zahedan:'زاهدان',ahvaz:'اهواز',ahwaz:'اهواز',yazd:'یزد',arak:'اراک',sari:'ساری',qom:'قم',qazvin:'قزوین',bandarabbas:'بندرعباس','bandar abbas':'بندرعباس',bushehr:'بوشهر',urmia:'ارومیه',oromiyeh:'ارومیه',hamedan:'همدان',hamadan:'همدان',kermanshah:'کرمانشاه',ardabil:'اردبیل',zanjan:'زنجان',sanandaj:'سنندج',khorramabad:'خرم‌آباد',gorgan:'گرگان',bojnurd:'بجنورد',birjand:'بیرجند',shahrekord:'شهرکرد',yasuj:'یاسوج',ilam:'ایلام',semnan:'سمنان',kish:'کیش',qeshm:'قشم',asaluyeh:'عسلویه',abadan:'آبادان',kashan:'کاشان',neyshabur:'نیشابور',sabzevar:'سبزوار',dezful:'دزفول',babol:'بابل',amol:'آمل',qaemshahr:'قائم‌شهر',lahijan:'لاهیجان',anzali:'بندر انزلی',pardis:'پردیس',shahriar:'شهریار',eslamshahr:'اسلامشهر',mahshahr:'ماهشهر',khorramshahr:'خرمشهر',sirjan:'سیرجان',rafsanjan:'رفسنجان',maragheh:'مراغه',najafabad:'نجف‌آباد',shahroud:'شاهرود',remote:'دورکاری'}));
const iranCityTerms=[...new Set([...cityNames.keys(),...cityNames.values(),'بندر عباس','خرم آباد','قائم شهر','نجف آباد','انزلی'])].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
const iranCityRx=new RegExp('(?<![a-zA-Zآ-ی])(?:'+iranCityTerms.join('|')+')(?![a-zA-Zآ-ی])','i');
const iranCityExactRx=new RegExp('^(?:'+iranCityTerms.join('|')+')$','i');

function vacancyKey(company,title,city){
 const norm=v=>normalizeFacts(v).replace(/[\s_-]+/g,'');
 const employer=String(company).replace(/^(?:شرکت\s+|co\.\s+)/i,'').replace(/\s*\((?:سهامی خاص|سهامی عام|با مسئولیت محدود)\)\s*$/,'');
 return [employer,title,cityNames.get(String(city).toLowerCase())||city].map(norm).join('|');
}
function jobAllowed(row,reg,now,env){
 const {title,company,city,url,source,lastSeen,verifiedAt,expiresAt}=row;
 const sameDay=v=>Number.isFinite(Date.parse(v))&&Date.parse(v)>now-86400000&&Date.parse(v)<=now+120000;
 if(!sameDay(lastSeen)||!firstParty.includes(source)&&!sameDay(verifiedAt))return false;
 if(expiresAt&&!(Date.parse(expiresAt)>now)||reg&&['held','alias'].includes(reg.method)||reg&&['restricted','access_blocked','needs_review','not_postings','duplicate'].includes(reg.status))return false;
 const ref=firstParty.includes(source)?config.find(x=>x[0]===source)?.[2]:reg&&(reg.method==='market'?marketApproved(reg,env):approved.get(reg.id)===reg.url)?reg.url:null;
 if(!ref||!safe(title)||!safe(company)||!validTitle(title)||/^[=+@-]/.test(city)||/تکمیل ظرفیت|آگهی منقضی|پایان مهلت|لغو استخدام|no longer accepting|position closed|job expired|talent pool/i.test(title))return false;
 try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&u.origin===new URL(ref).origin}catch{return false}
}
function measure(jobs){
 const blank={countryCity:0,workMode:0,postedAt:0,compensation:0,skills:0};
 const bySource={},employers=new Set(),cities=new Set();
 for(const j of jobs){
 const m=bySource[j.source]??={count:0,missing:0,basis:new Set()};
 m.count++;m.basis.add(j.basis);
 employers.add(j.company);
 if(!j.city||j.city==='دورکاری'){blank.countryCity++;m.missing++}else cities.add(j.city);
 if(!j.workMode){blank.workMode++;m.missing++}
 if(!j.postedAt){blank.postedAt++;m.missing++}
 if(!j.compensation){blank.compensation++;m.missing++}
 if(!j.requiredSkills?.length&&!j.preferredSkills?.length&&!j.alternativeSkillGroups?.length){blank.skills++;m.missing++}
 }
 for(const m of Object.values(bySource)){m.basis=[...m.basis].sort().join(',');m.unknownRate=Math.round(100*m.missing/(5*m.count));delete m.missing;}
 return {count:jobs.length,companies:employers.size,cities:cities.size,unknown:blank,bySource};
}
function operationalState({metrics,base,feeds,heartbeatAt,lastSelfTestAt,test,backupAt,incomplete,now}){
 const alerts=[];
 function warn(code,severity,source,value,threshold){alerts.push({code,severity,source,value,threshold})}
 const age=s=>s&&Number.isFinite(Date.parse(s))?Math.max(0,(now-Date.parse(s))/36e5):Infinity;
 if(age(heartbeatAt)>0.1)warn('missed_heartbeat','critical',undefined,Math.floor(age(heartbeatAt)*60),6);
 if(age(lastSelfTestAt)>1)warn('selftest_overdue','warning',undefined,Math.floor(age(lastSelfTestAt)),1);
 if(test?.failed)warn('selftest_failed','critical');
 if(age(backupAt)>26)warn('backup_overdue','critical',undefined,Math.floor(age(backupAt)),26);
 if(incomplete)warn('backup_incomplete','critical',undefined,incomplete,0);
 if(!metrics.count)warn('empty_feed','critical');
 if(base?.count&&metrics.count*5<base.count*4)warn('listing_drop','critical',undefined,metrics.count,base.count);
 const previous=base?.bySource||{};
 for(const [source,p] of Object.entries(previous)){
 const m=metrics.bySource[source];
 if(!m||m.count*5<p.count*4)warn('listing_drop','warning',source,m?.count||0,p.count);
 if(m&&m.unknownRate>p.unknownRate+5)warn('unknown_growth','warning',source,m.unknownRate,p.unknownRate);
 if(m&&m.basis!==p.basis)warn('schema_changed','warning',source);
 }
 for(const f of feeds){
 if(f.failure)warn('source_failed','warning',f.source);
 if(f.schemaFailure)warn('schema_changed','warning',f.source);
 if(f.dueAt&&Date.parse(f.dueAt)<now-900000)warn('source_overdue','warning',f.source,Math.floor(age(f.dueAt)*60),15);
 }
 return {status:alerts.some(x=>x.severity==='critical')?'critical':alerts.length?'warning':'ok',heartbeatAt,backupAt,lastSelfTestAt,alerts,metrics,feeds};
}
async function operations(e,metrics,registry,states){
 const now=Date.now(),cut=new Date(now-26*36e5).toISOString();
 const [mon,snap,meta,facts]=await Promise.all([
 e.DB.prepare("SELECT id,data,ts FROM monitor WHERE id IN ('heartbeat','selftest','baseline') OR id LIKE 'lastFailure:%'").all(),
 e.ARCHIVE.prepare("SELECT source,max(ts) ts FROM snapshots WHERE ts>=? GROUP BY source").bind(cut).all(),
 e.ARCHIVE.prepare('SELECT MAX(ts) ts FROM metadata').first(),
 e.ARCHIVE.prepare('SELECT MAX(ts) ts FROM facts_archive').first()
 ]);
 const marks=Object.fromEntries(mon.results.map(m=>[m.id,{ts:m.ts,...JSON.parse(m.data)}]));
 const snapshot=new Map(snap.results.map(m=>[m.source,m.ts]));
 const active=Object.keys(metrics.bySource);
 const incomplete=active.filter(s=>!snapshot.has(s)).length;
 const dates=[meta?.ts,facts?.ts,...active.map(s=>snapshot.get(s))];
 const backupAt=dates.every(Boolean)?dates.sort()[0]:null;
 const feeds=[];
 function info(source,row,cfg){
 const first=firstParty.includes(source),s=states.find(x=>x.source===source);
 const hours=first?(/^(?:timeout|index_5(?:00|02|03|04|20|22|24))$/.test(s?.error||'')&&s?.lastSuccess&&now-Date.parse(s.lastSuccess)<8*36e5?0.1:cfg[3]?6:1):row?.periodHours||12;
 const status=first?(s?.error&&s.error!=='in_progress'?'failed':s?.lastSuccess?'observed':'waiting'):row.status;
 const detail=['queued','validated'].includes(status)&&['structured','strict','employer','cando'].includes(row?.method);
 const failure=status==='failed';
 const success=first?s?.lastSuccess:row?.lastSuccess;
 const due=first&&s?.lastAttempt?iso(s.lastAttempt,hours):row?.nextCheck;
 const origin=new URL(first?cfg[2]:row.url);
 const prev=marks.baseline?.metrics?.bySource?.[source];
 const lastFailure=marks['lastFailure:'+source]?.ts||marks.baseline?.failures?.[source]||null;
 const reason=first?s?.error:row?.reason;
 const schemaFailure=['structure','unexpected_count','empty_index','empty_sitemap'].includes(reason)||!!(prev&&['no_links','no_valid_posting'].includes(status));
 feeds.push({source,hostname:origin.hostname,status,lastFailure,recoveredAt:lastFailure&&success&&success>lastFailure&&!failure?success:null,lastSuccess:success||null,lastCheck:(first?s?.lastAttempt:row.lastCheck)||null,dueAt:due||null,periodHours:hours,detail,reason:reason||null,count:metrics.bySource[source]?.count||0,previousCount:prev?.count??null,failure,schemaFailure,policy:'attributed-public-facts-only',removal:'disable-source-and-recheck',attribution:row?.name||cfg?.[1]||source});
 }
 for(const row of registry)if(!firstParty.includes(row.source)&&(row.method==='market'?marketApproved(row,e):approved.get(row.id)===row.url)&&row.method!=='held'&&row.method!=='alias'&&row.status!=='access_blocked')info(row.source,row,null);
 for(const cfg of config)if(firstParty.includes(cfg[0]))info(cfg[0],registry.find(r=>r.method==='legacy'&&r.source===cfg[0]),cfg);
 return operationalState({metrics,feeds,base:marks.baseline?.metrics,heartbeatAt:marks.heartbeat?.ts||null,lastSelfTestAt:marks.selftest?.ts||null,test:marks.selftest,backupAt,incomplete,now});
}
async function inspectPipeline(e,ts){
 try{
 const health=await api(new Request('https://internal/health'),e),a=await health.json();
 if(!health.ok||!a.count||a.count!==a.operations?.metrics?.count||!a.sources.every(x=>x.count>0)||a.sources.reduce((n,x)=>n+x.count,0)!==a.count)throw Error('selftest_failed');
 const {alerts,metrics,feeds}=a.operations;
 const record={};
 for(const f of feeds){
 const before=a.operations.metrics.bySource[f.source];
 if(before&&!alerts.some(x=>x.source===f.source))record[f.source]=before;
 }
 const old=await e.DB.prepare("SELECT data FROM monitor WHERE id='baseline'").first();
 const baseline=old?JSON.parse(old.data):{};
 const failures=baseline.failures||{};
 for(const f of feeds)if(f.failure)failures[f.source]=f.lastCheck||ts;
 const prev=baseline.metrics||{};
 const next={count:alerts.some(x=>x.code==='listing_drop'&&!x.source)?prev.count:metrics.count,bySource:{...prev.bySource,...record}};
 await monitor(e,'baseline',{metrics:next,failures},ts);
 await monitor(e,'selftest',{jobs:a.count,health:health.status,failed:false,alerts:alerts.length},ts);
 if(alerts.length)console.warn({event:'pipeline_alerts',alerts:alerts.map(a=>[a.code,a.source||'service'])});
 }catch{
 await monitor(e,'selftest',{failed:true},ts);
 console.error({event:'selftest_failed'});
 }
}


function primaryField(title){
 const t=normalizeFacts(title);
 if(/حسابدار|بودجه|خزانه|حقوقی|تامین مالی|تأمین مالی|اوراق|سرمایه گذاری|مالی|پول شویی|کوانت|payroll|quantitative|\bcfo\b|accounting|enterprise risk|finance|auditor/.test(t))return 'مالی، حسابداری، حقوق و ریسک';
 if(/(?:تولید نرم افزار|مدیر محصول|مالک محصول|کارشناس محصول|مدیریت پروژه|کنترل پروژه|سیستم ها و روش|دسته بندی محصول|مدل کسب|طرح کسب|مدل کسب|آینده پژوه|راهبرد|مقیاس پذیری|استراتژی سازمانی|بهبود فرآیند|نمونه اولیه|ارزش و بهبود|اسکرام|ارزیابی عملکرد|برنامه ریزی سازمانی|تحلیل گر کسب|product manager|project control|process improvement|resource manag|solution design|field excellence|systems and methods|business analyst)/.test(t))return 'محصول، پروژه و راهبرد';
 if(/طراح(?:ی)? (?:گرافیک|ارشد محصول|محصول)|استودیو|ویدئو|videographer|creative manager/.test(t)&&!/پردازش/.test(t))return 'محتوا و طراحی';
 if(/(?:داده|برنامه نویس|توسعه دهنده|امنیت|سخت افزار|نرم افزار|هوش مصنوعی|هوش تجاری|فناوری|میکرو کنترلر|هوش نمایش|توسعه عملیاتی|ادمین|راهبر|توسعه دهندگان|دوآپس|دواپس|پشتیبان سامانه|فیبر نوری|پردازش تصویر|مدیریت اطلاعات|هوش مصنوعی|شبکه(?! های اجتماعی)|یادگیری ماشین|توسعه دسکتاپ|تست نرم|پلتفرم|بک اند|فرانت|فول استک|تیم لید|کارشناس سیستم|مهندس محیط توسعه|توسعه سامانه|پایگاه داده)|\b(?:software|system|full[ -]?stack|back[ -]?end|front[ -]?end|developer|cloud|qa|hardware|cyber|data|help desk|analyst|infrastructure|devops|mlops|ai|ml|sre|network|analytics|reliability|bpms|business intelligence|support engineer)\b/.test(t))return 'نرم‌افزار، فناوری و داده';
 if(/(?:فروش|ویزیتور|بازاریابی|مشتری|توسعه کسب|جذب فروشگاه|شبکه های اجتماعی|مرکز تماس|مدیریت حساب|برند|کمپین|فضای مجازی|ترافیک وب|social media|marketing|support specialist|campaign|account manager|account management|community growth)/.test(t))return 'فروش، ارتباط با مشتری و بازاریابی';
 if(/انبار|هماهنگی ناوگان|کارپرداز|پخش محصولات|زنجیره تأمین|زنجیره تامین|distribution|logistics|last mile|fleet loyalty/.test(t))return 'لجستیک و زنجیره تأمین';
 if(/مونتاژ|فنی و تاسیسات|مکانیک|تولید|ریسندگی|تراشکار|صنعتی|آزمایشگاه|کنترل کیفیت|تکنسین|برق|الکترونیک|cnc/.test(t))return 'تولید، مهندسی و کنترل کیفیت';
 if(/سرمایه انسانی|اجرایی|اجرائی|اداری|خدمات|منابع انسانی|دفتر|مستندات|جذب نیرو|فرهنگ سازمانی|hrbp|hr business|learning & development|executive assistant|admin specialist|general services|organization development|talent acquisition|performance management/.test(t))return 'منابع انسانی، اداری و خدمات';
 return 'دسته‌بندی‌نشده';
}
function coverageStats(jobs,reg,now=Date.now()){
 const inWindow=dt=>dt&&Date.parse(dt)>now-86400000&&Date.parse(dt)<=now;
 const city=new Map(),field=new Map(),matrix=new Map(),perSource=new Map();
 const all={windowHours:24,asOf:new Date(now).toISOString(),total:0,firstSeen:0,published:0,publicationUnknown:0,knownDeadline:0,checked:0,direct:0,board:0,attributed:0,detailCorroborated:0,explicitApplication:0,permissionConfirmed:null};
 function add(map,key,attrs,j){
 const row=map.get(key)||{...attrs,total:0,firstSeen:0,published:0,publicationUnknown:0};
 row.total++;if(inWindow(j.firstSeen))row.firstSeen++;
 if(inWindow(j.postedAt))row.published++;
 if(!j.postedAt)row.publicationUnknown++;
 map.set(key,row);
 }
 const distinct=new Set();
 for(const j of jobs){
 if(distinct.has(j.id))continue;
 distinct.add(j.id);
 const location=j.city||'نامشخص';
 const category=j.occupation||'دسته‌بندی‌نشده';
 add(city,location,{name:location},j);
 add(field,category,{name:category},j);
 add(perSource,j.source,{name:j.source},j);
 add(matrix,location+'|'+category,{city:location,field:category},j);
 all.total++;if(inWindow(j.firstSeen))all.firstSeen++;
 if(inWindow(j.postedAt))all.published++;
 if(!j.postedAt)all.publicationUnknown++;
 if(j.expiresAt)all.knownDeadline++;
 if(j.freshness.ageHours<24)all.checked++;
 if(j.applyOnBoard)all.board++;else all.direct++;
 if(j.source&&j.url)all.attributed++;
 if(j.sourceEvidence.confirmedTitle)all.detailCorroborated++;
 if(j.sourceEvidence.application==='action-text'||j.sourceEvidence.application==='action-and-form'||j.sourceEvidence.application==='action-link')all.explicitApplication++;
 }
 const sorted=m=>Array.from(m.values()).sort((a,b)=>b.total-a.total);
 const extra=firstParty.filter(s=>!reg.some(r=>r.source===s&&r.method!=='alias')).length;
 const held=reg.filter(x=>x.method==='held'||x.method==='alias'||['restricted','needs_review','access_blocked','duplicate','not_postings'].includes(x.status)).length;
 const sourcePolicies={registered:reg.length,supplemental:extra,held,limited:reg.length-held+extra,bulkGrantsVerified:0,review:reg.filter(r=>r.status==='needs_review').length,restricted:reg.filter(r=>r.status==='restricted').length};
 return {...all,byCity:sorted(city),byField:sorted(field),bySource:sorted(perSource),byCityField:sorted(matrix),sourcePolicies};
}

function reconcile(row,now){
 const note=row.proof?JSON.parse(row.proof):null;
 const consistent=note&&note.roleKey===hash(row.url+'|'+row.title);
 if(consistent&&['closed','expired','title_conflict','invalid_date','missing','access_denied','disallowed'].includes(note.state))return null;
 const proof=consistent&&note.state==='matched'&&Date.parse(note.checkedAt)>now-86400000&&Date.parse(note.checkedAt)<=now+120000?note:null;
 const facts=typeof row.facts==='string'?JSON.parse(row.facts):row.facts||{};
 if(row.basis==='bid-countdown'&&!(Number.isFinite(facts.bidWindowEnd)&&facts.bidWindowEnd>now))return null;
 const company=proof?.company&&roleText(proof.company,110)||row.company;
 const city=roleText(row.city,70)||roleText(proof?.city,70)||'';
 const brand=company!==row.company?row.company:null;
 const expiresAt=[row.expiresAt,proof?.expiry].filter(Boolean).sort()[0]||null;
 const postedAt=row.postedAt||facts.postedAt||proof?.posted||null;
 if((expiresAt&&!(Date.parse(expiresAt)>now))||(postedAt&&!(Date.parse(postedAt)<=now+3*36e5)))return null;
 if(proof){
 const req=facts.requirements||{};
 facts.requirements={seniority:req.seniority??null,maxYears:req.maxYears??null,minYears:req.minYears??proof.minYears??null,employmentType:req.employmentType||proof.contract||null};
 if(!facts.requiredSkills?.length&&!facts.preferredSkills?.length&&!facts.alternativeSkillGroups?.length&&proof.requirements){
 const skills=[...new Set([...(facts.skills||[]),...proof.requirements.skills])];
 Object.assign(facts,proof.requirements,{skills,evidenceSource:'detail-structured',evidenceVersion:3});
 }
 if(!facts.compensation&&proof.pay)facts.compensation=proof.pay;
 if(!facts.workMode&&proof.mode)facts.workMode=proof.mode;
 }
 const application=proof?.application||facts.applicationEvidence||(row.basis==='board'?'board-action':row.basis==='active-card'?'action-text':row.basis?'detail-only':'index-link');
 const companyBasis=proof?.company?'detail':row.basis==='board'?'board':row.basis==='JobPosting'||row.basis==='active-card'?'posting':'index';
 const sourceEvidence={confirmedTitle:!!proof||!!row.basis&&row.basis!=='rss',companyBasis,checkedAt:proof?.checkedAt||row.verifiedAt||row.lastSeen,application,deadline:expiresAt?'known':'unknown',availableModes:proof?.availableModes||[],match:proof?.match||row.basis||'index'};
 delete facts.applicationEvidence;
 sourceEvidence.fields={title:sourceEvidence.match,company:companyBasis};
 if(city&&city!=='دورکاری')sourceEvidence.fields.city=proof?.city&&!row.city?'detail':row.basis||'index';
 if(postedAt)sourceEvidence.fields.postedAt=proof?.posted&&!row.postedAt&&!facts.postedAt?'detail':'posting';
 if(expiresAt)sourceEvidence.fields.expiresAt=proof?.expiry?'detail':'posting';
 if(facts.requirements?.seniority)sourceEvidence.fields.seniority='title';
 if(facts.requirements?.employmentType)sourceEvidence.fields.employmentType=proof?.contract?'detail':'posting';
 if(facts.requirements?.minYears!=null)sourceEvidence.fields.minYears=proof?.minYears!=null?'detail':'posting';
 if(facts.compensation)sourceEvidence.fields.compensation=proof?.pay?'detail':'posting';
 if(facts.requiredSkills?.length||facts.preferredSkills?.length||facts.alternativeSkillGroups?.length)sourceEvidence.fields.skills=facts.evidenceSource||'posting';
 return {title:row.title,company,brand,city,expiresAt,postedAt,facts,sourceEvidence};
}

// Internal /health only. Keep URLs, errors, notes and credentials out of
// the dashboard payload. Published counts come from the public projection.
function registryStates(registry,states){
 const bySource=new Map(states.map(s=>[s.source,s]));
 const known=new Set(['validated','observed','queued','failed','no_valid_posting','no_links','restricted','needs_review','not_postings','duplicate','access_blocked','pending']);
 return registry.filter(r=>r.method!=='alias').map(row=>{
   const live=bySource.get(row.source);
   const legacy=firstParty.includes(row.source);
   const lastSuccess=legacy?live?.lastSuccess:row.lastSuccess||live?.lastSuccess;
   const lastAttempt=legacy?live?.lastAttempt:row.lastCheck||live?.lastAttempt;
   const state=known.has(row.status)?row.status:'unknown';
   const held=row.method==='held'||['restricted','access_blocked','needs_review'].includes(state);
   const failed=!!(live?.error&&!['pending','in_progress'].includes(live.error))||(!legacy&&state==='failed');
   return {source:row.source,company:row.name,state,held,failed,lastSuccess:lastSuccess||null,lastAttempt:lastAttempt||null}
 })
}
async function api(req,e){
 const {DB}=e;
 const url=new URL(req.url),path=url.pathname;
 const overview=path==='/health'&&url.search==='?overview=1';
 let summary;
 if(!['/jobs','/health'].includes(path))return new Response(null,{status:404});
 if(req.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
 try{
 const [s,j,r]=await DB.batch([
 DB.prepare('SELECT source,lastAttempt,lastSuccess,count,error FROM sources'),
 DB.prepare("SELECT j.*,m.data AS proof,s.error AS sourceError,f.facts,e.verifiedAt,e.postedAt,e.expiresAt,e.skills,e.basis,e.workMode FROM jobs j LEFT JOIN monitor m ON m.id='proof:'||j.id LEFT JOIN job_facts f ON f.id=j.id LEFT JOIN evidence e ON e.id=j.id JOIN sources s ON s.source=j.source WHERE j.misses=0 AND (s.error IS NULL OR s.error IN ('in_progress','timeout','index_500','index_502','index_503','index_504','index_520','index_522','index_524')) AND j.lastSeen>=? ORDER BY j.lastSeen DESC,j.id").bind(new Date(Date.now()-86400000).toISOString()),
 DB.prepare("SELECT id,name,url,source,method,status,reason,lastSuccess,lastCheck,nextCheck,periodHours FROM registry ORDER BY id")]);
 if(overview)summary={registryCoverage:{registered:r.results.length},registryStates:registryStates(r.results,s.results)};
 await mergeMarketRows(e,j.results,r.results,s.results);
 const canonical=new Map(r.results.filter(x=>x.method!=='alias').map(x=>[x.source,x]));
 const jobs=[],seen=new Set(),active=new Set(),urls=new Set();
 for(const row of j.results){
 const {source,id,url,firstSeen,lastSeen,basis}=row;
 const candidate=reconcile(row,Date.now());if(!candidate)continue;
 const {title,company,brand,city,expiresAt,postedAt,facts,sourceEvidence}=candidate;
 if(!jobAllowed(row,canonical.get(source),Date.now(),e))continue;
 const key=facts.employerDisclosed===false?'agency:'+url:supplementalKey(supplemental.find(x=>x.source===source)?.kind,url,company,title,city==='دورکاری'?'':city);
 if(seen.has(key)||basis!=='board'&&urls.has(url))continue;
 seen.add(key);urls.add(url);active.add(source);
 const mode=facts.workMode||row.workMode||(/دورکاری|\bremote\b/i.test(title+' '+city)&&!/غیر[‌ ]?دورکاری|not remote/i.test(title+' '+city)?'remote':null);
 if(mode)sourceEvidence.fields.workMode=facts.workMode?'posting':row.workMode?'detail':'title-or-location';
 const verifiedAt=firstParty.includes(source)?lastSeen:row.verifiedAt||lastSeen;
 const provenance={source,observedAt:sourceEvidence.checkedAt,basis:facts.evidenceSource||basis||'employer-index',fields:['title','company',...(city&&city!=='دورکاری'?['city']:[]),...(facts.requirements?.seniority?['seniority']:[]),...(facts.compensation?['compensation']:[]),...(mode?['workMode']:[]),...(facts.requirements?.employmentType?['employmentType']:[])]};
 if(facts.requirements?.minYears!=null)provenance.fields.push('minYears');
 if(postedAt)provenance.fields.push('postedAt');
 if(expiresAt)provenance.fields.push('expiresAt');
 if(facts.requiredSkills?.length||facts.preferredSkills?.length||facts.alternativeSkillGroups?.length)provenance.fields.push('skills');
 jobs.push({id,source,title,company,brand,sourceEvidence,occupation:primaryField(title),city:city==='دورکاری'?'':cityNames.get(city.toLowerCase())||city,url,firstSeen,lastSeen,...facts,provenance,skillEvidence:tokensForSkills(facts),freshness:{verifiedAt,refreshDelayed:!!(row.sourceError&&row.sourceError!=='in_progress'),dated:!!(postedAt||facts.postedAt),ageHours:Math.max(0,Math.floor((Date.now()-Date.parse(verifiedAt))/36e5))},postedAt:postedAt||facts.postedAt||null,expiresAt,validated:true,applyOnBoard:basis==='board',basis:basis||'employer-index',skills:[...new Set([...skillsOf(title),...(facts.skills||[])])].slice(0,32),description:'',remote:mode==='remote'?true:mode==='onsite'?false:mode==='hybrid'?null:/دورکاری|\bremote\b/i.test(title+' '+city)&&!/غیر[‌ ]?دورکاری|not remote/i.test(title+' '+city)?true:null,workMode:mode,discoveryOnly:false,stale:false});
 }
 const totals=new Map();for(const job of jobs)totals.set(job.source,(totals.get(job.source)||0)+1);
 const sources=s.results.filter(x=>active.has(x.source)).map(x=>{
 const row=canonical.get(x.source),cfg=config.find(c=>c[0]===x.source);
 const indexUrl=row?.url||cfg?.[2];
 return {...x,hostname:new URL(indexUrl).hostname,indexUrl,company:row?.name||cfg?.[1],count:totals.get(x.source),enabled:true,discoveryOnly:false}
 });
 const reg=r.results,enabled=reg.filter(x=>!['held','alias'].includes(x.method)&&x.status!=='access_blocked').length;
 const blocked=reg.filter(x=>['restricted','access_blocked','needs_review'].includes(x.status)).length;
 const registryCoverage={registered:reg.length,enabled,active:reg.filter(x=>x.method!=='alias'&&active.has(x.source)).length,unsupported:reg.filter(x=>['duplicate','not_postings'].includes(x.status)).length,blocked};
 return Response.json({sources,updatedAt:jobs[0]?.lastSeen||null,count:jobs.length,...(path==='/jobs'?{jobs}:{...(overview?{jobs}:{}),registryCoverage,registryStates:summary?.registryStates||registryStates(reg,s.results),operations:{...await operations(e,measure(jobs),reg,s.results),coverage:coverageStats(jobs,reg)}})},{headers:{'Cache-Control':'no-store'}});
 }catch{
  console.error({event:'read_failed'});
  if(overview){
   // A bad projection or failed job query must not invent zero vacancies.
   // Return only source check metadata to the authenticated dashboard.
   try{
    if(!summary){
     const [registry,states]=await DB.batch([
      DB.prepare('SELECT id,name,source,method,status,lastSuccess,lastCheck FROM registry ORDER BY id'),
      DB.prepare('SELECT source,lastAttempt,lastSuccess,error FROM sources')]);
     summary={registryCoverage:{registered:registry.results.length},registryStates:registryStates(registry.results,states.results)}
    }
    return Response.json({...summary,sources:[],feedUnavailable:true},{headers:{'Cache-Control':'no-store'}})
   }catch{}
  }
  return Response.json({error:'unavailable'},{status:503})
 }
}
async function digikala(e,origin,allowed){
 if(!allowed("/sitemap.xml"))throw Error("robots_denied");
 const map=await read(origin+'/sitemap.xml',1000000);
 if(map.status!==200)throw Error('sitemap_'+map.status);
 const links=Array.from(new Set(Array.from(map.text.matchAll(/<loc>\s*https:\/\/careers\.digikala\.com\/job-positions\/(\d+)\/?\s*<\/loc>/gi),m=>m[1]))).slice(0,200);
 if(!links.length)throw Error('empty_sitemap');
 const known=(await e.DB.prepare("SELECT id,title,city FROM jobs WHERE source='digikala'").all()).results;
 const fresh=new Map(known.filter(x=>links.includes(x.id.split(':')[1])).map(x=>[x.id.split(':')[1],x]));
 const next=links.filter(id=>!fresh.has(id));
 const offset=(Math.floor(Date.now()/3600000)*2)%Math.max(1,next.length);
 const paths=next.slice(offset,offset+2).map(key=>'/job-positions/'+key+'/');
 const jobs=[];
 for(const key of links){
 let item=fresh.get(key),path='/job-positions/'+key+'/';
 if(!item&&paths.includes(path)&&allowed(path)){
 try{
 const doc=await read(origin+path,650000);
 if(doc.status!==200)continue;
 const title=clean(doc.text.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
 if(title.length<3||title.length>160||/[<>]|not found|error|خطا|صفحه پیدا|فرصت‌های شغلی|در حال بارگذاری/i.test(title))continue;
 const city=clean(doc.text.match(/aria-label=["']City["'][^>]*>(.*?)<\//i)?.[1]);
 item={title,city:city.length<60&&!/[<>]/.test(city)?city:''};
 }catch{continue}
 }
 if(item)jobs.push({id:'digikala:'+key,title:item.title,city:item.city,company:'دیجی‌کالا',source:'digikala',url:origin+path});
 }
 return jobs;
}
async function verifyDetails(e,source,url,allowed){
 const origin=url.origin,prefix=url.pathname.replace(/\/$/,'')+'/job-detail/';
 const old=(await e.DB.prepare("SELECT id,source,title,city,company,url FROM jobs WHERE source=? ORDER BY lastSeen LIMIT 4").bind(source).all()).results;
 const jobs=[];
 for(const job of old){
 const u=new URL(job.url);
 if(u.origin!==origin||!u.pathname.startsWith(prefix)||!allowed(u.pathname)||!/^([a-f0-9-]{36})$/i.test(u.pathname.slice(prefix.length)))continue;
 try{
 const r=await read(origin+u.pathname,550000);
 if(r.status!==200)continue;
 const heading=clean(r.text.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
 if(heading.length<3||heading.length>170||/[<>]|not found|error|خطا|صفحه پیدا|فرصت‌های شغلی|در حال بارگذاری/i.test(heading))continue;
 if(!/ارسال رزومه|apply now|apply for this job|درخواست همکاری/i.test(r.text)||/غیر فعال|غیرفعال|پایان یافته|منقضی|no longer accepting|position (has been |is )?closed/i.test(r.text))continue;
 jobs.push({...job,title:heading});
 }catch{continue}
 }
 return jobs;
}
async function tapsi(e,origin,allowed,doc){
 const rows=(await e.DB.prepare("SELECT id,title,city,company FROM jobs WHERE source='tapsi' ORDER BY lastSeen").all()).results;
 const previous=new Map(rows.map(r=>[r.id.slice(6),r])),seen=new Set();
 for(const link of doc.matchAll(/["'](?:https:\/\/careers\.tapsi\.ir)?\/jobs\/(\d+)\/?["']/g))seen.add(link[1]);
 if(!seen.size&&allowed('/sitemap.xml')){
 try{
 const sitemap=await read(origin+'/sitemap.xml',500000);
 if(sitemap.status===200)for(const m of sitemap.text.matchAll(/<loc>\s*https:\/\/careers\.tapsi\.ir\/jobs\/(\d+)\/?\s*<\/loc>/gi))seen.add(m[1]);
 }catch{}
 }
 const jobs=[];
 for(const key of seen){
 const j=previous.get(key);
 if(j)jobs.push({...j,source:'tapsi',url:origin+'/jobs/'+key});
 }
 const ids=seen.size?[...seen].filter(k=>!previous.has(k)):[...previous.keys()];
 const offset=Math.floor(Date.now()/3600000)*2%Math.max(ids.length,1);
 for(const key of ids.slice(offset,offset+2)){
 const path='/jobs/'+key;
 if(!allowed(path))continue;
 try{
 const detail=await read(origin+path,700000);
 if(detail.status!==200)continue;
 const title=clean(detail.text.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
 if(title.length<3||title.length>180||/[<>]|not found|error|خطا|صفحه پیدا|فرصت‌های شغلی|در حال بارگذاری/i.test(title))continue;
 if(!/ارسال رزومه|apply|درخواست همکاری|job description|شرح شغل/i.test(detail.text)||/غیرفعال|پایان یافته|منقضی|no longer accepting|position (has been |is )?closed/i.test(detail.text))continue;
 jobs.push({id:'tapsi:'+key,title,city:previous.get(key)?.city||'',company:previous.get(key)?.company||'تپسی',source:'tapsi',url:origin+path});
 }catch{}
 }
 return jobs;
}
function safe(value,limit=180){
 const text=clean(value).replace(/&#(x[0-9a-f]{1,6}|\d{1,7});/gi,(_,n)=>{const p=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return p>0&&p<=1114111&&!(p>=55296&&p<=57343)?String.fromCodePoint(p):''}).replace(/[\u0000-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069\ufeff]/g,'').trim();
 return text.length>limit||/^[=+@-]|[<>]/.test(text)?'':text;
}
function linked(cfg,out,href,title,city,key){
 const [source,company,base,type,pattern]=cfg;
 let u;
 try{u=new URL(href,base)}catch{return}
 if(u.origin!==new URL(cfg[5]||base).origin||u.password||u.username||u.search||u.hash||u.pathname.length>980||/%(?:2f|5c|00|3a)/i.test(u.pathname))return;
 if(pattern&&!new RegExp(pattern,'i').test(u.pathname))return;
 title=safe(title);
 if(title.length<3||!/[a-zA-Zآ-ی]/.test(title)||/^(مشاهده|بیشتر|ادامه مطلب|ارسال رزومه|apply|read more|details|view job|کار فرصت|استخدام|موقعیت شغلی|جزئیات)( |$)/i.test(title)&&title.length<24)return;
 const id=source+':'+(key||u.pathname.replace(/\/$/,'').split('/').pop());
 if(id.length>300||!id.split(':').pop())return;
 out.set(u.href,{id,title,source,city:safe(city,65),company,url:u.href});
}
async function discover(cfg,doc,allowed){
 const [source,company,base,kind,pattern]=cfg;
 const url=new URL(base),out=new Map();
 if(kind==='recruitee'){
 const items=JSON.parse(doc).offers;
 for(const j of items){
 if(!j.slug||!/^[a-zA-Z0-9-]+$/.test(j.slug)||j.status&&j.status!=='published'||j.archived||j.closed||j.published===false)continue;
 linked(cfg,out,'/o/'+j.slug,j.title,j.city||j.locations?.[0]?.city,j.id);
 const job=out.get(url.origin+'/o/'+j.slug);if(job&&(j.requirements||j.description))job.facts=factual(job,[j.description,'Required qualifications:',j.requirements].join('\n'),j,'employer-ats');
 }
 }else{
 if(kind==='gityco'){
 for(const li of doc.matchAll(/<li\b[^>]*list-group-item[^>]*>([\s\S]*?)<\/li>/gi)){
 const title=li[1].match(/<span[^>]*>([\s\S]+?)<\/span>/i)?.[1];
 const href=li[1].match(/href=["']([^"']*\/join\/careers\/\d+\/?)["']/i)?.[1];
 if(title&&href)linked(cfg,out,href,title,'');
 }
 return [...out.values()];
 }
 if(source==='torob'){
 for(const section of doc.matchAll(/<a\b[^>]*href=["']([^"']*\/jobs\/job-[0-9a-f-]+)["'][^>]*>([\s\S]*?)<\/a>/ig)){
 const title=section[2].match(/<h3[^>]*>([\s\S]+?)<\/h3>/i)?.[1];
 if(title&&section[2].includes('در حال جذب'))linked(cfg,out,section[1],title,'');
 }
 if(!out.size&&allowed('/sitemap.xml')){
 const site=await read(url.origin+'/sitemap.xml',240000);
 const paths=[...site.text.matchAll(/<loc>\s*https:\/\/jobs\.torob\.com(\/jobs\/job-[0-9a-f-]{36})\s*<\/loc>/gi)].map(m=>m[1]);
 const offset=Math.floor(Date.now()/21600000)*2%Math.max(paths.length,1);
 for(const path of paths.slice(offset,offset+2)){
 if(!allowed(path))continue;
 try{
 const detail=await read(url.origin+path,700000);
 const title=detail.text.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.split('|')[0];
 if(detail.status===200&&title&&detail.text.includes('در حال جذب')&&!/خطا|پیدا نشد|404/.test(title))linked(cfg,out,path,title,'');
 }catch{}
 }
 }
 return [...out.values()];
 }
 if(kind==='karboom'){
 for(const card of doc.split(doc.includes('js-filter-item')?/\bjs-filter-item\b/i:/\bjs-job-card\b/i).slice(1,101)){
 const title=card.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1];
 const city=card.match(/<span[^>]*md-text-size[^>]*>([\s\S]*?)<\/span>/i)?.[1];
 const href=card.match(/href=["']((?:https:\/\/[^/"']+)?\/jobs\/[a-z0-9]{6}\/?)["']/i)?.[1];
 if(title&&href)linked(cfg,out,href,title,city||'');
 }
 }
 if(kind==='yadak'){
 for(const card of doc.matchAll(/<article\b[^>]*data-job-card[^>]*>([\s\S]*?)<\/article>/gi)){
 const title=card[1].match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1];
 const href=card[1].match(/<a\b[^>]*href=["']([^"']+)["']/i)?.[1];
 if(href&&title)linked(cfg,out,href,title,'');
 }
 return [...out.values()];
 }
 if(kind==='hrbox'){
 for(const card of doc.matchAll(/<(?:div|article|li)\b[^>]{0,400}\bclass=["'][^"']*\b(?:job-item|position-card)\b[^"']*["'][^>]{0,400}>([\s\S]{1,12000}?)<\/(?:div|article|li)>/gi)){
 const block=card[1];
 if(/منقضی|تکمیل ظرفیت|غیرفعال|بسته شده|expired|closed/i.test(block))continue;
 const title=block.match(/<h[2-4]\b[^>]{0,250}>([\s\S]{1,400}?)<\/h[2-4]>/i)?.[1]||block.match(/<a\b[^>]{0,300}>([\s\S]{1,300}?)<\/a>/i)?.[1];
 const href=block.match(/<a\b[^>]{0,400}\shref=["']([^"']*\/jobs\/[^"'?#]+)["']/i)?.[1];
 const city=clean(block).match(iranCityRx)?.[0]||'';
 if(title&&href)linked(cfg,out,href,title,city);
 }
 for(const block of doc.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]{1,200000}?)<\/script>/ig)){
 try{
 const data=JSON.parse(block[1]);
 for(const j of Array.isArray(data)?data:data['@graph']||[data]){
 if(j?.['@type']!=='JobPosting'||!j.url||Date.parse(j.validThrough)<Date.now())continue;
 linked(cfg,out,j.url,j.title,j.jobLocation?.address?.addressLocality);
 }
 }catch{}
 }
 for(const a of doc.matchAll(/<a\b[^>]{0,500}\shref=["']([^"']*\/jobs\/[^"'?#]+)["'][^>]{0,500}>([\s\S]{0,6000}?)<\/a\s*>/gi)){
 let target;try{target=new URL(a[1],base)}catch{continue}
 if(out.has(target.href))continue;
 const heading=a[2].match(/<h[1-6]\b[^>]{0,250}>([\s\S]{1,400}?)<\/h[1-6]>/i)?.[1];
 const parts=a[2].split(/<[^>]+>/).map(clean).filter(Boolean);
 const title=heading||parts.find(t=>t.length>=3&&!/مشاهده|ارسال رزومه|جزئیات/.test(t));
 const city=parts.find(p=>iranCityExactRx.test(p))||clean(a[2]).match(iranCityRx)?.[0]||'';
 if(title)linked(cfg,out,a[1],title,city);
 if(out.size>=100)break;
 }
 return [...out.values()];
 }
 for(const a of doc.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]{0,9000}?)<\/a\s*>/gi)){
 const body=a[2],heading=body.match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i)?.[1];
 const parts=body.split(/<[^>]+>/).map(clean).filter(Boolean);
 const title=heading||parts.find(t=>t.length>=3&&!/مشاهده|ارسال رزومه|جزئیات|اعمال فیلتر/.test(t));
 const city=parts.find(p=>iranCityExactRx.test(p));
 let target;try{target=new URL(a[1],base)}catch{continue}if(!out.has(target.href)&&!(/^(مشاهده|ارسال|اکنون|برای مشاهده|توضیحات|کلیک|بیشتر|ثبت درخواست|apply|view|details)/i.test(title||'')))linked(cfg,out,a[1],title,city);
 if(out.size>=100)break;
 }
 for(const block of doc.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]{1,200000}?)<\/script>/ig)){
 try{
 const data=JSON.parse(block[1]);
 for(const j of Array.isArray(data)?data:data['@graph']||[data]){
 if(j['@type']!=='JobPosting'||!j.url||Date.parse(j.validThrough)<Date.now())continue;
 linked(cfg,out,j.url,j.title,j.jobLocation?.address?.addressLocality);
 }
 }catch{}
 }
 }
 return Array.from(out.values());
}
// Opt in only after confirming permission. See README.
const supplemental=[];
const config=supplemental.map(s=>[s.source,s.employer,s.baseURL,'supplemental',s.pattern]);
async function monitor(e,id,data,ts){
 await e.DB.prepare("INSERT OR REPLACE INTO monitor VALUES(?,?,?)").bind(id,JSON.stringify(data),ts).run();
}
function appendSnapshot(previous,incoming){
 const jobs=[...previous.jobs], ids=new Set(jobs.map(j=>j.id)), urls=new Set(jobs.map(j=>j.url));
 for(const j of incoming){
  if(ids.has(j.id)||urls.has(j.url))continue;
  ids.add(j.id);urls.add(j.url);jobs.push(j);
 }
 return {source:previous.source,jobs};
}
async function backup(e,source,ts){
 const day=ts.slice(0,10);
 const prior=await e.ARCHIVE.prepare("SELECT ts,payload FROM snapshots WHERE day=? AND source=?").bind(day,source).first();
 if(prior&&!supplemental.some(s=>s.source===source))return;
 const [s,j]=await e.DB.batch([e.DB.prepare("SELECT * FROM sources WHERE source=?").bind(source),e.DB.prepare("SELECT * FROM jobs WHERE source=? AND misses<3 ORDER BY id").bind(source)]);
 if(!s.results.length||!j.results.length)return;
 const snapshot=prior?appendSnapshot(JSON.parse(prior.payload),j.results):{source:s.results[0],jobs:j.results};
 const payload=JSON.stringify(snapshot);
 if(prior&&payload===prior.payload)return;
 if(new TextEncoder().encode(payload).length>1900000)throw Error('archive_full');
 const write=prior?e.ARCHIVE.prepare("UPDATE snapshots SET payload=?,ts=? WHERE day=? AND source=? AND ts=?").bind(payload,ts,day,source,prior.ts):e.ARCHIVE.prepare("INSERT OR IGNORE INTO snapshots VALUES(?,?,?,?)").bind(day,source,ts,payload);
 const [outcome]=await e.ARCHIVE.batch([write,e.ARCHIVE.prepare("DELETE FROM snapshots WHERE source=? AND day<date(?, '-29 days')").bind(source,day)]);
 if(outcome.meta?.changes===0)throw Error('archive_retry');
 await monitor(e,'backup:'+source,{count:snapshot.jobs.length},ts);
}
async function sync(e,row,ts){
 const source=row.source,cfg=config.find(x=>x[0]===source),url=new URL(cfg[2]);
 try{
 const allowed=await permitted(url.origin,[url.pathname,url.pathname.replace(/\/$/,'')+'/']);
 const doc=await read(url.href,1600000);
 if(doc.status!==200)throw Error('index_'+doc.status);
 let jobs=cfg[3]?await discover(cfg,doc.text,allowed):parse(cfg,doc.text);
 if(!jobs.length&&source==='tapsi'){
 jobs=await tapsi(e,url.origin,allowed,doc.text);
 if(jobs.length)await monitor(e,'detail:tapsi',{links:jobs.length},ts);
 }
 if(!jobs.length&&source==='digikala'){
 jobs=await digikala(e,url.origin,allowed);
 if(jobs.length)await monitor(e,'sitemap:digikala',{links:jobs.length},ts);
 }
 if(!jobs.length&&['snapptrip','zargroup'].includes(source)){
 jobs=await verifyDetails(e,source,url,allowed);
 if(jobs.length)await monitor(e,'detail:'+source,{links:jobs.length},ts);
 }
 jobs=jobs.filter(j=>safe(j.title)&&safe(j.company)&&(!j.city||safe(j.city,90))&&new URL(j.url).origin===new URL(cfg[5]||cfg[2]).origin);if(!jobs.length)throw Error('empty_index');
 if(jobs.length>250||cfg[3]!=='sitemap'&&jobs.length<row.count*0.45&&row.lastSuccess)throw Error('unexpected_count');
 await e.DB.batch([
 e.DB.prepare("UPDATE sources SET lastAttempt=?,lastSuccess=?,count=?,error=NULL WHERE source=?").bind(ts,ts,jobs.length,source),
 e.DB.prepare("INSERT INTO jobs(id,source,company,title,city,url,firstSeen,lastSeen) SELECT value->>'id',value->>'source',value->>'company',value->>'title',value->>'city',value->>'url',?,? FROM json_each(?) WHERE 1 ON CONFLICT(id) DO UPDATE SET title=excluded.title,city=coalesce(nullif(excluded.city,''),jobs.city),url=excluded.url,lastSeen=excluded.lastSeen,misses=0").bind(ts,ts,JSON.stringify(jobs)),
 e.DB.prepare("INSERT OR REPLACE INTO job_facts(id,capturedAt,facts) SELECT j.id,?,json_extract(x.value,'$.facts') FROM json_each(?) x CROSS JOIN jobs j ON j.url=x.value->>'url' WHERE j.source=? AND json_type(x.value,'$.facts')='object'").bind(ts,JSON.stringify(jobs),source),
 e.DB.prepare("UPDATE jobs SET misses=CASE WHEN ? IN ('digikala','zargroup','snapptrip','tapsi','torob') THEN 1 ELSE misses+1 END WHERE source=? AND lastSeen<? AND misses<3").bind(source,source,ts)]);
 console.log({event:'success',source,count:jobs.length});
 }catch(ex){
 const error=/^(robots_\d+|robots_denied|crawl_delay|index_\d+|empty_sitemap|sitemap_\d+|empty_index|structure|unexpected_count|oversize)$/.test(ex.message)?ex.message:ex.name==='TimeoutError'?'timeout':ex.message.startsWith('D1_')?'write_failed':'read_or_parse_failed';
 await e.DB.prepare("UPDATE sources SET lastAttempt=?,error=? WHERE source=?").bind(ts,error,source).run();
 await monitor(e,'lastFailure:'+source,{reason:error},ts);
 console.warn({event:'failed',source,error});
 }
}

const firstParty=supplemental.map(s=>s.source);
const indexOverrides={};
const iso=(ts,h)=>new Date(Date.parse(ts)+h*3600000).toISOString();
function skillsOf(s){
 return [...new Set((String(s).match(/\b(?:python|node\.?js|typescript|javascript|react|android|ios|excel|power bi|word|sql|java|linux|vue|devops|docker|kubernetes|git|laravel|php|marketing|sales|seo|design|ml|ai|nlp|desktop|ide|platform|machine learning|software|product|finance|accounting|logistics|backend|frontend|data|qa|sre|cloud|network|security|hr|support|ui|ux)\b|برنامه‌نویسی|کارشناس فروش|خرید|انبار|حسابداری|بازاریابی|شبکه|امنیت|طراحی|گرافیک|توسعه|اندروید|پشتیبانی|فروش|مدیریت محصول|تولید محتوا|منابع انسانی|مشتری|لجستیک|برنامه نویسی|تحلیل داده|برق|مالی|صنعتی|بیمه|پزشکی|پرستاری|تعمیرات|یادگیری ماشین|مهندس داده|نرم‌افزار|آموزش/gi)||[]).map(x=>x.toLowerCase()))].slice(0,15)
}
function canonical(u,base){
 try{
 const url=new URL(u.replaceAll('&amp;','&'),base);
 if(url.origin!==new URL(base).origin||url.protocol!=='https:'||url.username||url.password||url.hash||url.search||url.pathname.length>960||/%(?:00|2f|5c)|\.\.|[<>"'\\]/i.test(url.pathname))return '';
 return url.href;
 }catch{return ''}
}

function freshText(v){
 const t=normalizeFacts(v);
 if(/چند لحظه پیش|امروز|دیروز|همین الان/.test(t))return true;
 const d=t.match(/(\d{1,3})\s*(دقیقه|ساعت|روز|هفته)\s*(پیش|قبل)/);
 return !!(d&&Number(d[1])*({'دقیقه':1/1440,'ساعت':1/24,'روز':1,'هفته':7}[d[2]])<=30);
}
function currentJalali(t,ts){
 const m=normalizeFacts(t).match(/(14\d\d)[\/-](\d{1,2})[\/-](\d{1,2})/);
 if(!m)return null;
 const fmt=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{timeZone:'Asia/Tehran',year:'numeric',month:'numeric',day:'numeric'});
 for(let offset=0;offset<46;offset++){
 const dt=new Date(Date.parse(ts)-offset*86400000);
 const parts=Object.fromEntries(fmt.formatToParts(dt).map(x=>[x.type,Number(x.value)]));
 if(parts.year===Number(m[1])&&parts.month===Number(m[2])&&parts.day===Number(m[3]))return dt.toISOString().slice(0,10)+'T00:00:00.000Z';
 }
 return null;
}
function directCard(row,title,company,city,url,posted=null){
 title=roleText(title);company=roleText(company,110);city=roleText(city,70);
 if(!validTitle(title)||!company||!city||!url||/نامشخص|کارفرمای محرمانه|شرکت معتبر|^محرمانه|^نام شرکت|^کارفرما$/.test(company)||/تکمیل ظرفیت|منقضی|لغو|غیرفعال|پایان مهلت/.test(title))return;
 return {id:row.source+':'+hash(url.split('?')[0]),source:row.source,title,company,city,url,basis:'active-card',posted,expires:null,skills:skillsOf(title)};
}
function careerCards(row,doc,ts,allowed,hints){
 const out=new Map();
 function keep(j){if(j&&allowed(new URL(j.url).pathname+new URL(j.url).search))out.set(j.id,j)}
 if([29,35].includes(row.id)){
 const isYazd=row.id===29;
 const tiles=doc.split(/(?=<h4\b)/i);
 for(let i=1;i<tiles.length;i++){
 const html=tiles[i].slice(0,8500);
 const prefix=tiles[i-1].slice(-650);
 const title=roleText(html.match(/^<h4\b[^>]*>([\s\S]*?)<\/h4>/i)?.[1]);
 const heading=html.split(/<\/h4>/i)[0],open=prefix.slice(prefix.lastIndexOf('<a '));
 const links=[...heading.matchAll(/\shref=["']([^"']+)["']/ig),...(!/<\/a>/i.test(open)?[...open.matchAll(/\shref=["']([^"']+)["']/ig)]:[])];
 const href=links.map(m=>{try{return candidate(row,m[1])}catch{return ''}}).find(h=>h&&((isYazd&&/\/jobs\/[^/]+/.test(h))||!isYazd));
 if((!isYazd&&!href)||!title)continue;
 const text=clean(html).replace(/[۰-۹]/g,x=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(x));
 const lines=html.replace(/<h4\b[^>]*>[\s\S]*?<\/h4>/i,'').split(/<[^>]*>/g).map(clean).filter(Boolean);
 if(!freshText(text)||/منقضی|تکمیل ظرفیت|پایان مهلت|غیرفعال/.test(text))continue;
 if(isYazd&&!/ارسال رزومه/.test(text))continue;
 const company=lines.find(l=>l.length>=3&&!/^(?:فوری|موقعیت|حقوق|ارسال رزومه|جدید|تماس|کارفرما|دسته|به اشتراک|[0-9۰-۹])/.test(l)&&l!==title);
 const city=isYazd?text.match(/موقعیت\s*[:：]\s*([^:]{2,30}?)\s*(?:-|حقوق)/)?.[1]:text.match(/(?:شیراز|تهران|عسلویه|ماهشهر|کیش|اهواز|بندرعباس|بوشهر|خرمشهر|اصفهان|آبادان|مسجدسلیمان|گچساران|لاوان|کرمان|تبریز|مشهد|کرج|خارگ|دزفول|سروستان|یزد|قم|قشم)/)?.[0];
 if(company&&city&&company!==city&&!company.includes('سال سابقه')){
 if(isYazd){if(hints)hints.push({title,company,city});}
 else keep(directCard(row,title,company,city,href));
 }
 }
 }
 if(row.id===132){
 for(const part of doc.split(/<div\b[^>]*class=["'][^"']*\bjob-card(?:\s|["'])/i).slice(1)){
 const title=part.match(/job-card__title[^>]*>([\s\S]{1,400}?)<\/h3>/i)?.[1];
 const company=part.match(/job-card__company[^>]*>([^<]+)/i)?.[1];
 const href=candidate(row,part.match(/href=["']([^"']*\/job-opportunity\/\d+\/?)["']/)?.[1]||'');
 const stamp=currentJalali(part.match(/job-card__date[^>]*>([^<]+)/)?.[1],ts);
 if(stamp&&/job-card__apply-btn/.test(part))keep(directCard(row,title,company,clean(part).match(/(?:تهران|شریف|دورکاری|اصفهان|کرج|مشهد|تبریز|شیراز)/)?.[0],href,stamp));
 }
 }
 return [...out.values()];
}
// A shared board is not itself a vacancy. A rendered card still needs a
// dated posting, employer, explicit application URL and enabled action.
function spareCards(row,data,ts,allowed){
 if(row.id!==132||row.method!=='employer'||typeof allowed!=='function')return [];
 const groups=Array.isArray(data)?data:data?.result;
 const results=Array.isArray(groups)&&groups.find(g=>g.selector==='.job-card')?.results;
 if(!Array.isArray(results))return [];
 const out=new Map();
 for(const x of results.slice(0,40)){
  if(!(x?.width>0&&x.height>0)||typeof x.html!=='string'||x.html.length>30000)continue;
  const html=x.html.replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/ig,'').replace(/<!--[\s\S]*?-->/g,'');
  if(/\bdisabled\b|\bhidden\b|منقضی|بسته شده|تکمیل ظرفیت|اتمام مهلت|پایان مهلت|غیرفعال|لغو استخدام/.test(html))continue;
  const action=[...html.matchAll(/<a\b([^>]{1,950})>([\s\S]{1,480}?)<\/a>/ig)].filter(m=>/\bjob-card__apply-btn\b/.test(m[1])&&/ارسال رزومه|درخواست|اقدام برای|ثبت نام|مشاهده/.test(clean(m[2])));
  if(action.length!==1)continue;
  const href=action[0][1].match(/\shref=["']([^"']{1,600})["']/i)?.[1];
  if(!href||/(?:\.\.|[\\?#]|%(?:2f|5c|25|00))/i.test(href))continue;
  try{
   const url=candidate(row,href);
   if(!url||!/^\/job-opportunity\/[1-9]\d{0,14}\/?$/.test(new URL(url).pathname))continue;
   const body='<div class="job-card">'+html+'</div>';
   const cards=careerCards(row,body,ts,allowed);
   if(cards.length!==1||cards[0].url!==url||cards[0].city==='شریف')continue;
   out.set(url,cards[0]);
  }catch{}
 }
 return [...out.values()];
}
// An open freelance brief has its own identity and a current bid action.
// The publisher label is never represented as the client's company.
// An SSR countdown may start with three zero placeholders. Only a
// single verified timestamp on the open timer wrapper can override them.
function bidExpiry(panel,ts){
 if(!/\bdata-expires\b/i.test(panel))return null;
 if((panel.match(/\bdata-expires\b/ig)||[]).length!==1)return false;
 const opener=/<(div|section|aside)\b[^>]{0,900}\sdata-expires\s*=\s*(["'])([^"']{1,60})\2[^>]{0,900}>/i.exec(panel);
 if(!opener||/\/\s*>$/.test(opener[0])||!/\bclass=["'][^"']*\bdk-pd-countdown\b/i.test(opener[0]))return false;
 let depth=1;
 const rest=panel.slice(opener.index+opener[0].length);
 for(const tag of rest.matchAll(/<(\/?)(div|section|aside)\b[^>]*>/ig)){
  if(tag[2].toLowerCase()===opener[1].toLowerCase())depth+=tag[1]?-1:1;
  if(depth<=0)return false;
 }
 const match=/^(\d{4}-\d\d-\d\d)[T ]([01]\d|2[0-3]):[0-5]\d:[0-5]\d((?:\.\d{1,6})?(?:Z|\+00:00|\+03:30))?$/.exec(opener[3]);
 if(!match)return false;
 const date=Date.parse(match[1]+'T00:00:00Z');
 if(!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==match[1])return false;
 const stamp=opener[3].replace(' ','T'),start=Date.parse(ts),latest=start+30*86400000;
 const zones=[...opener[0].matchAll(/\sdata-(?:time-?zone|tz)\s*=\s*(["'])([^"']{1,50})\1/ig)];
 if(zones.length>1)return false;
 const zone=zones[0]?.[2];
 // Iran no longer observes DST. Never use the runtime machine's local zone.
 const offset=['UTC','Etc/UTC','+00:00','Z'].includes(zone)?'Z':
   zone==='+03:30'||(zone==='Asia/Tehran'&&match[1]>='2023-01-01')?'+03:30':'';
 if(zone&&!offset||match[3]&&offset&&!stamp.endsWith(offset)&&!(offset==='Z'&&stamp.endsWith('+00:00')))return false;
 if(match[3]||offset){
  const limit=Date.parse(stamp+(match[3]?'':offset));
  return limit>start&&limit<=latest?{until:limit,expires:new Date(limit).toISOString()}:false;
 }
 // Without an offset the whole UTC+14 through UTC-12 interval must be
 // open and within the horizon. Its earliest edge is only a private cutoff.
 const wall=Date.parse(stamp+'Z'),earliest=wall-14*3600000;
 return earliest>start&&wall+12*3600000<=latest?{until:earliest,expires:null}:false;
}
function openBrief(row,doc,href,ts){
 if(row.id!==47||row.method!=='structured'||candidate(row,href)!==href)return;
 const html=doc.replace(/<(script|style|template|noscript|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
 const heading=[...html.matchAll(/<h1\b[^>]*>([\s\S]{1,950}?)<\/h1>/gi)];
 if(heading.length!==1)return;
 const title=roleText(heading[0][1]),label=roleText(row.name,64);
 const key=t=>normalizeFacts(t).replace(/[^\p{L}\p{N}]+/gu,'');
 const slug=decodeURIComponent(new URL(href).pathname.split('/').filter(Boolean).at(-1));
 if(!label||!validTitle(title)||key(title).length<8||key(title)!==key(slug))return;
 const body=normalizeFacts(clean(html));
 if(/پایان مهلت|بسته شده|لغو (?:پروژه|شده)|پروژه پایان|تکمیل ظرفیت|اتمام پروژه|دیگر فعال نیست|پروژه در حال انجام|برنده انتخاب/.test(body))return;
 const grids=[...html.matchAll(/<div\b[^>]{0,800}\bclass=["'][^"']*\bdk-pd-countdown__grid\b[^"']*["'][^>]*>/ig)];
 if(grids.length!==1)return;
 const start=grids[0].index;
 const panel=html.slice(Math.max(0,start-1500),start);
 const deadline=bidExpiry(panel+grids[0][0],ts);
 if(deadline===false)return;
 const caption=panel.slice(-620).replace(/^[^<>]*>/,' ');
 const visible=/ارسال پیشنهاد/.test(normalizeFacts(clean(caption)));
 const labelAction=/\s(?:aria-label|title)=["'][^"']{0,90}ارسال پیشنهاد[^"']{0,40}["']/i.test(panel.slice(-620));
 if(!(visible||labelAction)||/disabled\b|\bhidden\b/.test((deadline?panel:caption)+grids[0][0]))return;
 const grid=html.slice(start,start+3600);
 const units=[...grid.matchAll(/<span\b[^>]*class=["'][^"']*\bdk-pd-countdown__num\s+(days|hours|minutes)\b[^"']*["'][^>]*>([^<]{1,14})<\/span>/ig)];
 if(units.length!==3||units.map(x=>x[1]).join(',')!=='days,hours,minutes')return;
 const values=units.map(m=>normalizeFacts(m[2]));
 if(!values.every(n=>/^\d{1,2}$/.test(n))||+values[0]>30||+values[1]>23||+values[2]>59||(!deadline&&!values.some(n=>+n>0)))return;
 const facts=factual({title,url:href},'',{},'project-detail',true);
 facts.applicationEvidence='detail-only';
 facts.employerDisclosed=false;
 const relative=(values[0]*1440+values[1]*60+Number(values[2]))*60000;
 facts.bidWindowEnd=Math.min(deadline?.until||Infinity,relative?Date.parse(ts)+relative:Infinity);
 return {id:row.source+':project:'+hash(href),source:row.source,url:href,title,company:'پروژهٔ فریلنسری · '+label,city:'',basis:'bid-countdown',skills:facts.skills,posted:null,expires:deadline?.expires||null,facts};
}
function customDetail(row,doc,href,ts,plain){
 if(row.id===47)return openBrief(row,doc,href,ts);
 if(![29,35,131,132,73,74,75,76,109,110].includes(row.id)&&row.method!=='cando')return;
 const stamp=asDate(doc.match(/(?:property|name)=["'](?:article:published_time|datePublished|publish_date)["'][^>]*content=["']([^"']+)["']/i)?.[1]);
 const dated=stamp&&stamp<=ts&&stamp>iso(ts,-45*24)?stamp:null;
 if(stamp&&!dated)return;
 const hasCTA=/<(?:a|button|input)\b[^>]{0,750}(?:value=["'])?[^>]{0,75}>[\s\S]{0,220}?(ارسال رزومه|درخواست همکاری|درخواست استخدام|درخواست کار|اقدام برای|درخواست این موقعیت|ثبت درخواست|درخواست شغل|apply now)/i.test(doc);
 if(!hasCTA)return;
 let title=roleText(doc.match(/<h1[^>]*>([\s\S]{1,500}?)<\/h1>/i)?.[1]);
 const slice=plain.slice(Math.max(0,plain.indexOf(title)),Math.max(0,plain.indexOf(title))+950);
 const city=slice.match(iranCityRx)?.[0];
 let company;
 if(row.id===29||row.id===35){
 company=roleText(doc.match(/<h2[^>]*>([\s\S]{1,300}?)<\/h2>/i)?.[1]);
 if(!dated&&!freshText(slice))return;
 }else if(row.id===132){company=roleText(slice.slice(title.length).match(/^\s*([^|]{2,70})\s*\|/)?.[1]);if(!dated&&!currentJalali(slice,ts))return}
 else if(row.id===131){company=roleText(doc.match(/listing(?:-detail)?__company[^>]*>([^<]+)/i)?.[1]);if(!dated)return}
 else if(row.method==='cando'&&/شرح (?:موقعیت شغلی|وظایف|شغل)|شرایط احراز|job description/i.test(plain)){company=row.name}
 else return;
 return directCard(row,title,company,city,href,dated);
}
function candidate(row,href){
 if(row.id===11)return employerNewsLink(row,href);
 if(row.id===35&&typeof href==="string")href=href.replace(/\?page=\d+$/,"");
 const u=canonical(href,row.url);if(!u||u===row.url)return '';
 const p=decodeURI(new URL(u).pathname);
 if(row.method==='cando')return /\/job-detail\/[a-f0-9-]{36}\/?$/i.test(p)&&(!row.url.includes('/co/')||u.startsWith(row.url+'/'))?u:'';
 if(row.id===21)return /^\/magnet\/jobs\/[a-z0-9]{5}\/?$/i.test(p)?u:'';
 if(row.id===13)return row.method==='structured'&&/^\/nw-[1-9]\d{0,14}\/?$/.test(p)?u:'';
 if(row.id===55)return row.method==='structured'&&/^\/project\/[1-9]\d{0,14}\/[^/]+\/?$/.test(p)?u:'';
 if(row.id===47)return /^\/project\/[^/]+\/[^/]+\/[^/]+\/[^/]+\/?$/.test(p)?u:'';
 if(row.id===35)return /^\/career-opportunities\/\d+\//.test(p)?u:'';
 if(row.id===36)return /^\/14\d{2}\/\d+\/\d+\/[^/]+/.test(p)&&/استخدام/.test(p)?u:'';
 if(row.id===5)return /\/استخدام-/.test(p)&&!/(آزمون|سوال|اخبار|نتیجه|تقویم|نتایج)/.test(p)?u:'';
 if(row.id===32)return p.includes('/ad/')&&/نیازمند|استخدام|دعوت-به-همکاری/.test(p)?u:'';
 if(row.id===131)return /\/listing\/\d+/.test(p)?u:'';
 if(row.id===132)return /\/job-opportunity\/\d+/.test(p)?u:'';
 if(row.id===31)return /\/آگهی\/[^/]+/.test(p)?u:'';
 if(row.id===28)return /استخدام/.test(p)?u:'';
 return /\/(jobs?|vacancies|vacancy|careers?|job-details?|job-opportunit(?:y|ies)|join-us|openings?|positions?|advertisements?|recruitment|فرصت-شغلی|استخدام|listing|opportunities|job-offers?)\/[^/]+/i.test(p)&&!/(?:login|register|\/tags?\/|\/categor|\/page\/|\/search|\/filters?|\/feed|\/blog|\/news|\/list\/?$|\/team\/|\/archive|\.pdf|\.svg|\.js$|\.png|\.jpg|\.css|\/api\/)/i.test(p)?u:'';
}
function extracted(doc){
 const rows=[];
 for(const match of doc.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/ig)){
 try{const first=JSON.parse(match[1]);const stack=[first];while(stack.length){
 const x=stack.pop();if(!x||typeof x!=='object')continue;
 if(x['@type']==='JobPosting')rows.push(x);
 else for(const child of Array.isArray(x)?x:[x['@graph'],x.itemListElement,x.item,x.mainEntity])if(child)stack.push(child);
 }}catch{}
 }
 return rows;
}
// Quera stays on the structured detail path. Pagination discovers URLs only;
// publication still requires a successful, current JobPosting detail check.
async function discoverQuera(e,row,ts,allowed){
 const id='queraRun:'+row.source;
 const stored=await e.DB.prepare('SELECT data FROM monitor WHERE id=?').bind(id).first();
 const state=stored?JSON.parse(stored.data):{};
 const page=Number.isSafeInteger(state.next)&&state.next>0?state.next:1;
 const progress={};
 const cards=await marketExtra('quera',{page,progress,request:async input=>{
   const url=new URL(input);
   if(url.origin!=='https://quera.org'||!allowed(url.pathname+url.search))throw Error('robots_denied');
   const doc=await read(url.href,2200000);
   if(doc.status!==200)throw Error('index_'+doc.status);
   return doc.text;
 }});
 const links=cards.map(card=>candidate(row,card.url)).filter(url=>url&&allowed(new URL(url).pathname));
 if(!links.length&&page===1)throw Error('no_static_detail_links');
 const fingerprint=hash([...links].sort().join('\n'));
 const size=page===1?progress.size:state.size;
 const total=Number(progress.total);
 const more=links.length&&fingerprint!==state.fingerprint&&size>0&&(Number.isSafeInteger(total)?page*size<total:progress.size>=size);
 const next=more?page+1:1;
 await e.DB.batch([
   e.DB.prepare("INSERT OR IGNORE INTO details(source,url,discovered,nextCheck) SELECT ?,value,?,? FROM json_each(?)").bind(row.source,ts,ts,JSON.stringify(links)),
   e.DB.prepare("INSERT OR REPLACE INTO monitor(id,data,ts) VALUES(?,?,?)").bind(id,JSON.stringify({page,total,next,size,fingerprint:more?fingerprint:null}),ts),
   e.DB.prepare("UPDATE registry SET status=CASE WHEN lastSuccess IS NOT NULL THEN 'validated' ELSE 'queued' END,reason='detail validation pending',lastCheck=?,nextCheck=?,cursor=? WHERE id=?").bind(ts,iso(ts,more?0.25:Math.min(row.periodHours||6,6)),next,row.id)
 ]);
}
// An existing detail URL is not automatically new work. Summarize the
// queue inside the same batch, after INSERT OR IGNORE or a failed check.
function detailSummary(db,row,ts,reason=null,next=null,cursor=null){
 return db.prepare(
  "UPDATE registry SET (status,reason)=(SELECT "+
  "CASE WHEN recent THEN 'validated' WHEN pending THEN 'queued' ELSE 'no_valid_posting' END,"+
  "CASE WHEN pending THEN 'detail validation pending' WHEN recent THEN 'verified role and application destination' ELSE coalesce(?,(SELECT reason FROM details WHERE source=? AND state='failed' AND reason IS NOT NULL ORDER BY nextCheck DESC LIMIT 1),'no_current_detail') END "+
  "FROM (SELECT EXISTS(SELECT 1 FROM details WHERE source=? AND state='pending') AS pending,"+
  "lastSuccess>? AND EXISTS(SELECT 1 FROM details WHERE source=? AND state='verified') AS recent)),"+
  "lastCheck=?,nextCheck=coalesce(?,nextCheck),cursor=coalesce(?,cursor) "+
  "WHERE id=? AND source=? AND status NOT IN ('access_blocked','restricted','needs_review','not_postings','duplicate')"
 ).bind(reason,row.source,row.source,iso(ts,-24),row.source,ts,next,cursor,row.id,row.source);
}

// Only transport failures qualify for one shortened interval. A second
// consecutive failure returns to the normal daily backoff. HTTP refusals,
// policy errors and unsuccessful validation are never retried early.
function transportFailure(ex,phase){
 if(!['policy','index','detail'].includes(phase))return '';
 const name=String(ex?.name||''),message=String(ex?.message||'');
 if(/^(?:TimeoutError|AbortError)$/.test(name)||/timeout|timed out|operation was aborted/i.test(message))return phase+'_timeout';
 if(/fetch failed|network (?:connection|error)|connection (?:reset|closed)|socket (?:hang up|closed)|lost connection|failed to fetch/i.test(message))return phase+'_network';
 return '';
}
function failureDelay(reason,previous,phase){
 if(reason==='closed'||reason==='old_or_undated')return 168;
 if(!/^(?:index|detail|policy)_(?:network|timeout)$/.test(reason)||/_(?:network|timeout)$/.test(previous||''))return 24;
 return phase==='detail'?3:2;
}
async function scanRow(e,row,ts,cache,trace={}){
 trace.phase='policy';
 const url=new URL(row.url),root=new URL(indexOverrides[row.id]||row.url,row.url);
 if(!cache.has(root.origin))cache.set(root.origin,permitted(root.origin,[]));
 const allowed=await cache.get(root.origin);
 if(!allowed(root.pathname+root.search))throw Error('robots_denied');
 if(row.id===21&&row.method==='structured'&&row.url==='https://quera.org/magnet/jobs')return discoverQuera(e,row,ts,allowed);
 trace.phase='index';
 let r=await read(root.href,2200000);
 if(r.status!==200)throw Error('index_'+r.status);
 trace.phase='parse';
 const cards=[...careerCards(row,r.text,ts,allowed),...board(row,r.text),...publisherCards(row,r.text,ts,allowed,{directCard,factual,asDate,freshText,hash,roleText,validTitle})];
 trace.phase='verify';
 if(row.id===45||cards.length&&[3,5,9,13,46,52,55,57].includes(row.id))await publisherMore(row,e,r.text,ts,allowed,cards,{read,directCard,factual,asDate,freshText,hash,roleText,validTitle});
 trace.phase='persist';
 if(row.id===36){
 const entries=[];
 for(const item of r.text.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/ig)){
 const part=item[1];
 const title=roleText(part.match(/<title>\s*(?:<!\[CDATA\[)?([^<\]]+)/i)?.[1]);
 const href=candidate(row,part.match(/<link>\s*([^<]+)<\/link>/i)?.[1]||'');
 const posted=asDate(part.match(/<pubDate>([^<]+)/i)?.[1]);
 const company=roleText(title.match(/(?:در|برای) ((?:شرکت|مؤسسه|کارخانه|گروه صنعتی|دفتر) [آ-ی‌ ]{3,60}?) (?:در|واقع|جهت)/)?.[1]);
 if(href&&posted&&posted>=iso(ts,-24*15)&&posted<=ts&&validTitle(title)&&company&&!/معتبر|خصوصی|ناشناس/.test(company))entries.push({source:row.source,id:row.source+':'+hash(href),url:href,title,city:'',company,basis:'rss',skills:skillsOf(title),posted,expires:iso(posted,24*15)});
 }
 cards.push(...entries);
 }
 if(cards.length){
 await accept(e,row,cards,ts);
 await e.DB.prepare('UPDATE registry SET nextCheck=? WHERE id=?').bind(iso(ts,row.periodHours),row.id).run();
 return;
 }
 const links=new Set();
 function push(raw){
 try{const u=candidate(row,raw);if(u&&allowed(new URL(u).pathname+new URL(u).search))links.add(u)}catch{}
 }
 for(const a of r.text.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["']/ig))push(a[1]);
 for(const item of r.text.matchAll(/<(?:loc|link)>\s*(?:<!\[CDATA\[)?(https:\/\/[^<\]\s]+)/ig))push(item[1]);
 for(const job of extracted(r.text))if(job.url)push(job.url);
 if(!links.size&&row.method==='cando'){
 for(const a of r.text.matchAll(/["']([^"']{0,180}\/job-detail\/[a-f0-9-]{36})["']/ig))push(a[1]);
 }
 for(const x of publisherLinks(row,r.text))push(x);
 const all=[...links],pos=row.cursor>=all.length?0:row.cursor;
 const page=all.slice(pos,pos+80);
 const more=pos+page.length<all.length;
 const next=iso(ts,more?0.5:row.periodHours);
 let reason=all.length?'detail validation pending':row.method==='cando'||/<(?:app-root|app-jobs)|__NEXT_DATA__/i.test(r.text)?'no_static_detail_links':'no_eligible_job_links';
 const stmts=[];
 if(page.length)stmts.push(e.DB.prepare("INSERT OR IGNORE INTO details(source,url,discovered,nextCheck) SELECT ?,value,?,? FROM json_each(?)").bind(row.source,ts,ts,JSON.stringify(page)));
 stmts.push(page.length?detailSummary(e.DB,row,ts,null,next,more?pos+page.length:0):
  e.DB.prepare("UPDATE registry SET status='no_links',reason=?,lastCheck=?,nextCheck=?,cursor=0 WHERE id=?").bind(reason,ts,next,row.id));
 await e.DB.batch(stmts);
}
// Pairs of numeric registry IDs and exact, authorized HTTPS URLs.
const approved=new Map([]);
async function scan(e,ts){
 const rows=(await e.DB.prepare("SELECT * FROM registry WHERE (nextCheck IS NULL OR nextCheck<=?) ORDER BY nextCheck,id LIMIT 142").bind(ts).all()).results;
 if(!rows.length)return;
 const cache=new Map(),chosen=[],hosts=new Map();
 for(const row of rows){
 if(row.method==='market'||row.id>=134||approved.get(row.id)!==row.url||['restricted','needs_review','access_blocked','not_postings','duplicate'].includes(row.status)||row.method==='held')continue;const host=new URL(row.url).hostname,n=hosts.get(host)||0;
 if(n>=1)continue;
 hosts.set(host,n+1);chosen.push(row);if(chosen.length>=8)break;
 }
 async function run(row){
 const trace={};
 try{await scanRow(e,row,ts,cache,trace)}
 catch(ex){
 const why=transportFailure(ex,trace.phase)||(/^(?:robots_\w+|index_\d+|sitemap_\d+|no_sitemap|crawl_delay|oversize)$/.test(ex.message)?ex.message:row.id===45?
 'project_'+(trace.phase||'setup')+'_'+(/timeout|timed out|abort/i.test(ex.message)?'timeout':/network|fetch|connection/i.test(ex.message)?'network':'failed'):'failed_'+trace.phase);
 await e.DB.prepare("UPDATE registry SET lastCheck=?,nextCheck=?,status=?,reason=? WHERE id=?").bind(ts,iso(ts,failureDelay(why,row.reason,trace.phase)),/robots|403|401|crawl_delay/.test(why)?'access_blocked':'failed',why,row.id).run();
 }
 }
 await Promise.allSettled([...hosts.keys()].map(async h=>{let seen=false;for(const r of chosen.filter(x=>new URL(x.url).hostname===h)){if(seen)await new Promise(ok=>setTimeout(ok,2600));seen=true;await run(r)}}));
 await monitor(e,'scan',{ids:chosen.map(x=>x.id)},ts);
}


function roleText(v,max=170){
 const s=safe(String(v||'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''),max);
 return !s||/https?:|www\.|@|\d{7}|۰۹[۰-۹]{8}|(?:‌| )رزومه خود/.test(s)?'':s;
}
function validTitle(t){
 return t.length>=3&&!/^(?:خانه|عنوان شغل|فرصت‌های شغلی|مشاهده|ثبت نام|تماس با ما|درباره ما|موقعیت شغلی|استخدام|صفحه اصلی|فرم|جزئیات|ارسال رزومه|مشخصات شغل|درخواست|Job|Careers|Join us)$/i.test(t)&&!/(?:error|not found|ثبت نام آزمون|404|تکمیل ظرفیت|پیدا نشد|اجاره|فروش اکانت|آگهی منقضی|فروش مطب|اخبار)/i.test(t)
}
function hash(v){let a=2166136261,b=5381;for(const c of v){a=Math.imul(a^c.charCodeAt(0),16777619);b=Math.imul(b,33)^c.charCodeAt(0)}return (a>>>0).toString(36)+(b>>>0).toString(36)}
function board(row,doc){
 const out=[];
 function add(title,city,context,company=row.name){
 title=roleText(title);city=roleText(city,70);company=roleText(company,100);
 if(!validTitle(title)||!company||!city||/تکمیل ظرفیت|غیرفعال|بسته شده|پایان یافته|منقضی|disabled(?:[\s>]|=)|no longer/i.test(context))return;
 const href=row.url+'#:~:text='+encodeURIComponent(title).replace(/-/g,'%2D')+(doc.split(title).length>2?','+encodeURIComponent(city):'');
 const id=row.source+':card:'+hash(company+'|'+title+'|'+city);
 out.push({source:row.source,id,url:href,company,title,city,basis:'board',mode:workMode(context,null),facts:factual({title},context,{},'employer-card'),skills:skillsOf(title),posted:null,expires:null});
 }
 if(row.id===69||row.id===96){
 const cards=row.id===69?doc.split(/<details\b/i).slice(1):doc.split(/(?=<h3\b)/i);
 const prefix=row.id===69?'IranEit':'data-1';
 for(const card of cards){
 const href=card.match(/<a\b[^>]*href=["'](https:\/\/career\.hrcando\.ir\/co\/[^"'?]+\/job-detail\/[0-9a-f-]{36})["']/i)?.[1];
 if(!href||!href.includes('/co/'+prefix+'/'))continue;
 const title=row.id===69?card.match(/<div[^>]*e-n-accordion-item-title-text[^>]*>([\s\S]*?)<\/div>/i)?.[1]:card.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i)?.[1];
 const city=clean(card).match(iranCityRx)?.[0];
 if(title&&city&&/ارسال رزومه|درخواست همکاری|درخواست استخدام|مشاهده جزئیات|apply/i.test(card))add(title,city,card);
 }
 }
 if(row.method==='cando'){
 for(const card of doc.split(/<(?:div|article)\s+[^>]*class=["'][^"']*\bborder-bottom\b[^"']*["'][^>]*>/i).slice(1)){
 const role=card.match(/<p[^>]*text-info[^>]*>([\s\S]*?)<\/p>/i)?.[1],city=card.match(/location\.svg[^>]*>[\s\S]{0,220}?<span[^>]*>([\s\S]{1,150}?)<\/span>/i)?.[1];
 if(!role||!city||!/<(?:button|a)\b[^>]*>[\s\S]{0,220}?(ارسال رزومه|درخواست همکاری|درخواست شغل|درخواست استخدام|apply(?: now)?)/i.test(card))continue;
 add(role,city,card);
 }
 }
 if(row.id===106||row.id===70){
 for(const card of doc.split(/(?=<h[234]\b)/i)){
 const title=card.match(/^<h[234][^>]*>([\s\S]*?)<\/h[234]>/i)?.[1];
 const city=card.match(iranCityRx)?.[0];
 if(title&&city&&/<(?:button|a)\b[^>]*>[\s\S]{0,120}?(ارسال رزومه|درخواست همکاری|apply)/i.test(card))add(title,city,card);
 }
 }
 return [...new Map(out.map(j=>[j.id,j])).values()];
}

function workMode(text,j){
 if(j?.jobLocationType==='TELECOMMUTE')return 'remote';
 const s=clean(text).slice(0,650);
 if(/هیبرید|تلفیقی|ترکیبی|\bhybrid\b/i.test(s))return 'hybrid';
 if(/عدم امکان دورکاری|دورکاری (نیست|ندارد)|not remote|no remote/i.test(s))return null;
 if(/دورکاری|دور‌کاری|دور کاری|سراسر ایران.*ریموت|\bremote\b/i.test(s))return 'remote';
 if(/تمام[ ‌-]وقت حضوری|صرفا[ً]? حضوری|\bon[ -]?site\b/i.test(s))return 'onsite';
 return null;
}
function parseDetail(row,doc,href,ts,proof){
 const strict=['strict','structured'].includes(row.method);
 const closed=/آگهی (?:منقضی|غیرفعال)|تکمیل ظرفیت|پایان مهلت|مهلت .*به پایان رسیده|دیگر فعال نیست|no longer accepting|job has expired|position (?:has been |is )?closed/i;
 const plain=clean(doc.replace(/<(?:style|script)\b[^>]*>[\s\S]*?<\/(?:style|script)>/gi,''));
 if(closed.test(plain))throw Error('closed');
 if(row.id===11)return employerNewsJob(row,doc,href,ts,{directCard,hash,roleText});
 const added=publisherDetail(row,doc,href,ts,{directCard,factual,asDate,freshText,hash,roleText,validTitle});if(added)return added;
 const own=customDetail(row,doc,href,ts,plain);if(own)return own;
 const jd=extracted(doc);
 const j=jd.find(x=>x.url&&canonical(x.url,href)===href)||(jd.length===1&&!jd[0].url?jd[0]:null);
 const canApply=/<(?:a|button|input)\b[^>]*>[\s\S]{0,170}?(ارسال رزومه|درخواست همکاری|درخواست استخدام|ثبت درخواست|apply(?: now)?)/i.test(doc);
 if(!j&&(strict||!canApply))throw Error('no_job_schema');
 const title=roleText(j?.title||doc.match(/<h1\b[^>]*>([\s\S]{1,450}?)<\/h1>/i)?.[1]);
 const company=roleText(j?.hiringOrganization?.name||(!['structured'].includes(row.method)?row.name:''),110);
 const loc=Array.isArray(j?.jobLocation)?j.jobLocation[0]:j?.jobLocation;
 const header=plain.slice(Math.max(0,plain.indexOf(title))).slice(0,420);
 const explicitLocation=row.id===22?plain.match(/تهران\s*[,،]\s*(پردیس|شهریار|دماوند|ری|اسلامشهر|رباط کریم)\s*(?:www\.|https?:|$)/)?.[1]:null;
 const city=roleText(loc?.address?.addressLocality||explicitLocation||loc?.address?.addressRegion||header.match(iranCityRx)?.[0]||'',70);
 const posted=asDate(j?.datePosted),expires=asDate(j?.validThrough);
 if(!validTitle(title)||!company||j?.validThrough&&!expires||expires&&expires<=ts||posted&&posted>iso(ts,3))throw Error('invalid_or_expired');
 if(!expires&&(!posted&&strict||posted&&posted<iso(ts,-24*90))&&!(posted&&indexedEmployer(row)&&proof?.href===href&&proof.posted===posted&&proof.title===j?.title))throw Error('old_or_undated');
 if(!posted&&!expires&&!canApply)throw Error('undated');
 if([3,5,9,13,15,20].includes(row.id)){
   const card=j?.hiringOrganization?.name&&directCard(row,title,company,city,href,posted);
   if(!card||!posted&&!expires)throw Error('invalid_or_expired');
   return {...card,basis:'JobPosting',expires};
 }
 const key=hash(href);
 const facts=factual({title},j?[j.description,'Required qualifications:',j.qualifications,typeof j.experienceRequirements==='string'?j.experienceRequirements:''].join('\n'):doc,j||{},j?'structured-posting':'employer-detail');
 facts.applicationEvidence=canApply?'action-text':'detail-only';
 return {facts,id:row.source+':'+key,source:row.source,title,company,city,url:href,mode:workMode(header,j),basis:j?'JobPosting':'employer-detail',posted,expires,skills:facts.skills};
}
async function accept(e,row,jobs,ts){
 const payload=JSON.stringify(jobs),p=sql=>e.DB.prepare(sql);
 await e.DB.batch([
 p("INSERT OR IGNORE INTO sources(source) VALUES(?)").bind(row.source),
 p("INSERT INTO jobs(id,source,title,company,city,url,firstSeen,lastSeen) SELECT value->>'id',value->>'source',value->>'title',value->>'company',value->>'city',value->>'url',?,? FROM json_each(?) WHERE 1 ON CONFLICT(url) DO UPDATE SET title=excluded.title,city=excluded.city,company=excluded.company,lastSeen=excluded.lastSeen,misses=0 WHERE jobs.source=excluded.source").bind(ts,ts,payload),
 p("INSERT OR REPLACE INTO evidence(id,verifiedAt,postedAt,expiresAt,skills,basis,workMode) SELECT j.id,?,d.value->>'posted',d.value->>'expires',json_extract(d.value,'$.skills'),d.value->>'basis',d.value->>'mode' FROM json_each(?) d CROSS JOIN jobs j ON j.url=d.value->>'url' WHERE j.source=?").bind(ts,payload,row.source),
 p("INSERT OR REPLACE INTO job_facts(id,capturedAt,facts) SELECT j.id,?,json_extract(x.value,'$.facts') FROM json_each(?) x CROSS JOIN jobs j ON j.url=x.value->>'url' WHERE j.source=? AND json_type(x.value,'$.facts')='object'").bind(ts,payload,row.source),
 p("UPDATE sources SET count=(SELECT count(*) FROM jobs j JOIN evidence e ON e.id=j.id WHERE j.source=? AND j.misses=0 AND verifiedAt>=?),lastSuccess=?,lastAttempt=?,error=NULL WHERE source=?").bind(row.source,iso(ts,-24),ts,ts,row.source),
 p("UPDATE registry SET status='validated',reason='verified role and application destination',lastSuccess=?,lastCheck=? WHERE id=?").bind(ts,ts,row.id)
 ]);
}
function validateBoardDetail(row,doc,hints){
 const norm=v=>clean(v).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌\u200e\u200f]+/g,'');
 const body=norm(doc.replace(/<(?:style|script|nav|header)\b[^>]*>[\s\S]*?<\/(?:style|script|nav|header)>/ig,''));
 const heading=norm(doc.match(/<h1\b[^>]*>([\s\S]{1,650}?)<\/h1>/i)?.[1]);
 const candidates=hints.filter(({title:t,company:c})=>{
 t=norm(t);c=norm(c);
 const pos=body.indexOf('موقعیتشغلی'+t+'در'+c);
 return pos!==-1&&(heading===t||heading==='استخدام'+t||body.includes('استخدام'+t))&&!/آگهیمنقضی|تکمیلظرفیت|پایانمهلت|آگهیغیرفعال/.test(body.slice(pos,pos+550));
 });
 if(candidates.length===1){
 const {title,company,city}=candidates[0];
 const entry=directCard(row,title,company,city,row.target);
 if(!entry)return;
 const content=normalizeFacts(clean(doc.replace(/<(?:style|script|nav|header|footer)\b[^>]*>[\s\S]*?<\/(?:style|script|nav|header|footer)>/ig,'')));
 const start=content.indexOf('موقعیت شغلی '+normalizeFacts(title)+' در ');
 const details=content.slice(start>=0?start:Math.max(0,content.indexOf('استخدام '+normalizeFacts(title))),start>=0?start+1500:undefined).split(/شناسنامه|آگهی های مشابه|فرصت های مشابه/)[0].slice(0,1200);
 const facts=factual({title},details,{},'verified-detail');
 if(/سابقه کار\s*[:：]?\s*(?:نیاز نیست|لازم نیست|بدون سابقه)/.test(details))facts.requirements.minYears=0;
 entry.facts=facts;
 return entry;
 }
 throw Error('no_job_schema');
}
async function processDetails(e,ts){
 const tasks=(await e.DB.prepare("WITH due AS (SELECT *,row_number() OVER(PARTITION BY source ORDER BY nextCheck,attempts,url) rn FROM details WHERE nextCheck<=?) SELECT d.url AS target,d.reason AS previousFailure,r.* FROM due d JOIN registry r ON r.source=d.source WHERE d.rn<=3 AND r.method IN ('structured','strict','employer','cando') AND r.status NOT IN ('access_blocked','restricted','needs_review','not_postings','duplicate') ORDER BY d.rn, (CASE WHEN d.source='r29' THEN 1 ELSE 0 END),coalesce(r.lastCheck,''),d.nextCheck LIMIT 40").bind(ts).all()).results;
 const hosts=new Map();
 for(const row of tasks){
 if(approved.get(row.id)!==row.url)continue;
 const u=new URL(row.target);
 if(u.origin!==new URL(row.url).origin||!candidate(row,row.target))continue;
 if(!hosts.has(u.hostname)&&hosts.size===5)continue;
 const queue=hosts.get(u.hostname)||[];
 if(queue.length<(indexedEmployer(row)?1:3))queue.push(row);
 hosts.set(u.hostname,queue);
 }
 await Promise.allSettled([...hosts.values()].map(async queue=>{
 let allowed,yazdHints;
 for(const row of queue){
 let state='failed',reason=null,phase='policy';
 try{
 if(allowed)await new Promise(ok=>setTimeout(ok,row.id===36?3200:2600));
 const u=new URL(row.target);allowed=allowed||await permitted(u.origin,[]);
 if(!allowed(u.pathname+u.search))throw Error('robots_denied');
 phase='detail';
 if(row.id===29&&!yazdHints){
 const root=new URL(indexOverrides[29]||row.url,row.url);
 if(!allowed(root.pathname))throw Error('robots_denied');
 const page=await read(root.href,2200000);
 if(page.status!==200)throw Error('board_unavailable');
 yazdHints=[];
 careerCards(row,page.text,ts,allowed,yazdHints);
 await new Promise(ok=>setTimeout(ok,1800));
 }
 const detail=await read(row.target,1100000);
 if(detail.status!==200)throw Error('detail_'+detail.status);
 const proof=indexedEmployer(row)?await currentEmployerDetail(row,detail.text,row.target,ts,{allowed,read,extracted}):null;
 phase='validate';
 const job=row.id===29?validateBoardDetail(row,detail.text,yazdHints):parseDetail(row,detail.text,row.target,ts,proof);
 if(!job)throw Error('no_job_schema');
 phase='persist';
 await accept(e,row,[job],ts);state='verified';
 }catch(ex){reason=transportFailure(ex,phase)||(/^(robots_\w+|no_job_schema|old_or_undated|undated|invalid_or_expired|closed|detail_\d+|oversize)$/.test(ex.message)?ex.message:'failed_'+phase)}
 const done=e.DB.prepare("UPDATE details SET state=?,reason=?,nextCheck=?,attempts=attempts+1 WHERE url=?").bind(state,reason,iso(ts,state==='verified'?12:failureDelay(reason,row.previousFailure,'detail')),row.target);
 if(reason)await e.DB.batch([done,detailSummary(e.DB,row,ts,reason)]);
 else await done.run();
 if(reason&&['closed','invalid_or_expired','detail_404','detail_410'].includes(reason))await e.DB.prepare('UPDATE jobs SET misses=3 WHERE source=? AND url=?').bind(row.source,row.target).run();
 }
 }));
}

async function preserve(e,ts){
 const day=ts.slice(0,10);
 const due=(await e.DB.prepare("SELECT s.source FROM sources s LEFT JOIN monitor m ON m.id='rollup:'||s.source WHERE s.lastSuccess IS NOT NULL AND (m.ts IS NULL OR substr(m.ts,1,10)<>?) ORDER BY s.lastSuccess DESC LIMIT 2").bind(day).all()).results;
 for(const row of due){
 await backup(e,row.source,ts);
 await monitor(e,'rollup:'+row.source,{},ts);
 }
 const hhmm=ts.slice(11,16);
 if(hhmm>='02:41'&&(hhmm==='02:41'||!(await e.ARCHIVE.prepare("SELECT 1 FROM metadata WHERE day=?").bind(day).first()))){
 const [r,v,f]=await e.DB.batch([e.DB.prepare("SELECT * FROM registry ORDER BY id"),e.DB.prepare("SELECT * FROM evidence WHERE verifiedAt>=?").bind(iso(ts,-24)),e.DB.prepare("SELECT id,capturedAt,facts FROM job_facts WHERE capturedAt>=?").bind(iso(ts,-24))]);
 await e.ARCHIVE.batch([e.ARCHIVE.prepare("INSERT OR REPLACE INTO facts_archive VALUES(?,?,?)").bind(day,ts,JSON.stringify(f.results)),e.ARCHIVE.prepare("DELETE FROM facts_archive WHERE day<date(?, '-29 days')").bind(day),e.ARCHIVE.prepare("INSERT OR REPLACE INTO metadata VALUES(?,?,?,?,?)").bind(day,ts,JSON.stringify(r.results),JSON.stringify(v.results),"CREATE TABLE IF NOT EXISTS registry(id INTEGER PRIMARY KEY CHECK(id BETWEEN 1 AND 142),name TEXT NOT NULL,url TEXT NOT NULL UNIQUE,source TEXT NOT NULL,method TEXT NOT NULL,status TEXT NOT NULL,reason TEXT,lastCheck TEXT,lastSuccess TEXT,nextCheck TEXT,cursor INTEGER DEFAULT 0,periodHours INTEGER DEFAULT 12);CREATE INDEX IF NOT EXISTS registry_due ON registry(nextCheck,status);CREATE TABLE IF NOT EXISTS details(source TEXT NOT NULL,url TEXT NOT NULL PRIMARY KEY,discovered TEXT NOT NULL,nextCheck TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending',reason TEXT,attempts INTEGER NOT NULL DEFAULT 0);CREATE INDEX IF NOT EXISTS details_due ON details(source,nextCheck);CREATE TABLE IF NOT EXISTS evidence(workMode TEXT,id TEXT PRIMARY KEY,verifiedAt TEXT NOT NULL,postedAt TEXT,expiresAt TEXT,skills TEXT NOT NULL DEFAULT '[]',basis TEXT NOT NULL);"),e.ARCHIVE.prepare("DELETE FROM metadata WHERE day<date(?,'-29 days')").bind(day)]);
 }
}


const reviewLayouts=new Map([]);
function reviewedRole(row,doc,ts){
 // An optional layout must be selected explicitly per approved source.
 const reviewLayout=reviewLayouts.get(row.source);
 if(reviewLayout==='encoded-headings')doc=doc.replace(/&#(x[0-9a-f]{1,6}|\d{1,7});/ig,(v,n)=>{
 const code=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);
 return code>=1536&&code<=1791||code===8204||code===32?String.fromCodePoint(code):v;
 });
 const norm=v=>normalizeFacts(v).replace(/&#(?:8204|x200c);|&zwnj;|‌/gi,'').replace(/[\s_.\-‌()،:|/]+/g,'');
 const without=doc.replace(/<(script|style|header|footer|nav|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/ig,' ');
 const main=without.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||without;
 const bodyAfterHeading=without.split(/<h1\b/i).at(-1).replace(/^[^>]*>/,' ');
 const body=normalizeFacts(clean(reviewLayout==='after-heading'&&/<h1\b/i.test(without)?bodyAfterHeading:main.replace(/<head\b[\s\S]*?<\/head>/i,'')));
 const meta=extracted(doc).filter(v=>v.title&&(!v.url||canonical(v.url,row.url)?.replace(/\/$/,'')===row.url.replace(/\/$/,'')));
 const ld=meta.find(x=>norm(x.title)===norm(row.title));
 const titles=[...without.matchAll(/<(title|h1|h2|h3)\b[^>]*>([\s\S]{1,430}?)<\/\1>/ig)].slice(0,8).map(m=>norm(clean(m[2])));
 const role=norm(row.title);
 for(const t of without.matchAll(/<meta\b[^>]{0,250}(?:og:title|twitter:title)[^>]*content=["']([^"']{3,350})["']/ig))titles.push(norm(t[1]));
 if(reviewLayout==='encoded-headings'){
 for(const p of doc.matchAll(/<(title|h1|h2|h3|h4)\b[^>]*>([\s\S]{1,1200}?)<\/\1>/ig))titles.push(norm(clean(p[2])));
 }
 const lead=norm(body).slice(0,850);
 const matched=!!ld||titles.some(t=>t===role||t.includes(role)&&t.length<role.length+65)||lead.includes(role);
 const proof={roleKey:hash(row.url+'|'+row.title),checkedAt:ts,state:'unknown',format:3};
 if(!matched){
 if(reviewLayout==='encoded-headings')proof.signals={hasHeading:titles.length>0,hasRole:body.includes('شرح نقش'),hasCity:body.includes('محل کار')};
 if(meta.length===1&&meta[0].url&&norm(meta[0].title)!==role)proof.state='title_conflict';
 return proof;
 }
 const normTitle=normalizeFacts(row.title);
 let start=body.indexOf(normTitle);
 if(start<0){
 const leadWords=normTitle.split(' ').slice(0,2).join(' ');
 if(leadWords.length>=3)start=body.indexOf(leadWords);
 }
 const short=start>=0?body.slice(start,start+1600):body.slice(0,1600);
 if(/آگهی (?:منقضی|غیرفعال)|تکمیل ظرفیت شده|مهلت (?:این )?آگهی به پایان|دیگر فعال نیست|no longer accepting|job has expired|position (?:has been |is )?closed/i.test(short))return {...proof,state:'closed'};
 const expiry=asDate(ld?.validThrough);
 if(ld?.validThrough&&(!expiry||expiry<=ts))return {...proof,state:'expired',expiry};
 const posted=asDate(ld?.datePosted);
 if(posted&&posted>iso(ts,3))return {...proof,state:'invalid_date'};
 const exact=!!ld||titles.some(t=>t===role);
 const bodyCTA=/ارسال (?:درخواست|رزومه)|درخواست (?:همکاری|استخدام|این شغل)|رزومه خود را|فرم (?:ثبت نام|درخواست)|apply (?:for|now)|send your resume|ثبت درخواست استخدام|رزومه ات رو بفرست/.test(body);
 const form=/<form\b|<input\b[^>]*type=["']file/i.test(main);
 const data={...proof,state:'matched',match:ld?'JobPosting':exact?'heading':'page-title',application:bodyCTA?(form?'action-and-form':'action-text'):'detail-only',expiry,posted};
 const employer=roleText(ld?.hiringOrganization?.name||'',90);
 if(employer&&!/معتبر|نامشخص|محرمانه/.test(employer))data.company=employer;
 const loc=Array.isArray(ld?.jobLocation)?ld.jobLocation[0]:ld?.jobLocation;
 const city=roleText(loc?.address?.addressLocality||'',60);
 if(city&&!/مختلف|نامشخص|کل کشور/.test(city))data.city=city;
 const head=short.slice(0,410).replace(/[،|·•]/g,' ');
 if(reviewLayout==='after-heading'||reviewLayout==='encoded-headings'||reviewLayout==='compact'){
 const clue=reviewLayout==='encoded-headings'?body.match(/(?:محل کار|محل فعالیت|محل همکاری|مکان همکاری|موقعیت مکانی).{0,100}/)?.[0]||'':head;
 if(/دفتر مرکزی\s*\/\s*دورکاری/.test(clue))data.availableModes=['onsite','remote'];
 else if(/(?:^|\s)(?:تمام وقت |پاره وقت )?حضوری(?:\s|،|$)/.test(clue)&&!/غیر حضوری|غیرحضوری|دورکاری/.test(clue))data.mode='onsite';
 else if(/\bon[- ]site\b|workplace:? on site/.test(clue))data.mode='onsite';
 else if(/نوع حضور\s*[:：]?\s*دورکاری/.test(clue))data.mode='remote';
 const yrs=head.match(/(?:^|\s)(\d{1,2})\s*سال سابقه کار/);
 if(reviewLayout==='after-heading'&&yrs&&+yrs[1]<=35)data.minYears=+yrs[1];
 }
 if(ld?.jobLocationType==='TELECOMMUTE')data.mode='remote';
 const structured=factual(row,ld?.description||'',ld||{},'detail-structured');
 const contract=structured.requirements.employmentType||(/تمام وقت|full[ -]?time/.test(head)&&!/پاره وقت|part[ -]?time/.test(head)?'full-time':/پاره وقت|part[ -]?time/.test(head)&&!/تمام وقت|full[ -]?time/.test(head)?'part-time':null);
 if(contract)data.contract=contract;
 if(structured.compensation)data.pay=structured.compensation;
 if(ld&&structured.skills?.length)data.requirements={requiredSkills:structured.requiredSkills,preferredSkills:structured.preferredSkills,alternativeSkillGroups:structured.alternativeSkillGroups,skills:structured.skills};
 if(ld&&structured.requirements.minYears!==null)data.minYears=structured.requirements.minYears;
 return data;
}
async function verifyEmployerPages(e,ts){
 const marker=await e.DB.prepare("SELECT ts FROM monitor WHERE id='reviewedBatch'").first();
 if(marker&&marker.ts>ts)return;
 const active=config.filter(c=>c[3]!=='supplemental'&&firstParty.includes(c[0])).map(c=>c[0]);
 const pending=(await e.DB.prepare("SELECT j.id,j.source,j.title,j.url FROM jobs j JOIN sources s ON s.source=j.source LEFT JOIN monitor m ON m.id='proof:'||j.id WHERE j.source IN (SELECT value FROM json_each(?)) AND j.misses=0 AND j.lastSeen>=? AND s.error IS NULL AND NOT EXISTS(SELECT 1 FROM registry r WHERE r.source=j.source AND r.method<>'alias' AND r.status IN ('restricted','needs_review','access_blocked','not_postings','duplicate')) AND (m.ts IS NULL OR m.ts<? OR json_extract(m.data,'$.state')='retry' AND m.ts<?) ORDER BY COALESCE(m.ts,''), j.id LIMIT 260").bind(JSON.stringify(active),iso(ts,-24),iso(ts,-18),iso(ts,-2)).all()).results;
 if(!pending.length){await monitor(e,'reviewedBatch',{},iso(ts,0.5));return}
 const groups=new Map();
 for(const row of pending){
 const cfg=config.find(c=>c[0]===row.source);
 const u=new URL(row.url);
 if(!cfg||new URL(cfg[2]).origin!==u.origin||u.username||u.password||u.search||u.hash)continue;
 const pattern=cfg[4]?new RegExp(cfg[4],'i'):reviewLayouts.get(row.source)==='compact'?/^\/o\/[a-z0-9-]+$/i:/^\/(?:jobs|opportunities)\/[0-9]+\/?$/;
 if(!pattern.test(u.pathname))continue;
 const list=groups.get(u.origin)||[];
 if(groups.size>=4&&!groups.has(u.origin))continue;
 if(list.length<2)list.push(row);
 groups.set(u.origin,list);
 }
 await Promise.allSettled([...groups].map(async([origin,rows])=>{
 let allowed;
 try{allowed=await permitted(origin,[])}catch{for(const row of rows)await monitor(e,'proof:'+row.id,{state:'robots_unavailable'},ts);return}
 for(const row of rows){
 const u=new URL(row.url);
 let data={roleKey:hash(row.url+'|'+row.title),checkedAt:ts,state:'retry'};
 if(!allowed(u.pathname))data.state='disallowed';
 else try{
 await new Promise(wake=>setTimeout(wake,1750));
 const page=await read(u.href,1300000);
 if(page.status===200)data=reviewedRole(row,page.text,ts);
 else if([404,410].includes(page.status))data.state='missing';
 else if([401,403].includes(page.status))data.state='access_denied';
 else if(page.status===429)data.state='rate_limited';
 }catch{}
 await monitor(e,'proof:'+row.id,data,ts);
 }
 }));
}

// Public reference implementation for licensed employer and recruiter indexes.
// The private release has separate publisher-specific layouts and configuration.
function detailURL(input, spec, allowed) {
 try {
  if(!input||/[?#\\]|%(?:00|25|2e|2f|5c)/i.test(input))return;
  const u=new URL(input,spec.baseURL);
  if(u.protocol!=='https:'||u.origin!==new URL(spec.baseURL).origin||u.username||u.password||u.search||u.hash)return;
  if(!spec.pattern.startsWith('^')||!spec.pattern.endsWith('$')||!new RegExp(spec.pattern,'i').test(u.pathname))return;
  if(allowed(u.pathname))return u.href;
 } catch {}
}

function indexLinks(doc,spec,allowed) {
 const links=new Set();
 const html=doc.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
 for(const a of html.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']{1,850})["']/gi)){
  const url=detailURL(a[1],spec,allowed);
  if(url)links.add(url);
  if(links.size>=140)break;
 }
 return [...links];
}

function supplementalRole(spec,doc,url,ts,expectedTitle='') {
 const markup=doc.replace(/<(script|style|template|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
 const plain=clean(markup);
 if(/منقضی|تکمیل ظرفیت|پایان مهلت|غیرفعال|لغو استخدام|no longer accepting|job (?:has )?expired|position (?:is |has been )?closed/i.test(plain))return;
 const postings=extracted(doc);
 const matches=postings.filter(p=>{
  if(!p.url)return postings.length===1;
  try {
   const u=new URL(p.url,url), target=new URL(url);
   const path=v=>v.pathname.replace(/^\/(?:fa|en)\//i,'/').replace(/\/$/,'');
   return u.origin===target.origin&&!u.username&&!u.password&&!u.search&&!u.hash&&path(u)===path(target);
  } catch {return false}
 });
 if(postings.length&&matches.length!==1)return;
 const p=matches[0],agency=spec.kind==='agency';
 if(!p&&spec.kind!=='employer')return;
 const heading=markup.match(/<h1\b[^>]*>([\s\S]{1,380}?)<\/h1>/i)?.[1];
 const title=roleText(p?p.title:heading);
 if(!validTitle(title)||expectedTitle&&normalizeFacts(title)!==normalizeFacts(expectedTitle))return;
 const cta=/<(?:button|a)\b(?![^>]*\bdisabled\b)[^>]*>[\s\S]{0,120}?(?:ارسال رزومه|درخواست (?:همکاری|استخدام)|ثبت درخواست|\bapply\b)[\s\S]{0,60}?<\/(?:button|a)>/i.test(markup);
 if(!cta&&(p?.directApply!==true||expectedTitle))return;
 const posted=asDate(p?.datePosted),expires=asDate(p?.validThrough);
 if((p?.datePosted&&!posted)||(p?.validThrough&&!expires)||expires&&expires<=ts||posted&&posted>ts)return;
 if((agency&&!posted)||(!expires&&posted&&posted<iso(ts,-24*90)))return;
 const loc=Array.isArray(p?.jobLocation)?p.jobLocation[0]:p?.jobLocation;
 const city=roleText(loc?.address?.addressLocality,70);
 const country=loc?.address?.addressCountry;
 const nation=String(country?.name||country||'');
 if(nation&&!/^(?:ایران|iran|ir|irn)$/i.test(nation))return;
 const knownCity=cityNames.get(city.toLowerCase())||city;
 if(agency&&(!spec.employer||knownCity==='دورکاری'||![...cityNames.values()].includes(knownCity)))return;
 const company=roleText(agency?spec.employer+' · کارفرمای اعلام‌نشده':p?.hiringOrganization?.name||spec.employer,110);
 if(!company)return;
 const confirmedTitle=roleText(heading)||expectedTitle;
 const useTags=spec.explicitSkills===true&&!!confirmedTitle&&normalizeFacts(confirmedTitle)===normalizeFacts(title);
 const facts=factual({title,url},[p?.description,p?.qualifications].filter(v=>typeof v==='string').join('\n'),p||{},'structured-posting',useTags);
 facts.applicationEvidence=cta?'action-text':'detail-only';
 return {source:spec.source,id:spec.source+':'+hash(url),url,title,company,city:knownCity,
  posted,expires,skills:facts.skills,facts,basis:p?'JobPosting':'employer-detail',mode:workMode(title,p)};
}

const supplementalKey=(kind,url,company,title,city)=>kind==='agency'?url:vacancyKey(company,title,city);
function detailBatch(items,cursor) {
 const next=items.slice(cursor,cursor+4);
 return {next,cursor:cursor+next.length};
}

async function checkSupplement(e,spec,ts) {
 const base=new URL(spec.baseURL);
 if(!['agency','employer','ats'].includes(spec.kind)||base.protocol!=='https:'||base.username||base.password||base.search||base.hash)return;
 const key='supplement:'+spec.source;
 const saved=await e.DB.prepare('SELECT data FROM monitor WHERE id=?').bind(key).first();
 const state=saved?JSON.parse(saved.data):{};
 if(state.nextCheck>ts)return;
 const pause=async hours=>monitor(e,key,{nextCheck:iso(ts,hours)},ts);
 try {
  const allowed=await permitted(base.origin,[base.pathname]);
  if(!allowed(base.pathname))return pause(6);
  const visit=async url=>{
   await new Promise(resolve=>setTimeout(resolve,2300));
   return read(url,1500000,false,2); // no redirects
  };
  const blocked=code=>[401,403,429].includes(code);
  if(!state.refresh||state.refresh<=ts){
   const listing=await visit(base.href);
   if(listing.status!==200)return pause(blocked(listing.status)?48:6);
   state.items=indexLinks(listing.text,spec,allowed).map(url=>({url}));
   if(!state.items.length&&spec.kind==='employer'){
    const known=await e.DB.prepare('SELECT url,title FROM jobs WHERE source=? AND misses=0 AND lastSeen>? LIMIT 140').bind(spec.source,iso(ts,-24)).all();
    state.items=known.results;
   }
   state.cursor=0;state.refresh=iso(ts,6);
  }
  const batch=detailBatch(state.items,state.cursor);
  const jobs=[];
  for(const item of batch.next){
   const url=detailURL(item.url,spec,allowed);
   if(!url)continue;
   const page=await visit(url);
   if(blocked(page.status))return pause(48);
   if(page.status!==200)continue;
   const job=supplementalRole(spec,page.text,url,ts,item.title);
   if(job)jobs.push(job);
  }
  if(jobs.length){
   await accept(e,{source:spec.source,id:null},jobs,ts);
   await backup(e,spec.source,ts);
  }
  state.cursor=batch.cursor;
  state.nextCheck=state.cursor>=state.items.length?state.refresh:iso(ts,1/60);
  await monitor(e,key,state,ts);
 } catch {await pause(6)}
}

async function supplementalCycle(e,ts) {
 const seen=new Set(),tasks=[];
 const start=Math.floor(Date.parse(ts)/60000);
 for(let i=0;i<supplemental.length&&seen.size<5;i++){
  const spec=supplemental[(start+i)%supplemental.length];
  try {
   const host=new URL(spec.baseURL).hostname;
   if(seen.has(host))continue;
   seen.add(host);tasks.push(checkSupplement(e,spec,ts));
  } catch {}
 }
 await Promise.allSettled(tasks);
}

async function scheduled(c,e,ctx){
 const ts=new Date(c.scheduledTime).toISOString();
 const minute=Math.floor(c.scheduledTime/60000);
 const age=c.scheduledTime-Date.parse(e.KC_MARKET_START);
 if(e.KC_RENDER_FREE==='free-v1'&&typeof e.KC_BROWSER?.quickAction==='function'&&minute%5===4)ctx.waitUntil(publisherRenderCycle(e,ts,{approved,permitted,accept,backup,monitor,factual,hash,roleText,validTitle,spareCards}));
 else if(e.KC_MARKETS&&(minute%5===1||minute%5===3||minute%5!==0&&age>=0&&age<480000))ctx.waitUntil(marketCycle(e,ts,{marketExtra,marketGuest,permitted,roleText,validTitle,hash,factual,accept,backup,monitor}));else ctx.waitUntil(supplementalCycle(e,ts));
 const marker=await e.DB.prepare("SELECT ts FROM monitor WHERE id='heartbeat'").first();
 await monitor(e,'heartbeat',{version:3},ts);
 if(!marker||c.scheduledTime-Date.parse(marker.ts)>360000||minute%30===0)await inspectPipeline(e,ts);
 // Heartbeats and the 02:41 UTC backup keep their exact schedule.
 if(minute%5!==0){if(ts.slice(11,16)==='02:41')await preserve(e,ts);return}
 await scan(e,ts);await processDetails(e,ts);ctx.waitUntil(verifyEmployerPages(e,ts));await preserve(e,ts); const state=(await e.DB.prepare("SELECT source,count,lastAttempt,lastSuccess,error FROM sources WHERE source NOT IN (SELECT source FROM registry WHERE method<>\'alias\' AND status IN (\'restricted\',\'access_blocked\',\'needs_review\')) ORDER BY coalesce(lastAttempt,''),source").all()).results;
 const hosts=new Set(),due=[];
 for(const cfg of config){
 const row=state.find(r=>r.source===cfg[0]);
 if(cfg[3]==='supplemental'||!firstParty.includes(cfg[0])||!row||row.error==='older_listings_paused')continue;
 const host=new URL(cfg[2]).hostname;
 const delay=/^(?:timeout|index_5(?:00|02|03|04|20|22|24))$/.test(row.error||'')&&row.lastSuccess&&c.scheduledTime-Date.parse(row.lastSuccess)<8*36e5?0.1:cfg[3]==='sitemap'?12:cfg[3]?6:1;
 if((marker||!['digiexpress','arvancloud'].includes(cfg[0]))&&row.error!=='parser_retry'&&row.lastAttempt&&c.scheduledTime-Date.parse(row.lastAttempt)<delay*3600000||hosts.has(host))continue;
 if(state.some(v=>v.lastAttempt&&c.scheduledTime-Date.parse(v.lastAttempt)<55000&&config.some(x=>x[0]===v.source&&new URL(x[2]).hostname===host)))continue;
 hosts.add(host);due.push(row);
 if(due.length>=2&&(due.length===3||due.some(r=>r.lastAttempt||['torob','iranestekhdam'].includes(r.source))))break;
 }
 if(!due.length)return;
 const tasks=await Promise.allSettled(due.map(async row=>{
 const locked=await e.DB.prepare("UPDATE sources SET lastAttempt=?,error='in_progress' WHERE source=? AND lastAttempt IS ?").bind(ts,row.source,row.lastAttempt).run();
 if(!locked.meta.changes)return;
 if(row.error&&row.error!=='in_progress'&&row.lastAttempt)await monitor(e,'lastFailure:'+row.source,{reason:row.error},row.lastAttempt);
 await sync(e,row,ts);
 await backup(e,row.source,ts);
 }));
 for(let i=0;i<tasks.length;i++)if(tasks[i].status==='rejected')await monitor(e,'syncError:'+due[i].source,{error:'sync_or_backup_failed'},ts);
 for(const s of ['snappfood','shila']){try{await backup(e,s,ts)}catch{console.error({event:'backup_failed',source:s})}}
 await monitor(e,'cron',{sources:due.map(v=>v.source)},ts);
}
export default {fetch:api,scheduled};
