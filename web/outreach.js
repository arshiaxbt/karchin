// No credentials, network calls, local storage or inferred contacts. The workspace
// receives only explicit tracking actions, never a message, recipient or reply.
function outreachAddress(value){
  const s=String(value||'')
  if(s.length>254||/[^A-Za-z0-9@.+_-]/.test(s))return ''
  const parts=s.split('@')
  if(parts.length!==2)return ''
  const [local,domain]=parts
  if(local.length>64||!local.split('.').every(x=>/^[a-z0-9_+-]+$/i.test(x)))return ''
  if(!/\.[a-z]{2,63}$/i.test(domain)||!domain.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(x)))return ''
  return s
}
function outreachURL(app,to){
  if(!outreachAddress(to))return ''
  if(app==='gmail')return 'https://mail.google.com/mail/?view=cm&fs=1'
  if(app==='mailto')return 'mailto:'+to.replace(/\+/g,'%2B')
  return ''
}

// Calendar days rather than elapsed hours across local clock changes.
function outreachDates(iso){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return []
  const d=new Date(iso+'T12:00:00Z')
  if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==iso)return []
  return [4,8].map(n=>new Date(+d+n*86400000).toISOString().slice(0,10))
}

function outreachAction(record,action,today){
  const [first,second]=outreachDates(today)
  if(!first||!record||!Array.isArray(record.dates))return null
  const dates=record.dates.slice()
  if(action==='sent'&&[0,1].includes(record.stage)&&!dates.slice(2).some(Boolean)){
    dates[2]=today
    return {...record,stage:2,dates,follow:first,nextFollow:second}
  }
  if(action==='reply'&&[0,1,2].includes(record.stage)){
    dates[6]=dates[6]||today
    return {...record,stage:6,dates,follow:'',nextFollow:''}
  }
  if(action==='stop'&&record.stage<3&&record.follow)return {...record,follow:'',nextFollow:''}
  if(action==='done'&&record.stage===2&&record.follow&&record.follow<=today){
    return {...record,follow:record.nextFollow>today?record.nextFollow:'',nextFollow:''}
  }
  return null
}

// A conservative suggestion for manual review. Ignore quoted history and never
// count an invitation as a completed interview or a rejection as a closed file.
function outreachReply(text){
  const s=String(text||'').slice(0,10000).normalize('NFKC').toLowerCase()
    .split(/^\s*(?:>|on .{1,200} wrote:|from:|از:|[- ]*original message|در .{1,150} نوشت:)/m)[0]
    .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[َُِّ]/g,'')
    .replace(/[\u200c\s_-]+/g,' ').replace(/[’]/g,"'").trim()
  if(!s)return 'unknown'
  if(/out of (the )?office|auto responder|autoreply|automated acknowledgement|auto(matic|mated)? (reply|response|email|message)|do not reply|no reply|delivery status notification|mail delivery failed|پاسخ (خودکار|اتوماتیک)|به صورت خودکار|خودکار ارسال|پیام (خودکار|سیستمی)|به این (ایمیل|پیام) پاسخ ندهید|خارج از (دفتر|شرکت)|در مرخصی/.test(s))return 'automatic'
  if(/not (?:an? )?(?:interview|invitation|offer)|not currently (?:hiring|accepting)|not going to|not able to|not able|unable to (?:invite|offer|proceed|move|schedule)|regret to inform|unfortunately.{0,60}(unable|cannot|can't|not|another|other)|not (be )?(moving|going|proceeding|selected|shortlisted|interested|successful|a fit|able|inviting)|can't (offer|move|proceed)|cannot (offer|move|proceed)|decided (not|to (go|move|proceed) (ahead )?(forward )?with (another|other))|position (has been |is )?(filled|closed)|reject(ed|ion)|unsuccessful|won't (be )?(move|moving|proceed|invite)|do not (wish|want)|عدم (پذیرش|تایید|امکان همکاری)|رد شد|منتفی|پذیرفته نشد|انتخاب نشد|تایید نشد|تأیید نشد|عدم تمایل|ت[اأ]یید قرار نگرفت|انتخاب نکرد|رد شده|تکمیل شده است|همکاری مقدور نیست|ترتیب اثر داده نخواهد شد|امکان.{0,50}(نیست|ندار|وجود ندارد)|قادر به.{0,40}نیست|نمی توانیم|دعوت نمی|دعوت به مصاحبه نیست|ادامه نمی|تمایل.{0,24}ندار|گزینه دیگری|موقعیت.{0,30}(تکمیل|بسته) شد/.test(s))return 'negative'
  if(/(?:invite|schedule|book|arrange|availability|available|time|join|set up|confirm).{0,64}(interview|phone screen|call|meeting)|interview invitation|interview.{0,60}(invite|schedule|availability|available|slot|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|[0-9])|(?:دعوت|هماهنگ|زمان|تعیین وقت|حضور).{0,45}مصاحبه|مصاحبه.{0,50}(دعوت|ساعت|هماهنگ|فردا|زمان|برگزار|تشریف)/.test(s))return 'interview'
  if(/shortlisted|(?:would|'d) (love|like) to (learn|move forward|discuss|talk|proceed)|interested in (your|speaking|learning)|please (send|share|provide).{0,48}(cv|resume|portfolio|work samples)|happy to proceed|move forward with your|مایلیم|مشتاقیم|علاقه مند.{0,32}(همکاری|گفتگو|گفت و گو)|ادامه (?:فرایند|فرآیند) استخدام موافق|تایید شد|تأیید شد|پذیرفته شد|وارد مرحله بعد|(?:نمونه کار|رزومه).{0,30}(بفرستید|ارسال کنید)/.test(s))return 'positive'
  if(/we (have )?received your application|application (has been )?received|درخواست شما دریافت شد|رزومه شما دریافت شد/.test(s))return 'automatic'
  return 'unknown'
}

function createOutreach({el,row,box,p,btn,input,select,copy,letter,apply,canSend,canReply}){
  const area=box(),email=el('details'),reply=el('details'),feedback=p('')
  area.setAttribute('data-outreach','')
  feedback.setAttribute('role','status')
  feedback.tabIndex=-1;feedback.id='kc-outreach-info'
  const info=s=>{feedback.textContent=s;feedback.focus()}
  const tag=(node,key)=>{node.id='kc-'+key;return node}
  const first=tag(el('summary','بازبینی و باز کردن ایمیل'),'email-open')
  const to=input('ایمیل رسمی گیرنده را خودت وارد کن','','text',254)
  tag(to.e,'email-to');to.e.setAttribute('aria-describedby','kc-outreach-info');to.e.dir='ltr';to.e.inputMode='email';to.e.spellcheck=false
  const review=input('گیرنده و متن بالا را بررسی کردم.',false,'checkbox')
  tag(review.e,'email-review')
  const sent=input('خودم درخواست را در برنامهٔ ایمیل فرستادم.',false,'checkbox')
  tag(sent.e,'email-sent')
  let checkedBody='',checkedTo=''
  function invalidate(){
    review.e.checked=sent.e.checked=false
    checkedBody=checkedTo=''
  }
  function clearEmail(){invalidate();to.e.value=''}
  function valid(){
    if(!outreachAddress(to.e.value)){
      to.e.setAttribute('aria-invalid','true')
      feedback.textContent='فقط یک نشانی لاتین مانند jobs@example.org وارد کن. فاصله و نام نمایشی مجاز نیست.'
      to.e.focus();return false
    }
    to.e.removeAttribute('aria-invalid')
    if(!letter.get()){feedback.textContent='ابتدا متن معرفی را بنویس.';letter.e.focus();return false}
    return true
  }
  review.e.onchange=()=>{
    sent.e.checked=false
    if(!review.e.checked||!valid()){invalidate();return}
    checkedBody=letter.e.value;checkedTo=to.e.value
  }
  to.e.oninput=()=>{invalidate();to.e.removeAttribute('aria-invalid')}
  letter.e.addEventListener('input',invalidate)
  function approved(){
    if(!valid())return false
    if(!review.e.checked||checkedBody!==letter.e.value||checkedTo!==to.e.value){
      invalidate();feedback.textContent='پس از بررسی نشانی و متن، تیک بازبینی را بزن.';review.e.focus();return false
    }
    return true
  }
  function open(app){
    if(!approved())return
    sent.e.checked=false
    try{
      window.open(outreachURL(app,to.e.value),'_blank','noopener,noreferrer')
      info('اگر پنجره باز نشد، برنامهٔ ایمیل را دستی باز کن. ارسال فقط در آن برنامه انجام می‌شود.')
    }catch{info('برنامهٔ ایمیل را دستی باز کن. چیزی ارسال نشد.')}
  }
  async function copyAndOpenGmail(){
    if(!approved())return
    sent.e.checked=false
    const clip=navigator?.clipboard?.writeText
      ? Promise.resolve(navigator.clipboard.writeText(letter.get())).then(()=>true,()=>false)
      : Promise.resolve(false)
    try{
      window.open(outreachURL('gmail',to.e.value),'_blank','noopener,noreferrer')
    }catch{info('برنامهٔ ایمیل را دستی باز کن. چیزی ارسال نشد.');return}
    const copied=await clip
    info(copied
      ?'متن کپی شد و Gmail باز شد. در بخش متن Paste (Ctrl+V) کن.'
      :'Gmail باز شد. متن را از کادر بالا کپی و در بخش متن Paste (Ctrl+V) کن.')
  }
  const confirmSent=tag(btn('ثبت ارسال و دو موعد در مرورگر',()=>{
    if(!approved())return
    if(!sent.e.checked){feedback.textContent='فقط اگر خودت پیام را فرستادی ارسال را تأیید کن.';sent.e.focus();return}
    if(apply('sent')){clearEmail();email.open=false;info('ارسال را ثبت کردی. دو موعد روی این مرورگر تنظیم شد.')}
  }),'confirm-sent')
  email.append(first,p('کارچین به صندوق دسترسی ندارد. فقط از آدرس اعلام‌شده برای استخدام استفاده کن. متن و نشانی در کارچین ذخیره نمی‌شوند.'),
    to.wrap,review.wrap,p('Gmail خالی باز می‌شود. نشانی و متن را خودت کپی کن. در برنامهٔ پیش‌فرض فقط نشانی گیرنده در پیوند قرار می‌گیرد و ممکن است در تاریخچه بماند.'),
    row(copy(to,'کپی نشانی'),copy(letter,'کپی متن ایمیل'),tag(btn('کپی متن و باز کردن Gmail',copyAndOpenGmail),'copy-gmail'),tag(btn('باز کردن Gmail',()=>open('gmail')),'gmail'),tag(btn('برنامهٔ پیش‌فرض ایمیل',()=>open('mailto')),'mailto')),
    p('ثبت دستی، مشخصات آگهی و تاریخ‌ها را محلی نگه می‌دارد. موعدها ۴ و ۸ روز بعد از امروز در پیگیری درخواست‌ها دیده می‌شوند. پیامی در پس‌زمینه ارسال نمی‌شود.'),
    sent.wrap,row(confirmSent,btn('لغو و پاک کردن نشانی',()=>{clearEmail();email.open=false;first.focus();feedback.textContent=''})))
  const kinds=[
    ['interview','دعوت به مصاحبه','زمان و شیوهٔ جلسه را تأیید کن. تاریخ مصاحبه را پس از انجام آن وارد کن.'],
    ['positive','مثبت','درخواست بعدی کارفرما را بررسی کن و در همان مکالمه پاسخ بده.'],
    ['negative','منفی','پیگیری را متوقف کن. در صورت اطمینان پرونده را ببند.'],
    ['automatic','خودکار یا رسید','رسید به معنی پذیرش نیست. در صورت نیاز یک موعد دستی تعیین کن.'],
    ['unknown','نامشخص','پاسخ را دوباره بخوان و در صورت نیاز دربارهٔ گام بعدی سؤال کن.']
  ]
  const second=tag(el('summary','بررسی پاسخ کارفرما در همین مرورگر'),'reply-open')
  const text=input('فقط پاسخ تازه، بدون امضا و اطلاعات تماس','','area',10000)
  tag(text.e,'reply-text');text.e.spellcheck=false
  const kind=select('برداشت پیشنهادی را اصلاح یا تأیید کن',kinds,'unknown')
  tag(kind.e,'reply-kind')
  const suggestion=p(''),results=box(kind.wrap,suggestion)
  results.hidden=true
  function resetReply(){results.hidden=true;text.e.value='';suggestion.textContent='';kind.e.value='unknown'}
  kind.e.onchange=()=>{suggestion.textContent=kinds.find(k=>k[0]===kind.e.value)[2]}
  text.e.oninput=()=>{results.hidden=true}
  const analyze=tag(btn('تحلیل محلی پاسخ',()=>{
    if(!text.get()){feedback.textContent='متن پاسخ را وارد کن.';text.e.focus();return}
    kind.e.value=outreachReply(text.get());kind.e.onchange();results.hidden=false;kind.e.focus()
  }),'analyze-reply')
  results.append(p('با تأیید، فقط مرحلهٔ پاسخ و تاریخ امروز در مرورگر ثبت و هر دو موعد متوقف می‌شود. متن و دسته‌بندی ذخیره نمی‌شوند. برای لغو رویدادهای واردشده به تقویم، تقویم را جداگانه ویرایش کن.'),
    tag(btn('تأیید دریافت پاسخ و توقف پیگیری',()=>{
      if(results.hidden||!text.get())return
      const advice=suggestion.textContent
      if(apply('reply')){resetReply();clearEmail();reply.open=email.open=false;info('پاسخ ثبت شد. موعدهای کارچین متوقف شدند. '+advice)}
    }),'confirm-reply'))
  reply.append(second,p('تشخیص با قواعد فارسی و انگلیسی است و ممکن است خطا کند. بدون تأیید تو وضعیتی تغییر نمی‌کند.'),
    text.wrap,analyze,results,btn('لغو و پاک کردن پاسخ',()=>{resetReply();reply.open=false;second.focus();feedback.textContent=''}))
  const undo=tag(btn('برگرداندن آخرین ثبت',()=>{
    if(apply('undo')){undo.hidden=true;info('آخرین ثبت برگردانده شد.')}
  }),'undo-outreach')
  undo.hidden=true
  area.append(email,reply,feedback,undo)
  function update(changed=false){
    email.hidden=!canSend();reply.hidden=!canReply();undo.hidden=!changed
    if(email.hidden)clearEmail()
    if(reply.hidden)resetReply()
    area.hidden=email.hidden&&reply.hidden&&!changed
  }
  update()
  return {area,update,invalidate,clear(){clearEmail();resetReply()}}
}

export { createOutreach, outreachAction, outreachDates, outreachAddress, outreachURL, outreachReply }
