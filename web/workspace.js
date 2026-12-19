// Browser-only workspace. No resume, draft or interview text is persisted.
function createWorkspace(opts) {
  const root=opts.container, key='karchin-workspace-1'
  const tabs=['پیگیری درخواست‌ها','جست‌وجوهای من','آمادگی درخواست','داده‌های من']
  const stages=['ذخیره‌شده','آمادهٔ درخواست','ارسال‌شده','مصاحبه','پیشنهاد','بسته‌شده','پاسخ دریافت شد','انصراف']
  const day=(d=new Date())=>new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
  const addDays=(n,base=new Date())=>{const d=new Date(+base);d.setDate(d.getDate()+n);return day(d)}
  const dt=s=>s?new Date(s+'T12:00:00').toLocaleDateString('fa-IR'):'—'
  const dtJalali=s=>{
    if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s))return '—'
    const d=new Date(s+'T12:00:00')
    if(!Number.isFinite(+d))return '—'
    try{return d.toLocaleDateString('fa-IR-u-ca-persian',{day:'numeric',month:'long',year:'numeric'})}
    catch{return d.toLocaleDateString('fa-IR')}
  }
  const num=n=>n.toLocaleString('fa-IR')
  const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\s‌-]+/g,' ').trim()
  const id=j=>String(j.saveKey||j.url||j.id||'')
  const valid=j=>j&&j.title&&/^https:\/\/[^/\s]+[/?#]/i.test(j.url)
  const stale=j=>!!j.expiresAt&&Date.parse(j.expiresAt)<=Date.now()
  const list=()=>Array.from(new Map((opts.getJobs()||[]).filter(valid).map(j=>[id(j),j])).values())
  const tokens=j=>[...new Set([...(j.requiredSkills||[]),...(j.skills||[]),...(j.preferredSkills||[])].filter(s=>typeof s==='string'&&s.trim()))]
  const has=(s,w)=>(' '+norm(s).replace(/[،؛,()؛:/]/g,' ')+' ').includes(' '+norm(w)+' ')
  const matches=(s,j)=>(!s.remote||j.remote===true)&&(!s.city||norm(s.city)===norm(j.city))&&norm(j.title).includes(norm(s.role))&&(!s.skill||has([j.title,...tokens(j),j.description].join(' '),s.skill))
  const vacant=()=>({tracks:[],searches:[]})
  let readFailed=false
  function read(){
    try{
      const a=JSON.parse(localStorage.getItem(key)||'null')||vacant()
      if(!Array.isArray(a.tracks)||!Array.isArray(a.searches))throw Error()
      return a
    }catch{readFailed=true;return vacant()}
  }
  let db=read(), tab=0, job=null, editing=null, searchEdit=null, view='', draft={}, picker=''
  function say(s){status.textContent=s;opts.notice?.(s)}
  function persist(next){
    try{if(readFailed)throw Error();localStorage.setItem(key,JSON.stringify(next));db=next;return true}
    catch{say('ذخیره انجام نشد. فضای مرورگر یا دسترسی به حافظه را بررسی کن.');return false}
  }
  function el(tag,txt,cls){
    const e=document.createElement(tag)
    if(txt!=null)e.textContent=txt
    if(cls)e.className=cls
    return e
  }
  const box=(...nodes)=>{const b=el('div',null,'wk-box');b.append(...nodes);return b}
  const row=(...nodes)=>{const b=el('div',null,'wk-row');b.append(...nodes);return b}
  const p=t=>el('p',t)
  const h=t=>el('h3',t)
  function btn(t,fn,cls=''){
    const e=el('button',t,cls);e.type='button';e.onclick=fn;return e
  }
  function input(label,v='',kind='text',max=100){
    const wrap=el('label'), e=el(kind==='area'?'textarea':'input')
    if(kind!=='area')e.type=kind
    if(kind==='checkbox')e.checked=!!v
    else{e.value=v||'';e.maxLength=max;e.dir='auto';e.autocomplete='off'}
    if(kind==='checkbox'){wrap.className='wk-check';wrap.append(e,label)}
    else wrap.append(label,e)
    return {wrap,e,get:()=>kind==='checkbox'?e.checked:e.value.trim()}
  }
  function dateInput(label,v='',{chips=[0,4,7],onUpdate}={}){
    const f=input(label,v,'date')
    const wrap=el('div',null,'wk-datefield')
    const jdate=el('span','','wk-jdate')
    const chipBtns=chips.map(n=>btn(n===0?'امروز':'+'+num(n)+' روز',()=>{
      if(f.e.disabled)return
      f.e.value=addDays(n)
      sync()
      onUpdate?.()
    },'wk-chip'))
    const qrow=el('div',null,'wk-row wk-qdates')
    qrow.append(...chipBtns)
    function sync(){
      jdate.textContent=f.e.value?'شمسی: '+dtJalali(f.e.value):'شمسی: —'
      for(const b of chipBtns)b.disabled=f.e.disabled
    }
    f.e.addEventListener('input',()=>{sync();onUpdate?.()})
    f.e.addEventListener('change',()=>{sync();onUpdate?.()})
    sync()
    wrap.append(f.wrap,jdate,qrow)
    return {wrap,e:f.e,get:f.get,sync}
  }
  function confirmInline(trigger,promptText,confirmLabel,onConfirm,danger=true){
    const parent=trigger.parentElement
    if(!parent)return
    const wrap=el('span',null,'wk-row wk-confirm')
    wrap.setAttribute('role','group')
    wrap.setAttribute('aria-label',promptText)
    const msg=el('span',promptText,'wk-confirm-msg')
    const yes=btn(confirmLabel,()=>onConfirm(),danger?'wk-delete':'wk-primary')
    const restore=()=>{wrap.replaceWith(trigger);trigger.focus()}
    const no=btn('انصراف',restore)
    wrap.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();restore()}})
    wrap.append(msg,yes,no)
    trigger.replaceWith(wrap)
    no.focus()
  }
  function select(label,items,v){
    const wrap=el('label'),e=el('select')
    for(const [value,text] of items){const option=el('option',text);option.value=value;e.append(option)}
    e.value=v;wrap.append(label,e);return {wrap,e}
  }
  const status=el('p',null,'wk-status');status.setAttribute('aria-live','off')
  const style=el('style')
  const ns='#karchin .kc-workspace'
  style.textContent=(
    '@{max-width:820px;margin:0 auto;padding:12px 2px 48px;line-height:1.85;overflow-wrap:anywhere;color:var(--ink,#163936)}'+
    '@ .wk-box{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding:clamp(12px,3vw,23px);background:var(--paper,white);border:1px solid var(--line,#ccdeda);border-radius:18px;margin:14px 0}'+
    '@ #kc-introtitle{font-size:1.25rem;line-height:1.5} @ #kc-introtext,@ #kc-followtext{line-height:1.9;padding:12px;min-height:12rem;background:var(--paper,white)} @ #kc-evidence{background:#effbf3;border-color:#addacc} @ #kc-evidence p{color:#224c40} @ #kc-followpanel{scroll-margin-top:18px} @ #kc-achievement{min-height:84px} @ #kc-destination{gap:6px} @ #kc-destination bdi{font-weight:700}'+
    '@ .wk-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}'+
    '@ .wk-datefield{display:grid;gap:4px;min-width:0;align-content:start} @ .wk-jdate{font-size:.86rem;color:#2b574e} @ .wk-qdates{margin:2px 0 0;gap:6px} @ button.wk-chip{min-height:36px;padding:4px 10px;font-size:.84rem;border-radius:10px}'+
    '@ .wk-confirm{padding:6px 10px;border:1px solid #d5b4b1;border-radius:12px;background:#fff8f7} @ .wk-confirm-msg{font-size:.9rem;font-weight:600;color:#6e211c}'+
    '@ :is(p,h2,h3){margin:0;text-align:start;line-height:1.85} @ h2{font-size:1.44rem} @ h3{font-size:1.1rem} @ p{font-size:.94rem;color:#375951}'+
    '@ :is(button,a){display:inline-flex;justify-content:center;align-items:center;color:#08574a;min-height:44px;background:white;border:1px solid #bad5ce;font:inherit;font-weight:600;font-size:.93rem;border-radius:12px;padding:7px 12px;cursor:pointer}'+
    '@ :is(button,a):hover{background:#e4f6ed} @ button.wk-primary{background:#084f43;color:white} @ button.wk-delete{color:#962c26}'+
    '@ label{display:grid;gap:4px;min-width:0;font-weight:600;font-size:.94rem} @ label.wk-check{display:flex;align-items:center;gap:8px;min-height:44px}'+
    '@ :is(input:not([type=checkbox]),select,textarea){margin:0;width:100%;min-width:0;max-width:100%;box-sizing:border-box;background:#fbfdfc;color:#153e35;font:inherit;font-size:16px;font-weight:400;border:1px solid #83a8a1;border-radius:10px;min-height:46px;padding:9px}'+
    '@ input[type=checkbox]{width:20px;height:20px} @ textarea{min-height:112px;resize:vertical} @ :focus-visible{outline:3px solid #148269;outline-offset:3px}'+
    '@ .wk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,215px),1fr));gap:12px} @ .wk-active{border-inline-start:4px solid #007459} @ .wk-status:not(:empty),@ [role=status]:not(:empty){padding:10px;background:#edf9d9;border-radius:10px} @ [hidden]{display:none!important}'
  ).replace(/@/g,ns)
  root.classList.add('kc-workspace')
  function paint(focus=true){
    clearOutreach()
    const title=el('h2',tabs[tab]);title.tabIndex=-1
    const nav=row(...tabs.map((s,i)=>{const b=btn(s,()=>go(i),i===tab?'wk-primary':'');if(i===tab)b.setAttribute('aria-current','page');return b}))
    root.replaceChildren(style,row(btn('بازگشت به کارچین',()=>{close();opts.back()})),title,nav,status)
    status.textContent=readFailed?'حافظهٔ مرورگر در دسترس نیست. ذخیره‌سازی غیرفعال است.':''
    if(tab===0)tracker()
    if(tab===1)searches()
    if(tab===2)prep()
    if(tab===3)privacy()
    if(focus){title.focus({preventScroll:true});root.scrollIntoView({block:'start'})}
  }
  function go(i){tab=i;editing=null;searchEdit=null;view='';paint()}
  function link(j){
    if(!valid(j))return p('پیوند آگهی در دسترس نیست.')
    const a=el('a',j.applyOnBoard?'مشاهده در صفحهٔ استخدام شرکت ↗':'مشاهدهٔ آگهی ↗')
    a.href=j.url;a.target='_blank';a.rel='noopener noreferrer'
    a.setAttribute('aria-label',a.textContent+' '+j.title+' در پنجرهٔ جدید')
    return a
  }
  const nameParts=j=>[j.facts?.title||j.title,j.company,j.facts?.city||j.city].filter(Boolean)
  const name=j=>nameParts(j).join(' · ')
  // Treat listing text as data. Remove direction overrides only in the rendered board.
  const boardParts=j=>nameParts(j).map(value=>String(value).replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,''))
  const boardName=j=>boardParts(j).join(' · ')
  function appendBoardName(node,j){
    boardParts(j).forEach((value,i)=>{
      if(i)node.append(' · ')
      const part=el('bdi')
      part.dir='auto'
      // Keep suffix punctuation attached even when a Persian word starts the title.
      for(const [index,text] of value.split(/(C\+\+\d*|[CF]#|\.NET)/i).entries()){
        if(!text)continue
        if(index%2){
          const token=el('bdi',text)
          token.dir='ltr'
          part.append(token)
        }else part.append(text)
      }
      node.append(part)
    })
    return node
  }
  // One in-memory draft per posting, never persisted with tracker records.
  const drafts=new Map()
  let outreach=null
  function clearOutreach(){outreach?.clear();outreach=null}
  function trackChange(j,expected,change){
    const saved=read()
    const previous=saved.tracks.find(t=>id(t)===id(j))
    if(readFailed||JSON.stringify(previous)!==JSON.stringify(expected)){
      say('وضعیت تغییر کرده یا حافظه در دسترس نیست. بخش پیگیری را دوباره باز کن.')
      return false
    }
    const tracks=saved.tracks.filter(t=>id(t)!==id(j))
    if(change)tracks.unshift(change)
    return persist({...saved,tracks})
  }
  const canFollow=stage=>Number(stage)<3
  function blankTrack(j){
    const fresh=typeof captureJobFacts==='function'&&list().find(x=>id(j)===id(x)&&x.url===j.url&&!stale(x))
    const record={title:j.title,company:j.company,city:j.city,url:j.url,saveKey:id(j),applyOnBoard:!!j.applyOnBoard,stage:0,dates:[]}
    if(fresh)record.facts=captureJobFacts(fresh)
    return record
  }
  function clearDrafts(){
    clearOutreach()
    drafts.clear();draft={};job=null;snippets=[]
    if(root.hidden)root.replaceChildren()
    else if(tab===2)paint(false)
  }
  function choose(j){
    if(job&&Object.keys(draft).length)drafts.set(id(job),draft)
    if(!job||!j||id(job)!==id(j))draft=j?(drafts.get(id(j))||{}):{}
    job=j;return true
  }
  function pick(){
    const query=input('یافتن آگهی با عنوان یا نام شرکت',picker)
    const sel=select('انتخاب آگهی، نشان‌شده‌ها در ابتدای فهرست',[],'')
    const items=[...new Map([...(opts.getSaved?.()||[]),...list()].filter(j=>valid(j)&&!stale(j)).map(j=>[id(j),j])).values()]
    function update(){
      picker=query.get();sel.e.replaceChildren()
      for(const j of items.filter(j=>norm(name(j)).includes(norm(picker)))){
        const o=el('option',name(j));o.value=id(j);sel.e.append(o)
      }
      if(job&&Array.from(sel.e.options).some(o=>o.value===id(job)))sel.e.value=id(job)
      if(!sel.e.options.length)sel.e.append(el('option','موردی پیدا نشد'))
    }
    query.e.oninput=update;update()
    const use=fn=>()=>{const j=items.find(x=>id(x)===sel.e.value);if(j&&choose(j))fn(j);else if(!j)say('یک آگهی انتخاب کن.')}
    return box(query.wrap,sel.wrap,row(btn('ثبت یا ویرایش وضعیت',use(edit),'wk-primary'),btn('آمادگی برای این شغل',use(()=>go(2)))))
  }
  function edit(j){
    editing=db.tracks.find(t=>id(t)===id(j))||blankTrack(j)
    tab=0;paint()
  }
  function reminder(t){
    // Floating all-day event. No employer, note or resume metadata leaves the page.
    const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
    const date=t.follow.replace(/-/g,'')
    const content=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Karchin//Follow-up//FA','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@karchin','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+date,'SUMMARY:پیگیری درخواست شغلی در کارچین','CLASS:PRIVATE','TRANSP:TRANSPARENT','BEGIN:VALARM','TRIGGER:PT9H','ACTION:DISPLAY','DESCRIPTION:پیگیری درخواست شغلی','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
    const url=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}))
    const a=el('a');a.href=url;a.download='karchin-'+date+'.ics';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),2000)
    say('فایل را در تقویم دلخواهت باز کن و زمان اعلان را بررسی کن. نام شرکت و یادداشت‌ها در آن نیست.')
  }
  function fileReference(text){
    if(typeof text!=='string'||!text)return ''
    if(/^[^:\\/<>@?*|\u0000-\u001f]{1,140}\.(?:pdf|docx|txt)$/i.test(text))return text
    let url
    try{url=new URL(text)}catch{return null}
    if(url.protocol!=='https:'||url.port||url.username||url.password||url.search||url.hash||text.length>500||/[@\\]|%40/i.test(text))return null
    if(!/^[A-Za-z0-9.-]+\.[a-z]{2,}$/.test(url.hostname)||/(^|\.)(linkedin\.com|localhost|local)$/.test(url.hostname))return null
    const doc=/\.(pdf|docx|txt)$/i.test(url.pathname)
    const drive=/^(?:drive|docs)\.google\.com$/.test(url.hostname)&&/^\/(?:document|file)\/d\/[\w-]+(?:\/(?:view|edit))?\/?$/.test(url.pathname)
    return doc||drive?url.href:null
  }
  const returnKey='karchin-local-return-1'
  const elapsed=(from,to)=>Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000)
  function returnState(){
    try{const s=JSON.parse(localStorage.getItem(returnKey)||'null');return s&&Number.isInteger(elapsed(s.start,day()))?s:null}catch{return null}
  }
  function markReturn(){
    if(document.hidden)return
    const s=returnState()
    if(!s)return
    const age=elapsed(s.start,day())
    if(age<1||age>7||s.days.includes(age))return
    s.days.push(age)
    try{localStorage.setItem(returnKey,JSON.stringify(s))}catch{}
  }
  markReturn()
  document.addEventListener('visibilitychange',markReturn)
  window.addEventListener('pageshow',markReturn)
  function localStats(){
    markReturn()
    const heading=h('بازگشت هفت‌روزه در همین مرورگر')
    const text=p('اختیاری است. فقط تاریخ شروع و شمارهٔ روزهای مراجعه در هفت روز بعد را روی این دستگاه نگه می‌داریم. این آمار شخصی است، از آن برای شناسایی یا ارسال پیام استفاده نمی‌شود.')
    const available=returnState()
    const action=btn(available?'لغو و پاک کردن آمار بازگشت':'با ذخیرهٔ محلی موافقم، شروع کن',()=>{
      try{
        if(available)localStorage.removeItem(returnKey)
        else localStorage.setItem(returnKey,JSON.stringify({start:day(),days:[]}))
        paint(false)
      }catch{say('ذخیره یا پاک‌سازی آمار در این مرورگر ممکن نبود.')}
    })
    let result='داده نداریم. هنوز اندازه‌گیری شروع نشده است.'
    if(available){
      const n=elapsed(available.start,day()),days=available.days
      result='شروع '+dt(available.start)+' · '+(n<7?'هفته کامل نشده است. ':'')+
        (days.length?'بازگشت در '+num(days.length)+' روز از هفت روز بعد از شروع. ':n>7?'در این هفت روز بازگشتی ثبت نشد. ':'هنوز بازگشتی ثبت نشده است. ')+
        (days.includes(7)?'روز هفتم برگشتی.':n>7?'در روز هفتم مراجعه‌ای ثبت نشد.':'نتیجهٔ روز هفتم هنوز مشخص نیست.')
    }
    root.append(box(heading,p(result),text,action))
  }
  function conversion(){
    const sent=db.tracks.filter(t=>{const d=elapsed(t.dates[2],day());return d>=0&&d<30})
    const reached=sent.filter(t=>t.dates[3]&&t.dates[3]>=t.dates[2]&&t.dates[3]<=day())
    return box(h('از درخواست تا مصاحبه در ۳۰ روز اخیر'),p(sent.length?num(reached.length)+' مصاحبه از '+num(sent.length)+' درخواست با تاریخ ارسال ثبت‌شده ('+num(Math.round(100*reached.length/sent.length))+'٪).':'داده نداریم. در این بازه درخواست با تاریخ ارسال ثبت نشده است.'),p('مبنای شمارش، تاریخ ارسال‌هایی است که از ۲۹ روز پیش تا امروز خودت ثبت کرده‌ای. فقط مصاحبه‌های ثبت‌شده پس از ارسال یا همان روز تا امروز شمرده می‌شوند.'))
  }

  function tracker(){
    root.append(p('باز کردن آگهی به معنی ارسال درخواست نیست. فقط ثبت دستی تو وضعیت را تغییر می‌دهد.'))
    if(editing){
      const t=editing, st=select('مرحلهٔ فعلی',stages.map((s,i)=>[String(i),s]),String(t.stage))
      const dates=stages.map((s,i)=>dateInput(s,t.dates[i]||(i===t.stage?day():''),{chips:[0]}))
      st.e.onchange=()=>{const d=dates[+st.e.value];if(!d.e.value){d.e.value=day();d.sync()}}
      const follow=dateInput('موعد پیگیری بعدی',canFollow(t.stage)?t.follow:'',{chips:[0,4,7]})
      const syncFollow=()=>{follow.e.disabled=!canFollow(st.e.value);if(follow.e.disabled)follow.e.value='';follow.sync()}
      st.e.addEventListener('change',syncFollow);syncFollow()
      const version=input('برچسب نسخهٔ رزومه، اختیاری',t.version)
      const ref=input('نام فایل یا نشانی HTTPS سند، اختیاری',t.fileReference,'text',500)
      ref.e.placeholder='resume-v2.pdf'
      ref.e.spellcheck=false
      const consent=input('اجازه می‌دهم این ارجاع در همین مرورگر و خروجی شخصی ذخیره شود.',false,'checkbox')
      const note=input('یادداشت خصوصی، اختیاری',t.note,'area',2000)
      const grid=row(...dates.map(d=>d.wrap),follow.wrap);grid.className='wk-grid'
      function save(){
        const stage=+st.e.value, values=dates.map(d=>d.get())
        if(!values[stage]||values.some(s=>s&&s>day()))return say('تاریخ مرحلهٔ فعلی و رویدادهای انجام‌شده باید امروز یا پیش‌تر باشد.')
        if(!t.dates.length&&stage>0&&values[0]===day()&&values[stage]<day())values[0]=''
        const known=values.slice(0,6).filter(Boolean)
        if(known.some((d,i)=>i&&d<known[i-1]))return say('ترتیب تاریخ‌های مراحل را بررسی کن.')
        const reference=fileReference(ref.get())
        if(reference===null)return say('نام فایل PDF، DOCX یا TXT یا نشانی امن و مستقیم سند را وارد کن. لینک پروفایل، رمز و پارامتر مجاز نیست.')
        if(reference&&reference!==t.fileReference&&!consent.get())return say('اجازهٔ ذخیره را بزن یا کادر ارجاع را خالی کن.')
        const rec={...t,fileReference:reference,stage,dates:values,follow:canFollow(stage)?follow.get():'',nextFollow:stage===2&&t.stage===2&&t.follow===follow.get()&&t.dates[2]===values[2]?t.nextFollow||'':'',version:version.get(),note:note.get()}
        if(persist({...db,tracks:[rec,...db.tracks.filter(x=>id(x)!==id(t))]})){go(0);say('وضعیت در همین مرورگر ذخیره شد.')}
      }
      root.append(box(h(name(t)),st.wrap,p('تاریخ مراحل انجام‌شده را وارد کن. تاریخ‌ها در ورودی میلادی‌اند. تاریخ‌های خالی در آمار شمرده نمی‌شوند. با ثبت پاسخ، مصاحبه، پیشنهاد، انصراف یا بستن درخواست، یادآور کارچین متوقف می‌شود. رویدادهای تقویم شخصی را جداگانه تغییر بده.'),grid,version.wrap,ref.wrap,p('کارچین فایل را دریافت یا باز نمی‌کند. نشانی محرمانه وارد نکن. برای حذف، کادر را خالی و ذخیره کن.'),consent.wrap,note.wrap,p('با ذخیره، اطلاعات درخواست و مشخصات عمومی آگهی جدید برای مقایسهٔ تغییرات روی همین دستگاه می‌مانند. در دستگاه مشترک یادداشت حساس وارد نکن.'),row(btn('ذخیره در مرورگر',save,'wk-primary'),btn('انصراف',()=>go(0)))))
      return
    }
    const metrics=el('div'), pickerBox=pick()
    let board
    function redrawMetrics(){
      metrics.replaceChildren(conversion())
      if(!db.tracks.length)return
      const sent=db.tracks.filter(t=>t.dates[2]), interviewed=sent.filter(t=>t.dates[3])
      metrics.append(box(h('روند شخصی · تمام تاریخ‌های ثبت‌شده'),p(stages.map((s,i)=>s+' '+num(db.tracks.filter(t=>t.stage===i).length)).join(' · ')),p(sent.length?'از '+num(sent.length)+' ارسال ثبت‌شده، '+num(interviewed.length)+' مورد تاریخ مصاحبه دارند ('+num(Math.round(100*interviewed.length/sent.length))+'٪).':'برای محاسبهٔ نرخ مصاحبه، تاریخ ارسال را ثبت کن.')))
    }
    function boardChange(t,expected,after){
      if(!trackChange(t,expected,after))return false
      redrawMetrics()
      return true
    }
    redrawMetrics()
    if(db.tracks.length&&typeof createBoard==='function'){
      board=createBoard({tracks:db.tracks,jobs:list(),id,name:boardName,appendBoardName,norm,stages,day,dt,num,
        el,p,h,row,btn,input,select,say,trackChange:boardChange,render:trackCard})
      root.append(row(btn('افزودن درخواست',()=>pickerBox.querySelector('input')?.focus()),btn('آمار من',()=>{metrics.tabIndex=-1;metrics.focus()})),board)
    }
    root.append(pickerBox,metrics)
    const dueNow=db.tracks.filter(t=>canFollow(t.stage)&&t.follow&&t.follow<=day())
    if(!board&&dueNow.length)root.append(box(h(num(dueNow.length)+' پیگیری سررسیدشده'),p('پیش از پیگیری دوباره، پاسخ‌های جدیدت را بررسی کن.')))
    if(!db.tracks.length){root.append(p('هنوز درخواستی ثبت نکرده‌ای. یک آگهی انتخاب کن تا مرحله و موعد پیگیری را مشخص کنی.'));return}
    // Keep the editor usable when the standalone workspace is loaded without the inline module.
    if(!board)for(const t of db.tracks)root.append(trackCard(t,list().find(j=>id(j)===id(t)&&!stale(j))))
    function trackCard(t,current,onAccept){
      const b=box(appendBoardName(h(''),t),p(stages[t.stage]+' · '+dt(t.dates[t.stage])))
      // Accepted listing facts can change. Keep the original application intact.
      const original={title:t.title,company:t.company,city:t.city}
      if(norm(name(original))!==norm(name(t)))b.append(appendBoardName(p('هنگام ثبت درخواست · '),original))
      if(!current)b.append(p('در فهرست فعال نیست. وضعیت را از کارفرما بررسی کن.'))
      if(current&&onAccept&&typeof jobChangesControl==='function'){
        const changes=jobChangesControl({track:t,current,onAccept})
        if(changes)b.append(changes)
      }
      if(t.follow&&canFollow(t.stage))b.append(p((t.follow<=day()&&canFollow(t.stage)?'موعد رسیده · ':'پیگیری · ')+dt(t.follow)))
      if(t.follow&&t.stage===2&&typeof outreachAction==='function'){
        if(t.nextFollow)b.append(p('موعد دوم · '+dt(t.nextFollow)))
        function finish(action){
          const changed=outreachAction(t,action,day())
          if(changed&&trackChange(t,t,changed)){
            go(0);say(changed.follow?'موعد بعدی · '+dt(changed.follow):'موعدهای کارچین متوقف شدند. تغییر تقویم شخصی جداگانه است.')
          }
        }
        const controls=row()
        if(t.follow<=day())controls.append(btn('پیگیری انجام شد',()=>finish('done')))
        const stopBtn=btn('توقف موعدها',()=>confirmInline(stopBtn,'آیا مطمئنی؟ موعدهای این درخواست متوقف شوند؟','تأیید توقف',()=>finish('stop')))
        controls.append(stopBtn)
        b.append(controls)
      }
      if(t.follow&&t.follow>=day()&&canFollow(t.stage))b.append(btn('دریافت یادآور تقویم پیگیری (ICS)',()=>reminder(t)))
      if(t.version)b.append(p('نسخهٔ رزومه · '+t.version))
      if(t.fileReference&&fileReference(t.fileReference)){
        const label=p('ارجاع محلی به نسخه · '+t.fileReference)
        label.dir='auto';label.style.overflowWrap='anywhere';b.append(label)
      }
      if(t.note)b.append(p(t.note))
      const delTrackBtn=btn('حذف',()=>confirmInline(delTrackBtn,'آیا مطمئنی؟ این پیگیری و یادداشت حذف شود؟','تأیید حذف',()=>{if(trackChange(t,t,null))go(0)}),'wk-delete')
      b.append(row(btn('ویرایش',()=>edit(t)),btn('آمادگی',()=>{if(choose(current||t)){draft.mode=0;go(2)}}),...(current?[btn('پیام و پیگیری',()=>{choose(current);draft.mode=1;draft.showFollow=true;go(2)})]:[]),link(t),delTrackBtn))
      // Preserve the visible label for speech input, then identify the specific application.
      for(const control of b.querySelectorAll('button,a,summary')){
        const suffix=control.tagName==='A'?' در پنجرهٔ جدید':''
        control.setAttribute('aria-label',control.textContent.trim()+' برای '+boardName(t)+suffix)
      }
      return b
    }
  }

  const results=s=>list().filter(j=>matches(s,j))
  const unseen=s=>results(s).filter(j=>!stale(j)&&!s.seen.includes(id(j)))
  function saveSearch(s){
    const next={...db,searches:[s,...db.searches.filter(x=>x.uid!==s.uid)]}
    return persist(next)
  }
  // Browser alerts are local, opt-in and never include a title, query or employer.
  function notificationControls(){
    const canNotify=typeof globalThis.Notification==='function'&&typeof Notification.requestPermission==='function'
    const enabled=db.browserAlerts===true&&canNotify&&Notification.permission==='granted'
    const b=btn(enabled?'خاموش کردن اعلان مرورگر':'فعال کردن اعلان مرورگر',async()=>{
      b.disabled=true
      try{
        if(!enabled&&await Notification.requestPermission()!=='granted'){say('اجازهٔ اعلان داده نشد. یادآوری داخل صفحه برقرار است.');return}
        if(!b.isConnected)return
        if(persist({...read(),browserAlerts:!enabled})){paint(false);say(enabled?'اعلان مرورگر خاموش شد.':'اعلان مرورگر برای یادآوری‌های فعال روشن شد.')}
      }catch{say('اعلان در این مرورگر ممکن نیست. یادآوری داخل صفحه برقرار است.')}
      finally{b.disabled=false}
    })
    b.id='kc-notify';b.disabled=!canNotify;b.setAttribute('aria-pressed',String(enabled))
    root.append(box(b,p(canNotify?'اختیاری · هنگام بررسی فهرست در برگهٔ باز و فعال، فقط یک پیام عمومی روی این دستگاه نمایش می‌دهیم. زمان‌بندی و توقف هر جست‌وجو را جداگانه تنظیم کن.':'اعلان سیستم در این مرورگر پشتیبانی نمی‌شود. یادآوری داخل صفحه در دسترس است.')))
  }
  function searches(){
    root.append(p('فقط معیارهایی که خودت می‌نویسی ذخیره می‌شوند. نام شخص، شماره تماس یا متن رزومه وارد نکن. یادآوری داخل همین صفحه و هنگام به‌روزرسانی فهرست انجام می‌شود. ایمیل یا پیام پس‌زمینه‌ای ارسال نمی‌شود.'))
    if(searchEdit){
      const s=searchEdit,n=input('نام جست‌وجو',s.name),role=input('عبارت در عنوان شغل',s.role),skill=input('مهارت در آگهی',s.skill),city=input('نام دقیق شهر',s.city),remote=input('فقط دورکاری قطعی',s.remote,'checkbox')
      const alerts=select('یادآوری داخل کارچین',[['off','خاموش'],['poll','در هر بررسی با نتیجهٔ تازه'],['daily','حداکثر یک بار در روز'],['pause','توقف موقت']],s.alerts||'off')
      function save(){
        const c={name:n.get(),role:role.get(),skill:skill.get(),city:city.get(),remote:remote.get(),alerts:alerts.e.value}
        if(!c.name||!(c.role||c.city||c.skill||c.remote))return say('نام و دست‌کم یک شرط جست‌وجو را مشخص کن.')
        if([c.name,c.role,c.city,c.skill].some(v=>/@|https?:|www\.|[0-9۰-۹٠-٩]{7}/i.test(v)))return say('نشانی یا شمارهٔ تماس را حذف کن.')
        if(db.searches.some(x=>x.uid!==s.uid&&norm(x.name)===norm(c.name)))return say('برای هر جست‌وجو نام متفاوتی انتخاب کن.')
        const same=['role','city','remote','skill'].every(k=>c[k]===s[k])
        const rec={...c,uid:s.uid||crypto.randomUUID(),seen:same?s.seen:[],notified:same?s.notified:[],date:same?s.date:''}
        if(!same||s.alerts==='off'||s.alerts==='pause')rec.notified=[...new Set([...rec.notified,...results(rec).map(id)])]
        if(saveSearch(rec)){go(1);say('ذخیره شد. یادآوری برای آگهی‌های بعدی است.')}
      }
      root.append(box(h(s.uid?'ویرایش جست‌وجو':'جست‌وجوی تازه'),n.wrap,role.wrap,skill.wrap,city.wrap,remote.wrap,alerts.wrap,p('جست‌وجو بر اساس همین واژه‌هاست. تغییر شرط‌ها، فهرست دیده‌شدهٔ این جست‌وجو را از نو می‌سازد.'),row(btn('ذخیره در مرورگر',save,'wk-primary'),btn('انصراف',()=>go(1)))))
      return
    }
    root.append(btn('افزودن جست‌وجو',()=>{searchEdit={};paint()},'wk-primary'))
    notificationControls()
    for(const s of db.searches){
      const hits=results(s),fresh=unseen(s),seen=hits.filter(j=>!stale(j)&&s.seen.includes(id(j))),expired=hits.filter(stale)
      const b=box(h(s.name),p([s.role,s.skill,s.city,s.remote?'فقط دورکاری':''].filter(Boolean).join(' · ')),p('ندیده '+num(fresh.length)+' · دیده‌شده '+num(seen.length)+' · منقضی در فهرست '+num(expired.length)),p('یادآوری · '+({off:'خاموش',daily:'روزانه',poll:'با هر بررسی',pause:'متوقف'})[s.alerts]))
      const actions=row(btn(view===s.uid?'بستن':'دیدن آگهی‌ها',()=>{view=view===s.uid?'':s.uid;paint(false)},'wk-primary'),btn('ویرایش',()=>{searchEdit=s;paint()}))
      if(s.alerts==='poll'||s.alerts==='daily')actions.append(btn('توقف یادآوری',()=>{if(saveSearch({...s,alerts:'pause'}))go(1)}))
      const delSearchBtn=btn('حذف',()=>confirmInline(delSearchBtn,'آیا مطمئنی؟ این جست‌وجو حذف شود؟','تأیید حذف',()=>{if(persist({...db,searches:db.searches.filter(x=>x!==s)}))go(1)}),'wk-delete')
      actions.append(delSearchBtn)
      b.append(actions)
      if(view===s.uid){
        if(!hits.length)b.append(p('هیچ آگهی‌ای با این شرط‌ها نیست. عبارت کوتاه‌تری را امتحان کن.'))
        if(fresh.length)b.append(btn('همهٔ این نتایج را دیدم',()=>{if(saveSearch({...s,seen:[...new Set([...s.seen,...fresh.map(id)])]}))paint(false)}))
        for(const j of [...fresh,...seen,...expired]){
          const old=stale(j),known=s.seen.includes(id(j)),a=box(h(name(j)),p(old?'منقضی':known?'دیده‌شده':'ندیده'))
          if(!old){
            const mark=()=>{if(!known&&saveSearch({...s,seen:[...s.seen,id(j)]}))paint(false)}
            const dest=link(j)
            if(!known)dest.addEventListener('click',()=>setTimeout(mark,0))
            a.append(row(dest,btn('آمادگی',()=>{if(choose(j))go(2)}),btn('پیگیری',()=>edit(j))))
          }
          b.append(a)
        }
      }
      root.append(b)
    }
  }
  function refresh(){
    if(readFailed)return
    db=read()
    const notices=[]
    const next=db.searches.map(s=>{
      if(!['daily','poll'].includes(s.alerts)||(s.alerts==='daily'&&s.date===day()))return s
      const added=unseen(s).map(id).filter(k=>!s.notified.includes(k))
      if(!added.length)return s
      notices.push(s.name+' · '+num(added.length)+' فرصت تازه')
      return {...s,date:day(),notified:[...s.notified,...added]}
    })
    if(notices.length&&persist({...db,searches:next})){
      say(notices.join(' | '))
      if(db.browserAlerts===true&&!document.hidden){
        try{
          if(globalThis.Notification?.permission==='granted')new Notification('کارچین',{body:'فرصت تازه‌ای برای جست‌وجوهای ذخیره‌شده پیدا شد.',tag:'karchin-new-matches'})
        }catch{say(notices.join(' | ')+' · اعلان سیستم در این مرورگر در دسترس نیست.')}
      }
    }
    if(!root.hidden&&tab===1&&!searchEdit&&!root.contains(document.activeElement)){paint(false);if(notices.length)status.textContent=notices.join(' | ')}
  }
  function copy(field,label='کپی متن بازبینی‌شده'){
    return btn(label,async()=>{
      if(!field.get())return say('ابتدا متن را بازبینی کن.')
      try{await navigator.clipboard.writeText(field.get());say('کپی شد. چیزی ارسال نشده است.')}
      catch{field.e.focus();field.e.select();say('متن انتخاب شد. از فرمان کپی دستگاه استفاده کن.')}
    })
  }
  let snippets=[]
  function rememberAnswer(answer){
    const s=answer.get()
    if(!s)return say('ابتدا متن پاسخ را بنویس.')
    if(snippets.includes(s))return say('این متن از قبل در فهرست پاسخ‌هاست.')
    if(snippets.length>=12)return say('برای افزودن پاسخ، ابتدا یکی را حذف کن.')
    snippets.push(s);paint(false);say('پاسخ تا پایان همین برگه برای انتخاب تو می‌ماند. چیزی ارسال نشد.')
  }
  function reuse(field){
    if(!snippets.length)return p('از بخش تمرین مصاحبه می‌توانی پاسخی را فقط برای همین برگه نگه داری.')
    const wrapper=el('details')
    const selector=select('پاسخ قبلی',[['','انتخاب کن'],...snippets.map((s,i)=>[String(i),num(i+1)+' · '+s.slice(0,38)])],'')
    const preview=input('پیش‌نمایش قابل اصلاح','','area',3000)
    selector.e.onchange=()=>{preview.e.value=snippets[selector.e.value]||''}
    wrapper.append(el('summary','مرور پاسخ‌های انتخاب‌شده'),selector.wrap,preview.wrap,
      p('فقط با انتخاب تو به پیش‌نویس بالا اضافه می‌شود. پیش از استفاده، ارتباط و صحت گفته‌ها را بررسی کن.'),
      row(btn('افزودن به پیش‌نویس',()=>{
        if(!selector.e.value||!preview.get())return say('یک پاسخ انتخاب و بازبینی کن.')
        const next=[field.get(),preview.get()].filter(Boolean).join('\n\n')
        if(next.length>field.e.maxLength)return say('متن طولانی است. ابتدا آن را کوتاه کن.')
        field.e.value=next;field.e.oninput();field.e.focus();say('متن فقط به پیش‌نویس اضافه شد.')
      }),btn('حذف پاسخ انتخابی',()=>{if(selector.e.value){snippets.splice(+selector.e.value,1);paint(false)}})))
    return wrapper
  }

  function followPanel(j,brief,letter){
    const panel=box(h('پیگیری بعدی'))
    panel.id='kc-followpanel';panel.hidden=!draft.showFollow
    const previous=db.tracks.find(t=>id(t)===id(j))
    const record=previous||blankTrack(j)
    const stage=select('مرحلهٔ واقعی درخواست',stages.map((s,i)=>[String(i),s]),String(record.stage))
    stage.e.id='kc-trackstage'
    function after(n){return addDays(n)}
    const explanation=p('')
    let reflect=()=>{}
    const due=dateInput('موعد پیگیری (میلادی)',canFollow(record.stage)?record.follow||after(7):'',{chips:[0,4,7],onUpdate:()=>reflect()})
    due.e.min=day();due.e.id='kc-followdate'
    const calendar=btn('دریافت یادآور تقویم (ICS)',()=>{
      const stored=read().tracks.find(t=>id(t)===id(j))
      if(!stored||stored.follow!==due.get()||!canFollow(stored.stage)||stored.follow<day())return say('وضعیت تغییر کرده است. ابتدا تاریخ و مرحله را بازبینی کن.')
      reminder(stored)
    });calendar.id='kc-calendar'
    const save=btn('ثبت وضعیت و موعد در مرورگر',()=>{
      const saved=read()
      if(readFailed)return say('حافظهٔ مرورگر در دسترس نیست.')
      const before=saved.tracks.find(t=>id(t)===id(j))||blankTrack(j)
      const value=Number(stage.e.value),follow=canFollow(value)?due.get():''
      if(follow&&follow<day())return say('برای پیگیری، امروز یا یک تاریخ بعد از آن را انتخاب کن.')
      const dates=before.dates.slice()
      if(!dates[value])dates[value]=day()
      const known=dates.slice(0,6).filter(Boolean)
      if(known.some((d,i)=>d>day()||(i&&d<known[i-1])))return say('ترتیب تاریخ‌های مراحل را بررسی کن.')
      const rec={...before,stage:value,dates,follow,nextFollow:value===2&&before.stage===2&&before.follow===follow?before.nextFollow||'':''}
      if(persist({...saved,tracks:[rec,...saved.tracks.filter(t=>id(t)!==id(j))]})){
        current=rec;undo=null;outreach?.update();reflect();say(follow?'موعد پیگیری روی همین دستگاه ثبت شد.':'مرحله ثبت شد. یادآور فعالی در کارچین نیست.')
      }
    },'wk-primary');save.id='kc-savefollow'
    const message=input('پیام پیگیری قابل‌ویرایش',draft.followText??[
      'سلام'+(brief.employer?' به تیم جذب '+brief.employer:'')+'،',
      'برای موقعیت «'+j.title+'» مایلم بدانم بررسی درخواست‌ها در چه مرحله‌ای است. اگر اطلاعات دیگری نیاز دارید، خوشحال می‌شوم در اختیارتان بگذارم.',
      'از وقتی که می‌گذارید سپاسگزارم.'
    ].join('\n\n'),'area',4000)
    message.e.id='kc-followtext';message.e.rows=5;message.e.oninput=()=>{draft.followText=message.e.value}
    const copyFollow=copy(message,'کپی پیام پیگیری');copyFollow.id='kc-copyfollow'
    const note=box(message.wrap,row(copyFollow))
    reflect=()=>{
      const value=Number(stage.e.value),active=canFollow(value)
      const stored=db.tracks.find(t=>id(t)===id(j))
      due.e.disabled=!active;due.wrap.hidden=note.hidden=!active
      if(!active)due.e.value=''
      due.sync()
      explanation.textContent=active?(due.get()?'موعد پیشنهادی · '+dt(due.get())+'؛ برای ثبت بدون موعد، تاریخ را پاک کن.':'بدون یادآور'):'با ثبت این مرحله، یادآور پیگیری کارچین متوقف می‌شود. رویداد صادرشده را در تقویم خودت تغییر بده.'
      calendar.hidden=!active||!stored?.follow||stored.stage!==value||stored.follow!==due.get()||due.get()<day()
    }
    stage.e.onchange=reflect;reflect()
    panel.append(p('ارسال فقط وقتی ثبت می‌شود که خودت آن مرحله را انتخاب و ذخیره کنی. نام فرصت، شرکت، نشانی، تاریخ‌ها و مشخصات عمومی آگهی جدید برای مقایسهٔ تغییرات در این مرورگر می‌مانند. متن پیام ذخیره نمی‌شود.'),stage.wrap,due.wrap,explanation,row(save,calendar),note)
    let current=previous,undo=null
    if(typeof createOutreach==='function'){
      outreach=createOutreach({el,row,box,p,btn,input,select,copy,letter,
        canSend:()=>!current||(current.stage<2&&!current.dates.slice(2).some(Boolean)),
        canReply:()=>!current||current.stage<3,
        apply(action){
          if(action==='undo'&&!undo)return false
          const changed=action==='undo'?undo.previous:outreachAction(current||blankTrack(j),action,day())
          if(action!=='undo'&&!changed)return false
          if(!trackChange(j,current,changed))return false
          undo=action==='undo'?null:{previous:current}
          current=changed
          stage.e.value=String(current?.stage??0)
          due.e.value=current?.follow||''
          reflect();outreach.update(!!undo)
          return true
        }
      })
    }
    return panel
  }
  function evidenceBox(brief){
    const {shared,missing}=brief
    const item=box(h('چطور رزومه را برای این موقعیت دقیق‌تر کنی؟'))
    item.id='kc-evidence'
    if(shared.length){
      item.append(p('مشترک بین متن تو و آگهی · '+shared.join('، ')),
        p('اگر با «'+shared[0]+'» کاری انجام داده‌ای، یک سطر اضافه کن. مسئله چه بود، با این ابزار یا مهارت چه کردی و نتیجه چه شد؟'))
    }else item.append(p(brief.hasProfile?'برای مهارت مشترک، شاهد روشنی در متن پیدا نشد.':'برای یافتن مهارت مشترک، از جست‌وجو با متن رزومه شروع کن.'))
    if(missing.length)item.append(p('الزام آگهی با شواهد ناکافی در متن · '+missing.join('، ')+'؛ فقط اگر تجربهٔ واقعی داری، نمونه‌ای به رزومه اضافه کن.'))
    if(!shared.length&&!missing.length)item.append(p('یک نمونهٔ واقعی مرتبط با وظایف این شغل بنویس. مسئولیت خودت را از کار گروه جدا کن.'))
    return item
  }
  function prep(){
    if(!job){root.append(p('برای تمرین، یک فرصت شغلی را انتخاب کن.'),pick());return}
    const j=job
    const brief=opts.introduction?.(j)||{employer:j.company,shared:[],missing:[]}
    const skills=tokens(j), req=j.requiredSkills||[]
    const header=box(h(name(j)),p(req.length?'الزامات ثبت‌شده · '+req.join('، '):'شرط الزامی مشخصی ثبت نشده است.'),p(skills.length?'عبارت‌های آگهی · '+skills.slice(0,14).join('، '):'تمرین بر اساس عنوان شغل انجام می‌شود.'),row(btn('ثبت وضعیت',()=>edit(j)),btn('تغییر آگهی',()=>{if(choose(null)){picker='';paint()}})))
    if(draft.mode!==1)root.append(header,p('تمرین‌ها فقط در حافظهٔ همین صفحه‌اند. قبل از تغییر آگهی یا بستن صفحه، نسخهٔ نهایی را کپی کن. هیچ متن یا درخواستی برای کارفرما ارسال نمی‌شود.'))
    const extraction=opts.getProfile?.()?.extraction
    if(extraction){
      const card=box(h('بازبینی خواندن فایل رزومه'),p(extraction.text),
        p('سطرهای این تمرین را خودت وارد می‌کنی. نبود واژه در آن‌ها یا در متن ناقص فایل، نداشتن مهارت را ثابت نمی‌کند.'))
      card.id='kc-prepquality'
      if(opts.reviewSource)card.append(btn('بازبینی و اصلاح متن فایل',opts.reviewSource))
      root.append(card)
    }
    const section=draft.mode||0
    root.append(row(...['تنظیم رزومه','نامهٔ معرفی','تمرین مصاحبه'].map((s,i)=>btn(s,()=>{draft.mode=i;paint()},section===i?'wk-primary':''))))
    const approved=()=> (draft.lines||[]).filter(l=>l.ok).map(l=>l.text.trim()).filter(Boolean)
    if(section===0){
      const src=input('چند سطر واقعی از سابقه و مهارت‌ها، هر مورد در یک خط',draft.src,'area',5000)
      src.e.placeholder='نمونهٔ ساختار: چه کاری انجام دادی؟ با چه ابزاری؟ چه نتیجه‌ای داشت؟'
      src.e.oninput=()=>{draft.src=src.e.value}
      function runAnalyze(){
        const lines=src.get().split(/\n+/).map(s=>s.trim()).filter(Boolean)
        if(!lines.length)return say('حداقل یک خط از تجربهٔ واقعی‌ات را وارد کن.')
        if(lines.length>40)return say('هر بار تا ۴۰ خط را بررسی کن.')
        const wanted=[...new Set([...req,...skills,...j.title.split(/\s+/).filter(s=>s.length>3)])]
        draft.lines=lines.map((orig,i)=>{
          const hits=wanted.filter(s=>has(orig,s))
          return {orig,i,hits,score:hits.reduce((n,s)=>n+(req.includes(s)?3:1),0),text:orig.replace(/^[•●◦*-]\s*/,'').replace(/[ \t]+/g,' ')}
        }).sort((a,b)=>b.score-a.score||a.i-b.i)
        delete draft.letter;draft.reviewed=src.e.value;paint(false)
        root.querySelector('.wk-review')?.focus()
      }
      const analyzeBtn=btn('مرتب‌سازی و بررسی خوانایی',()=>{
        const lines=src.get().split(/\n+/).map(s=>s.trim()).filter(Boolean)
        if(!lines.length)return say('حداقل یک خط از تجربهٔ واقعی‌ات را وارد کن.')
        if(lines.length>40)return say('هر بار تا ۴۰ خط را بررسی کن.')
        if(draft.lines)confirmInline(analyzeBtn,'بازبینی قبلی و پیش‌نویس نامه از نو ساخته شوند؟','تأیید بازسازی',runAnalyze,false)
        else runAnalyze()
      },'wk-primary')
      root.append(box(src.wrap,p('واژه‌های مشترک برای مرتب‌سازی خط‌ها به کار می‌روند. متن تازه یا تجربهٔ ساختگی اضافه نمی‌شود.'),analyzeBtn))
      if(brief.hasProfile)root.append(evidenceBox(brief))
      if(!draft.lines)return
      const intro=h('پیشنهاد ترتیب · '+num(draft.lines.length)+' سطر');intro.className='wk-review';intro.tabIndex=-1
      const missing=req.filter(s=>!has(draft.reviewed,s)), long=draft.lines.filter(l=>l.orig.split(/\s+/).length>30)
      const sections=draft.lines.slice().sort((a,b)=>a.i-b.i).map(l=>l.orig).filter(s=>/^(مهارت|سوابق|تجربه|تحصیلات|skills|experience|education)/i.test(s))
      root.append(box(intro,p('ترتیب اولیهٔ بخش‌های قابل تشخیص · '+(sections.map(v=>v.slice(0,42)).join(' ← ')||'تیتر جداگانه پیدا نشد.')),p('خط‌های بالای ۳۰ واژه · '+num(long.length)+'؛ هر خط را به یک اقدام و نتیجهٔ واقعی محدود کن.'),p(missing.length?'در متن پیدا نشد · '+missing.join('، ')+'؛ متن استخراج‌شده و املای فارسی و انگلیسی را بررسی کن. این نشانهٔ نداشتن مهارت نیست.':'خط‌های اصلی را با فایل خودت تطبیق بده. وجود واژه مدرک تسلط نیست.')))
      const final=input('متن پیشنهادی از موارد پذیرفته‌شده',approved().join('\n'),'area',8000)
      final.e.readOnly=true
      for(const [i,l] of draft.lines.entries()){
        const field=input('نسخهٔ قابل ویرایش '+num(i+1),l.text,'area',5000)
        const flag=p(''),b=box(h('اصل · خط '+num(l.i+1)),p(l.orig),p(l.hits.length?'اشتراک لفظی · '+l.hits.join('، '):'واژهٔ مشترک مشخصی ندارد.'),field.wrap,flag)
        function sync(){
          flag.textContent=l.ok?'پذیرفته شد':l.ok===false?'کنار گذاشته شد':'در انتظار بازبینی'
          b.classList.toggle('wk-active',!!l.ok)
          final.e.value=approved().join('\n')
        }
        field.e.oninput=()=>{l.text=field.e.value;l.ok=null;sync()}
        b.append(row(btn('تأیید',()=>{if(field.get()){l.ok=true;sync()}else say('متن خالی است.')},'wk-primary'),btn('رد',()=>{l.ok=false;sync()}),btn('بازگرداندن اصل',()=>{l.text=field.e.value=l.orig;l.ok=null;sync()})))
        sync();root.append(b)
      }
      root.append(box(final.wrap,copy(final),btn('نوشتن نامه با موارد تأییدشده',()=>{draft.mode=1;paint()})))
    }
    if(section===1){
      const letter=input('پیش‌نویس قابل ویرایش',draft.letter,'area',12000)
      letter.e.rows=7;letter.e.id='kc-introtext'
      letter.e.oninput=()=>{draft.letter=letter.e.value}
      const runBuild=()=>{
        const lines=approved(),point=skills.find(s=>lines.some(t=>has(t,s)))
        const shared=brief.shared.slice(0,2)
        const interest=shared.length&&!brief.sample?'در آگهی به '+shared.join(' و ')+' اشاره کرده‌اید. همین بخش توجهم را جلب کرد. تیم شما در این زمینه روی چه مسئله‌ای کار می‌کند؟':'مایلم بدانم در شروع همکاری کدام مسئله برای تیم اولویت دارد.'
        outreach?.invalidate()
        draft.letter=letter.e.value=[
          'سلام'+(brief.employer?' به تیم جذب '+brief.employer:'')+'،',
          'موقعیت «'+j.title+'»'+(j.city&&j.city!=='شهر نامشخص'?' در '+j.city:'')+' را دیدم و علاقه‌مندم برای آن درخواست بدهم.',
          lines.length?(point?'در آگهی به «'+point+'» اشاره کرده‌اید.\n':'')+lines.join('\n'):interest,
          'اگر فرصت دارید، خوشحال می‌شوم دربارهٔ نیاز تیم و امکان همکاری گفت‌وگو کنیم.\nبا سپاس'
        ].join('\n\n')
      }
      const rebuildBtn=btn('ساخت دوباره از خط‌های تأییدشده',()=>{
        if(letter.get())confirmInline(rebuildBtn,'پیش‌نویس فعلی جایگزین شود؟','تأیید جایگزینی',runBuild,false)
        else runBuild()
      })
      if(draft.letter===undefined)runBuild()
      // The posting domain describes a public application destination only.
      // It does not prove the identity of a recipient or consent to send a message.
      let host=''
      const active=list().find(x=>id(x)===id(j)&&x.url===j.url&&x.company===j.company&&!stale(x))
      if(active)try{
        const address=new URL(active.url)
        if(address.protocol==='https:'&&!address.username&&!address.password&&!address.port)host=address.hostname
      }catch{}
      const destination=box(h(brief.employer?'گیرندهٔ پیشنهادی · '+brief.employer:'نام کارفرما اعلام نشده است. گیرنده را در صفحهٔ آگهی بررسی کن.'),
        p(host?'دامنهٔ صفحهٔ درخواست در فهرست فعلی':'دامنهٔ درخواست در فهرست فعلی تأیید نشده است.'))
      destination.id='kc-destination'
      if(host){const domain=el('bdi',host);domain.dir='ltr';destination.append(domain)}
      destination.append(p('هویت شخص گیرنده و اجازهٔ ارسال تأیید نشده‌اند. فقط متن را دستی کپی کن. پیامی فرستاده نمی‌شود.'))
      const title=h(j.title);title.dir='auto';title.id='kc-introtitle';title.tabIndex=-1
      const company=p(brief.employer||'نام کارفرما اعلام نشده است')
      const copyIntro=copy(letter,'کپی پیام معرفی');copyIntro.id='kc-copyintro';copyIntro.className='wk-primary'
      const achievement=input('یک نمونه از کار واقعی‌ات، اختیاری',draft.fact||'','area',800)
      achievement.e.id='kc-achievement';achievement.e.rows=3
      achievement.e.placeholder='چه کاری کردی و چه نتیجه‌ای داشت؟ فقط آنچه واقعاً رخ داده بنویس.'
      achievement.e.oninput=()=>{draft.fact=achievement.e.value}
      const appendFact=btn('این جمله را تأیید می‌کنم، به پیام اضافه کن',()=>{
        const text=achievement.get()
        if(!text)return say('ابتدا یک نمونهٔ واقعی بنویس.')
        if(letter.get().includes(text))return say('این متن در پیام هست.')
        const parts=letter.get().split('\n\n')
        parts.splice(parts.length>1?parts.length-1:parts.length,0,text)
        if(parts.join('\n\n').length>12000)return say('متن پیام را کمی کوتاه کن.')
        outreach?.invalidate()
        draft.letter=letter.e.value=parts.join('\n\n');draft.fact=achievement.e.value=''
        letter.e.focus();say('متن تأییدشده به پیش‌نویس اضافه شد.')
      })
      appendFact.id='kc-addproof'
      const panel=followPanel(j,brief,letter)
      const toggle=btn('پیگیری و یادآور',()=>{
        draft.showFollow=panel.hidden;panel.hidden=!draft.showFollow
        toggle.setAttribute('aria-expanded',String(!panel.hidden))
        if(!panel.hidden)panel.scrollIntoView({block:'start'})
      });toggle.id='kc-followup';toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-expanded',String(!panel.hidden))
      const compose=box(title,company)
      if(brief.sample)compose.append(p('این پیش‌نمایش بر اساس نمونه است. پیش از استفاده، مشخصات واقعی خودت را جایگزین کن.'))
      compose.append(p('پیش از کپی، متن و مخاطب را بررسی کن. هیچ پیامی ارسال نمی‌شود.'),letter.wrap,row(copyIntro,toggle,link(j)))
      if(outreach)compose.append(outreach.area)
      root.append(compose,panel,evidenceBox(brief),box(achievement.wrap,appendFact),destination,
        box(reuse(letter),p('بازسازی، ویرایش‌ها را با سطرهای تأییدشده در «تنظیم رزومه» جایگزین می‌کند.'),rebuildBtn))
    }
    if(section===2){
      const point=skills[0]||j.title
      const questions=['برای نقش «'+j.title+'» نمونه‌ای از کار با «'+point+'» تعریف کن. سهم خودت چه بود؟','در کاری مرتبط با «'+(skills[1]||point)+'» چه محدودیتی داشتی و چرا این راه‌حل را انتخاب کردی؟','اگر مسئول «'+j.title+'» باشی، موفقیت در ماه اول را با چه شاخصی می‌سنجی؟']
      draft.answers ||= []
      questions.forEach((q,i)=>{
        const a=input(q,draft.answers[i],'area',3000),fb=p('')
        fb.setAttribute('role','status')
        a.e.oninput=()=>{draft.answers[i]=a.e.value;fb.textContent=''}
        function feedback(){
          const t=a.get(),tips=[]
          if(!t){fb.textContent='ابتدا پاسخت را بنویس.';return}
          if(!has(t,skills[i]||point))tips.push('ارتباط مثال با «'+(skills[i]||point)+'» را به زبان خودت روشن کن.')
          if(i===0&&!/کردم|ساختم|دادم|بودم|\bI\b/i.test(t))tips.push('یک جمله دربارهٔ کاری که خودت انجام دادی اضافه کن.')
          if(i===1&&!/زیرا|چون|دلیل|because|trade.off/i.test(t))tips.push('دلیل انتخاب و یک گزینهٔ دیگر را توضیح بده.')
          if(i===2&&!/شاخص|نرخ|درصد|زمان|metric|rate|time/i.test(t))tips.push('نام یک معیار قابل‌اندازه‌گیری و روش سنجش آن را بنویس.')
          if(t.split(/\s+/).length>110)tips.push('پاسخ را به سه بخش مسئله، اقدام و نتیجه کوتاه کن.')
          fb.textContent='بازبینی واژه‌ها · '+(tips.join(' ')||['یک نتیجهٔ واقعی و قابل بررسی را اضافه کن.','هزینه یا ریسک گزینهٔ جایگزین را هم بگو.','بگو برای سنجش شاخص، داده را از کجا به دست می‌آوری.'][i])
        }
        root.append(box(a.wrap,row(btn('بازبینی پاسخ',feedback,'wk-primary'),copy(a),btn('نگه داشتن پاسخ در همین برگه',()=>rememberAnswer(a))),fb,reuse(a)))
      })
    }
    if(snippets.length)root.append(btn('فراموش کردن همهٔ پاسخ‌های این برگه',()=>{snippets=[];paint(false)},'wk-delete'))
    const clearDraftBtn=btn('پاک کردن تمرین و پیش‌نویس',()=>confirmInline(clearDraftBtn,'آیا مطمئنی؟ همهٔ متن‌های تمرین این آگهی پاک شوند؟','تأیید حذف',()=>{drafts.delete(id(j));draft={};paint()}),'wk-delete')
    root.append(clearDraftBtn)
  }

  function privacy(){
    localStats()
    function download(){
      const url=URL.createObjectURL(new Blob([JSON.stringify({...db,personalReturn:returnState()},null,2)],{type:'application/json'}))
      const a=el('a');a.href=url;a.download='karchin-private-'+day()+'.json';a.click()
      setTimeout(()=>URL.revokeObjectURL(url),2000)
    }
    root.append(box(h('فقط در همین مرورگر'),p(num(db.tracks.length)+' پیگیری و '+num(db.searches.length)+' جست‌وجو روی دستگاه ذخیره شده است. پاک کردن دادهٔ مرورگر آن‌ها را حذف می‌کند. در دستگاه مشترک هر کاربر این مرورگر ممکن است به آن‌ها دسترسی داشته باشد.'),p('فایل خروجی خواناست و شامل آمار بازگشت اختیاری، ارجاع‌های سند، یادداشت‌ها، معیارهای جست‌وجو، مشخصات عمومی و شناسه‌های آگهی است. متن تمرین، رزومه و نشان‌های صفحهٔ اصلی در آن نیست.'),row(btn('دریافت فایل شخصی JSON',download),btn('حذف همهٔ پیگیری‌ها، جست‌وجوها و تمرین‌ها',()=>{if(confirm('همهٔ داده‌های این بخش در این مرورگر حذف شوند؟ نشان‌ها و جست‌وجوی صفحهٔ اصلی تغییری نمی‌کنند.')&&reset()){go(3);say('داده‌های این بخش پاک شدند.')}},'wk-delete'))))
  }
  function reset(){
    try{localStorage.removeItem(key);localStorage.removeItem(returnKey)}catch{say('حذف انجام نشد. دسترسی مرورگر به حافظه را بررسی کن.');return false}
    clearOutreach();db=vacant();drafts.clear();draft={};snippets=[];job=editing=searchEdit=null;view=picker='';tab=0;readFailed=false
    root.replaceChildren()
    if(!root.hidden)paint(false)
    return true
  }
  function close(){clearOutreach();root.hidden=true;root.replaceChildren()}
  function open(j,direct=false){
    if(j&&valid(j)){choose(j);draft.mode=direct?1:0;draft.showFollow=false}
    root.hidden=false;db=read();go(j&&valid(j)?2:0)
  }
  window.addEventListener('storage',e=>{
    if(e.key!==key&&e.key!==null)return
    db=read()
    if(!root.hidden&&tab===2&&outreach){
      paint(false);say('داده‌ها در برگهٔ دیگری تغییر کرده‌اند. پیش از ادامه وضعیت را بازبینی کن.')
    }
    if(!root.hidden&&tab!==2){editing=searchEdit=null;paint(false);say('داده‌ها در برگهٔ دیگری تغییر کرده‌اند.')}
  })
  return {open,close,refresh,reset,clearDrafts}
}
export { createWorkspace }
