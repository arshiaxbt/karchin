// Daily matches are always a subset of the already-filtered rows. Only a
// deliberate "open" or "seen" event consumes a pick. Nothing runs off-site.
// News maintenance: review company newsrooms monthly. Use each article's
// displayed Iranian date (converted to Gregorian), verified first-party link,
// employer aliases, concise factual paraphrase and narrow relevance terms.
// Never use an intermediary as the employer. Remove retractions immediately.
// Entries age out after 90 Tehran days, independently of any feed refresh.
// برای بازبینی ماهانه، خبرهای رسمی شرکت‌های زیر را بررسی کنید. در kcSignals
// تنها برای توسعهٔ عملیاتی، قرارداد یا عرضهٔ محصول یک رکورد تازه درج کنید.
// تاریخ روی مقاله را در نظر بگیرید، نه تاریخ خزنده. نام، دامنهٔ رسمی و موضوع
// را بررسی کنید، رکوردها را از تازه به قدیمی بچینید و برچسب‌های شغلی را
// با نمونهٔ مرتبط و نامرتبط در test/daily.test.js بسنجید. پیش از انتشار
// پیوندها را دستی باز کنید. پس از رد خبر آن را از آرایه بردارید.
// node --test test/daily.test.js
const kcSignals = [
  {
    company:'گروه مپنا', aliases:['مپنا','mapna','mapna group'], date:'2026-12-01',
    url:'https://mapnagroup.com/68378/سه-قرارداد-جدید-نیروگاهی-گروه-مپنا-در-د/',
    fact:'مپنا از طی مراحل انعقاد سه قرارداد نیروگاهی برای زاهدان، لامرد و فجر ۲ خبر داده است.',
    field:'طراحی، نصب و کنترل پروژه‌های نیروگاهی',
    terms:'نیروگاه|مهندس برق|مهندسی برق|مهندس مکانیک|مهندسی مکانیک|عمران|کنترل پروژه|project control|electrical engineer|mechanical engineer|civil engineer'
  },
  {
    company:'دیجی‌کالا', aliases:['digikala','گروه دیجی کالا','digikala group'], date:'2026-11-22',
    url:'https://www.digikala.com/mag/digikala-online-car-sales/',
    fact:'دیجی‌کالا خرید مستقیم خودروهای صفرکیلومتر را در اپلیکیشن خود راه‌اندازی کرده است.',
    field:'فروش آنلاین و ارتباط با مشتری',
    terms:'فروش|فروشنده|بازاریابی|خدمات مشتریان|پشتیبانی مشتریان|ارتباط با مشتری|توسعه بازار|بازرگانی|sales|marketing|customer support|customer service|ecommerce|e commerce|crm'
  },
  {
    company:'فرادرس', aliases:['faradars'], date:'2026-11-18',
    url:'https://blog.faradars.org/فرادرس-از-مرز-۲۰-هزار-آموزش-عبور-کرد/',
    fact:'فرادرس اعلام کرده که تعداد عنوان‌های آموزش ویدیویی آن از ۲۰ هزار گذشته است.',
    field:'تدریس و تولید محتوای آموزشی',
    terms:'آموزش|تدریس|مدرس|تدوین|تدوینگر|محتوا|teacher|instructor|video editor|instructional design|content'
  },
  {
    company:'ایرانسل', aliases:['mtn irancell','irancell','گسترش الکترونیک ایرانسل'], date:'2026-11-08',
    url:'https://irancell.ir/b/332553/smart-electricity-meter-mou',
    fact:'ایرانسل با همراه اول و توانیر تفاهم‌نامهٔ توسعهٔ زیرساخت هوشمند توزیع برق امضا کرده است.',
    field:'مخابرات، شبکه و اینترنت اشیا',
    terms:'مخابرات|مهندس شبکه|مهندسی شبکه|کارشناس شبکه|اینترنت اشیا|الکترونیک|مهندس برق|telecom|network engineer|iot|electronics|embedded|ccna'
  },
  {
    company:'سپیدار سیستم', aliases:['سپیدار','sepidar','sepidar system'], date:'2026-10-29',
    url:'https://www.systemgroup.net/news/sepidar-cloud/',
    fact:'سپیدار سیستم نسخهٔ ابری نرم‌افزار حسابداری خود را با امکانات ویژهٔ موبایل معرفی کرده است.',
    field:'حسابداری، نرم‌افزار مالی و موبایل',
    terms:'حسابدار|حسابداری|پشتیبانی نرم افزار|مدیر مالی|امور مالی|اندروید|موبایل|accountant|accounting|finance|android|mobile|ios|سپیدار'
  },
  {
    company:'همکاران سیستم', aliases:['system group','systemgroup','گروه همکاران سیستم'], date:'2026-10-28',
    url:'https://www.systemgroup.net/news/baham05/',
    fact:'همکاران سیستم نسل چهارم محصولات خود را بر بستر ابر و با کاربردهای هوش مصنوعی معرفی کرده است.',
    field:'توسعهٔ نرم‌افزار سازمانی، داده و ابر',
    terms:'نرم افزار|داده|هوش مصنوعی|برنامه نویس|مهندس ابر|رایانش ابری|تحلیل سیستم|مدیر محصول|بک اند|فرانت اند|دواپس|erp|data|ai|cloud|software|backend|frontend|devops|product manager|machine learning|sql'
  }
]

const kcDayMs = 86400000
function kcIranDay(now) {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now)
  const part = type => parts.find(p=>p.type===type).value
  return part('year')+'-'+part('month')+'-'+part('day')
}
function kcDailyText(value) {
  return String(value||'').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک')
    .replace(/[\u064b-\u065f]/g,'').replace(/[^a-z0-9\u0621-\u063a\u0641-\u064aپچژگکیآ]+/g,' ').trim()
}
// Opaque, non-security deduplication identifier. No CV, title, employer,
// raw URL, search query or news click is ever persisted by this module.
function kcDailyId(key) {
  let a=2166136261,b=5381
  for(const c of String(key)){
    a=Math.imul(a^c.codePointAt(0),16777619)
    b=Math.imul(b,33)^c.codePointAt(0)
  }
  return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)
}
function kcDailyLive(j, now) {
  if(!j || j.freshness?.refreshDelayed===true || j.refreshDelayed===true || !j.title || !j.saveKey || !j.url || !/^https:\/\/[^/\s]+/i.test(j.url) || j.closed || j.expired)return false
  const age=now-Date.parse(j.checkedAt)
  return age>=0 && age<kcDayMs && (!j.expiresAt || Date.parse(j.expiresAt)>now) &&
    (!j.postedAt || Date.parse(j.postedAt)<=now)
}
function kcDailyPicks(rows,seen,now=Date.now()) {
  const today=kcIranDay(now), used=new Set(), pool=[]
  for(const row of rows) {
    const j=row.j
    if(!kcDailyLive(j,now) || !Number.isFinite(row.score) || row.score<=0)continue
    const id=kcDailyId(j.saveKey)
    if(used.has(id)||seen.has(id))continue
    used.add(id)
    const age=now-Date.parse(j.postedAt)
    // Rotation only between closely ranked jobs. Publication, not a recent
    // re-check, earns a freshness boost. Unknown publication receives none.
    const fresh=age<kcDayMs?7:age<7*kcDayMs?3:0
    const seed=parseInt(kcDailyId(today+':'+id).split('-')[0],36)
    pool.push({j,id,row,weight:row.score+fresh+seed/4294967296*4})
  }
  return pool.sort((a,b)=>b.weight-a.weight||a.id.localeCompare(b.id)).slice(0,3)
}
function kcCompanySignals({profile={},target='',matches=[],jobs=[],employer,now=Date.now()}) {
  const norm = s => kcDailyText(s).replace(/^شرکت /,'').replace(/ /g,'')
  const active = jobs.filter(j=>kcDailyLive(j,now))
  const displayed = new Set(matches.map(r=>r.j.saveKey))
  const query = kcDailyText(target || profile?.role)
  const terms = query || kcDailyText((profile?.skills||[]).join(' '))
  if(!terms)return []
  const date=Date.parse(kcIranDay(now))
  const contains=(hay,needle)=>(' '+hay+' ').includes(' '+needle+' ')
  return kcSignals.filter(s=>{
    const age=(date-Date.parse(s.date))/kcDayMs
    if(!(age>=0 && age<90))return false
    const tags=s.terms.split('|')
    if(!tags.some(t=>contains(terms,t)))return false
    const names=[s.company,...s.aliases].map(norm)
    // Suppress a signal even if an existing similar job is hidden by
    // location, rejections or paging. No inference from a board/source name.
    return !active.some(j=>{
      if(j.employerDisclosed===false)return false
      const name=employer(j)
      if(!name || ![name,j.brand].some(v=>v && names.includes(norm(v))))return false
      const title=kcDailyText(j.title)
      return displayed.has(j.saveKey) || (query && contains(title,query)) || tags.some(t=>contains(title,t))
    })
  }).slice(0,3)
}

function kcDailyCalendar(now=Date.now(), origin='https://karchin.arshiaxbt.workers.dev/') {
  const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
  const tomorrow=Date.parse(kcIranDay(now))+kcDayMs
  let safeUrl='https://karchin.arshiaxbt.workers.dev/'
  try{
    const u=new URL(String(origin||''))
    if((u.protocol==='https:'||u.protocol==='http:')&&!u.username&&!u.password)safeUrl=u.origin+'/'
  }catch{}
  // Iran has UTC+03:30 year-round. No account, address, job or query in file.
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Karchin//Daily//FA',
    'BEGIN:VEVENT','UID:daily-'+stamp(tomorrow)+'@karchin','DTSTAMP:'+stamp(now),
    'DTSTART:'+stamp(tomorrow+330*60000),'DURATION:PT10M','RRULE:FREQ=DAILY;COUNT=30',
    'SUMMARY:مرور گزیدهٔ روز کارچین','URL:'+safeUrl,
    'CLASS:PRIVATE','TRANSP:TRANSPARENT','BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY',
    'DESCRIPTION:مرور گزیدهٔ روز کارچین','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
}

function createDaily({container,getMatches,getJobs,employer,notice,openJob,getProfile,getTarget}){
  const key='kc-daily-v1', seen=new Map()
  let remember=false
  function el(tag,text,cls) {
    const node=document.createElement(tag)
    if(cls)node.className=cls
    if(text)node.textContent=text
    return node
  }
  function button(label,action,fn,context=''){
    const b=el('button',label,'minor')
    b.type='button'
    b.setAttribute('data-daily-action',action)
    if(context)b.setAttribute('aria-label',label+'، '+context)
    b.onclick=fn
    return b
  }
  function read(){
    try{
      const data=JSON.parse(localStorage.getItem(key))
      if(data?.on!==true||!Array.isArray(data.items))return
      remember=true
      for(const item of data.items.slice(-300)){
        if(!Array.isArray(item))continue
        const [id,t]=item
        if(typeof id==='string'&&/^[a-z0-9]{1,7}-[a-z0-9]{1,7}$/.test(id)&&Number.isSafeInteger(t)&&t<=Date.now()&&Date.now()-t<30*kcDayMs)seen.set(id,t)
      }
    }catch{}
  }
  function persist(){
    if(!remember)return
    try{localStorage.setItem(key,JSON.stringify({on:true,items:Array.from(seen)}))}
    catch{remember=false;notice?.('ذخیره در این مرورگر ممکن نشد. سابقه فقط در همین صفحه می‌ماند.')}
  }
  function reset(){
    remember=false
    seen.clear()
    container.replaceChildren()
    try{localStorage.removeItem(key);return true}
    catch{notice?.('دسترسی به حافظهٔ مرورگر برای پاک کردن سابقه ممکن نشد.');return false}
  }
  function calendar(){
    const pageOrigin=typeof location!=='undefined'&&/^https?:$/i.test(location.protocol)?location.origin+'/':undefined
    const file=new Blob([kcDailyCalendar(Date.now(),pageOrigin)],{type:'text/calendar;charset=utf-8'})
    const url=URL.createObjectURL(file)
    const link=el('a');link.href=url;link.download='karchin-daily.ics'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),2000)
    notice?.('فایل را به تقویم اضافه کن. برای لغو، مجموعهٔ رویدادها را از همان تقویم حذف کن.')
  }
  function showDate(t){
    return new Date(t).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran',day:'numeric',month:'long',year:'numeric'})
  }
  function refresh(){
    const now=Date.now(),matches=getMatches()||[],jobs=getJobs()||[]
    const oldSize=seen.size
    for(const [id,t] of seen)if(now-t>=30*kcDayMs)seen.delete(id)
    if(seen.size!==oldSize)persist()
    const picks=kcDailyPicks(matches,seen,now)
    const profile=getProfile?.(),targetText=getTarget?.()
    const signals=kcCompanySignals({matches,jobs,employer,profile,target:targetText,now})
    const activeEmployers=[]
    if(!signals.length&&jobs.length){
      const displayed=new Set(matches.map(r=>r.j.saveKey))
      const queryWords=kcDailyText(targetText||profile?.role).split(' ').filter(w=>w.length>1)
      const skillWords=(profile?.skills||[]).map(s=>kcDailyText(s)).filter(Boolean)
      const terms=[...new Set([...queryWords,...skillWords])]
      const byCompany=new Map()
      for(const j of jobs){
        if(!kcDailyLive(j,now)||displayed.has(j.saveKey)||j.employerDisclosed===false)continue
        const name=employer(j)
        if(!name)continue
        if(terms.length){
          const hay=' '+kcDailyText([j.title,...(j.skills||[]),...(j.requiredSkills||[]),...(j.preferredSkills||[])].join(' '))+' '
          if(!terms.some(t=>hay.includes(' '+t+' ')))continue
        }
        const normKey=kcDailyText(name).replace(/^شرکت /,'').replace(/ /g,'')
        if(!normKey)continue
        const existing=byCompany.get(normKey)||{company:name,count:0,sampleTitle:j.title,sampleUrl:j.url,city:j.city||''}
        existing.count++
        byCompany.set(normKey,existing)
      }
      activeEmployers.push(...[...byCompany.values()].sort((a,b)=>b.count-a.count).slice(0,3))
    }
    const head=el('h3','گزیدهٔ '+showDate(now)+' به وقت ایران')
    head.tabIndex=-1
    const cards=el('div');cards.setAttribute('data-daily','picks')
    cards.append(head,el('p','تا سه آگهی از همین نتایج با توجه به تناسب، تاریخ انتشار و سابقهٔ مرور در این بخش. گزینه‌های هم‌رتبه ممکن است هر روز تغییر کنند.','muted'))
    for(const {j,id,row} of picks){
      const name=employer(j)||'کارفرما مشخص نیست'
      const context=j.title+'، '+name
      const block=el('div','', 'box')
      const title=el('bdi',j.title)
      const actions=el('div','','row')
      const skill=(row.reqHit||[])[0]||(row.hit||[])[0]
      function mark(open){
        const latest=(getMatches()||[]).find(r=>r.j.saveKey===j.saveKey)
        if(!latest||!kcDailyLive(latest.j,Date.now())){
          refresh();notice?.('این مورد دیگر در نتایج فعال نیست.');return
        }
        seen.set(id,Date.now())
        if(seen.size>300)seen.delete(seen.keys().next().value)
        persist();refresh()
        if(open)openJob(latest.j)
        else container.querySelector('[data-daily="picks"] h3')?.focus()
      }
      actions.append(button('دیدن در نتایج','open',()=>mark(true),context),button('دیدم','seen',()=>mark(false),context))
      block.append(title,el('p',name+' · '+(j.city||'شهر نامشخص')),
        el('p',j.postedAt?'انتشار '+showDate(j.postedAt):'انتشار نامشخص · بررسی '+showDate(j.checkedAt),'muted'))
      if(skill)block.append(el('span','مهارت مشترک · '+skill,'badge'))
      block.append(actions);cards.append(block)
    }
    if(!picks.length)cards.append(el('p',matches.length?'از نتایج کنونی، آگهی معتبر و ندیده‌ای در گزیده باقی نمانده است.':'با شرط‌های کنونی آگهی متناسبی برای گزیده نداریم.'))
    const controls=el('div','','row')
    if(!remember)controls.append(button('ذخیرهٔ سابقه روی این دستگاه','remember',()=>{remember=true;persist();refresh()}))
    if(remember||seen.size)controls.append(button('پاک کردن سابقه و توقف ذخیره','forget',()=>{reset();refresh()}))
    const history=el('p',remember?'ذخیرهٔ شناسهٔ آگهی‌های دیده‌شده در این مرورگر فعال است.':'سابقه فعلاً فقط تا بستن صفحه می‌ماند. با انتخاب ذخیره، حداکثر ۳۰۰ شناسه و زمان مشاهده تا ۳۰ روز در همین مرورگر می‌ماند.','muted')
    const leads=el('div');leads.setAttribute('data-daily','signals')
    leads.append(el('h3','نشانه‌های توسعهٔ شرکت‌ها'),el('p','خبرهای مرتبط با حوزهٔ کاری تو در ۹۰ روز اخیر، جدا از نتایج استخدام. برای این شرکت‌ها در فهرست بررسی‌شده آگهی متناسب پیدا نکردیم. خبر توسعه تضمین استخدام نیست.','muted'))
    for(const s of signals){
      const b=el('div','','box')
      const a=el('a','خبر رسمی '+s.company+' ↗','minor')
      a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer'
      b.append(el('strong',s.company),el('p',s.fact),el('p','حوزهٔ مرتبط · '+s.field),
        el('p','انتشار '+showDate(s.date)+' · نمایش تا '+showDate(Date.parse(s.date)+89*kcDayMs),'muted'),a)
      leads.append(b)
    }
    if(!signals.length&&activeEmployers.length){
      leads.append(el('p','شرکت‌های فعال در حوزهٔ مرتبط در فهرست امروز','muted'))
      for(const item of activeEmployers){
        const b=el('div','','box')
        b.append(el('strong',item.company),
          el('p',item.count.toLocaleString('fa-IR')+' آگهی فعال در فهرست امروز'+(item.city?' · '+item.city:'')),
          el('p','نمونهٔ آگهی · '+item.sampleTitle,'muted'))
        if(/^https:\/\/[^/\s]+/i.test(item.sampleUrl)){
          const a=el('a','مشاهدهٔ آگهی در '+item.company+' ↗','minor')
          a.href=item.sampleUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer'
          b.append(a)
        }
        leads.append(b)
      }
    }else if(!signals.length)leads.append(el('p','در گزیدهٔ خبرها نشانهٔ تازه و مرتبطی نداریم.'))
    const timer=el('details','','extra')
    timer.append(el('summary','یادآور اختیاری تقویم'),el('p','از فردا هر روز ساعت ۹ صبح تهران، به مدت ۳۰ روز. فایل فقط زمان و لینک عمومی کارچین را دارد. برای لغو، رویدادهای تکراری را از تقویم حذف کن.','muted'),
      button('دریافت فایل تقویم','calendar',calendar))
    container.replaceChildren(cards,history,controls,timer,leads)
  }
  read()
  return {refresh,reset,close(){container.replaceChildren()}}
}

export { createDaily, kcDailyPicks, kcCompanySignals, kcIranDay, kcDailyCalendar, kcDailyId }
