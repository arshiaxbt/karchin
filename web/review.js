// Analyze a single snapshot. No profile cache, network requests or background work.
const kcReviewStates = {
  evidence:'کار توضیح داده شده',
  mentioned:'فقط اشاره',
  learning:'در حال یادگیری',
  target:'هدف یا علاقه',
  negated:'عبارت منفی',
  missing:'شاهد پیدا نشد',
  unknown:'نیاز به بازبینی'
}
function reviewResume({text='', job={}, profile={}, match, analyzeProfile, clean, skillMatch, cvSegments, evidenceOnly}) {
  const norm = clean || (v => ' '+String(v).normalize('NFKC').toLowerCase().replace(/ك/g,'ک').replace(/[يى]/g,'ی')
    .replace(/[آإأ]/g,'ا').replace(/[^\p{L}\p{N}+#]+/gu,' ').trim()+' ')
  const has = skillMatch || ((s,k) => s.includes(norm(k)))
  const plain = s => String(s || '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()
  const redact = s => plain(s).replace(/(?:https?:\/\/|www\.|linkedin\.com\/)\S+/gi,' ')
    .replace(/\S{1,100}@\S+/g,' ').replace(/(?:\+?[\d۰-۹٠-٩][ ()-]*){10,}/g,' ').trim()
  const title = redact(job.title).slice(0,120)
  const list = a => Array.isArray(a) ? a : []
  const labels = a => list(a).slice(0,48).filter(x=>typeof x==='string').map(redact)
    .filter(x=>x.length && x.length<=75 && /\p{L}/u.test(x))
  const raw = String(text || '')
  const lines = raw.slice(0,80000).split(/\r\n?|\n/)
  let limited = raw.length>80000 || lines.length>800
  const parts = []
  let section = ''
  for (const [i,line] of lines.slice(0,800).entries()) {
    if (line.length>1800) limited=true
    const safe = redact(line.slice(0,1800))
    if (!safe) continue
    const heading = norm(safe).trim()
    if (/^(?:skills?|technical skills|tools|مهارت(?: ها|های فنی)?|ابزارها)$/.test(heading)) { section='skills'; continue }
    if (/^(?:objective|career objective|interests|هدف شغلی|علایق)$/.test(heading)) { section='target'; continue }
    if (/^(?:courses|training|دوره ها|در حال یادگیری)$/.test(heading)) { section='learning'; continue }
    if (/^(?:(?:work |professional )?experience|projects?|summary|education|سوابق(?: کاری| شغلی)?|تجربه(?: کاری| شغلی)?|پروژه(?: ها)?|تحصیلات|خلاصه)$/.test(heading)) { section=''; continue }
    for (const value of safe.split(/[؛;!?؟]|\.(?=\s|$)|\s+(?:ولی|اما|but|however)\s+/i)) {
      const phrase = value.trim()
      if (!phrase) continue
      if (parts.length===700) { limited=true; break }
      const words = norm(phrase)
      parts.push({line:i+1,phrase,words,section})
    }
    if (parts.length===700) { limited=true; break }
  }
  const short = parts.reduce((n,x)=>n+x.words.trim().split(' ').length,0)<6
  const garbled = !!profile.extraction || /[\uFFFD\uE000-\uF8FF]/u.test(raw) || /(?:^|\s)(?:\p{L}\s+){6}\p{L}(?=\s|$)/u.test(raw)
  const warnings = []
  if (garbled) warnings.push('اول متن خوانده‌شده را با فایل اصلی تطبیق بده. حروف جدا، ستون‌ها و تاریخ‌ها را اصلاح کن.')
  if (limited) warnings.push('بخشی از متن طولانی بررسی نشد. برای بررسی دقیق‌تر، سوابق مرتبط را جدا وارد کن.')
  if (short) warnings.push('برای بررسی تجربه، زیر عنوان شغلی یک کار واقعی، ابزار و نتیجه‌اش را بنویس.')
  const action = / (?:ساختم|نوشتم|اجرا کردم|طراحی کردم|توسعه دادم|مدیریت کردم|هدایت کردم|تحلیل کردم|پیاده سازی کردم|تهیه کردم|خودکار کردم|انجام دادم|کاهش دادم|افزایش دادم|بهبود دادم|built|implemented|created|developed|maintained|led|shipped|improved|reduced|increased|delivered|designed|automated|analyzed|analysed|managed|processed|deployed|wrote) /
  const rank = ['missing','target','learning','mentioned','evidence']
  function locate(skill) {
    let best = {status:'missing',skill}, denied
    for (const p of parts) {
      if (!has(p.words,skill)) continue
      const w = p.words
      const split = cvSegments && (p.split ||= cvSegments(p.phrase))
      const negative = split ? has(split.negative,skill) : / (?:ندارم|نیستم|فاقد|بلد نیستم|بدون تجربه|no experience|not|never|without) /.test(w)
      const study = / یاد می ?گیرم | خواهم اموخت | اموزش می ?بینم /.test(w) || (split ? has(split.learning,skill) : / (?:در حال یادگیری|studying|currently learning) /.test(w))
      const goal = p.section==='target' || (split && evidenceOnly
        ? !has(norm(evidenceOnly(split.text)),skill)
        : / (?:به دنبال|هدف شغلی|علاقه مند|seeking|looking for|want to|target role|interested in) /.test(w))
      const status = negative ? 'negated' : study || p.section==='learning' ? 'learning' : goal ? 'target'
        : p.section!=='skills' && action.test(w) && w.trim().split(' ').length>=4 ? 'evidence' : 'mentioned'
      // Keep a complete short quote. A long line gets a pointer, never a misleading fragment.
      const item = {status,skill,line:p.line,quote:p.phrase.length<=200?p.phrase:''}
      if (negative) denied=item
      else if (rank.indexOf(status)>rank.indexOf(best.status)) best=item
    }
    if (denied && ['mentioned','evidence'].includes(best.status)) return {...denied,status:'unknown',conflict:best.line}
    if (denied) return denied
    if (best.status==='missing' && (garbled || limited || short)) best.status='unknown'
    return best
  }
  const jd = String(job.description || '').slice(0,9000).replace(/\S{300,}/g,' ')
  const adLines = jd.split(/[\r\n;؛!?؟]+|\.(?=\s|$)/).slice(0,100).map(redact)
    .filter(x=>x.length>3 && x.length<=165).map(quote=>({quote,words:norm(quote)}))
  // A role can have no dictionary skills. Use the posting's own wording as
  // a writing prompt without turning an inferred duty into a requirement.
  const duty = / (?:مسئولیت|وظایف|طراحی|بررسی|پاسخ ?گویی|مراقبت|پیگیری|هماهنگی|تهیه|تمیزکاری|فروش|نوشتن|برگزاری|انجام|مدیریت|تولید|کنترل|پشتیبانی|نگهداری|تعمیر|ثبت|جابجایی|حمل|ارائه|deliver|build|design|maintain|prepare|manage|review|coordinate|support|provide|assist|responsibilities|duties) /
  const prompt = adLines.find(x=>x.words.trim().split(' ').length>=4 && duty.test(x.words) &&
    !/ (?:مزایا|بیمه|تماس با|ارسال رزومه|حقوق توافقی|benefits|apply|compensation) /.test(x.words))?.quote
  const rows = [], seen=[], quoted=new Set()
  const duplicate = s => seen.some(k=>norm(s)===norm(k) || (has(norm(s),k) && has(norm(k),s)))
  function add(kind, names) {
    if (rows.length>=18) return
    // Keep an explicit OR intact even when another line also mentions one option.
    const choices = [...new Set(labels(names))].filter(k=>kind==='alternative'||!duplicate(k))
    if (!choices.length) return
    seen.push(...choices)
    const hits = choices.map(locate)
    const best = hits.sort((a,b)=>rank.indexOf(b.status)-rank.indexOf(a.status))[0]
    const entry = {...best, kind, name:choices.join(' یا ')}
    if (choices.length>1 && !['mentioned','evidence'].includes(best.status)) {
      entry.status = hits.every(x=>x.status==='missing') ? 'missing' : 'unknown'
      entry.options = hits.map(x=>x.skill+' («'+kcReviewStates[x.status]+'»)').join('، ')
    }
    entry.ad = adLines.find(x=>has(x.words,best.skill))?.quote
    if (quoted.has(entry.ad)) entry.ad=undefined
    if (entry.ad) quoted.add(entry.ad)
    rows.push(entry)
  }
  for (const s of labels(job.requiredSkills)) add('required',[s])
  for (const group of list(job.alternativeSkillGroups).slice(0,15)) add('alternative',group)
  for (const s of labels(job.preferredSkills)) add('preferred',[s])
  const terms = analyzeProfile?.(jd)?.skills || []
  for (const s of [...labels(job.skills), ...labels(terms)]) add('context',[s])
  if (rows.length===18) warnings.push('گزارش تا ۱۸ مورد را به ترتیب اولویت نمایش می‌دهد.')
  const required = rows.filter(r=>['required','alternative'].includes(r.kind))
  const proof = required.filter(r=>r.status==='evidence').length
  const summary = required.length
    ? 'از '+required.length.toLocaleString('fa-IR')+' شرط مهارتی بررسی‌شده، برای '+proof.toLocaleString('fa-IR')+' مورد شرح کار پیدا شد.'
    : 'مهارت الزامی جداگانه مشخص نشده است.'
  const min = job.requirements?.minYears
  if (Number.isFinite(min) && min>0) {
    const years = match?.years
    warnings.push('حداقل سابقهٔ درج‌شده '+min.toLocaleString('fa-IR')+' سال است. ' +
      (Number.isFinite(years)?'برآورد مرتبط '+years.toLocaleString('fa-IR')+' سال است. ':'')+
      'تاریخ شروع و پایان هر سمت مرتبط را بررسی کن.')
  }
  const first = required.find(r=>r.status==='mentioned') || required.find(r=>r.status!=='evidence') ||
    rows.find(r=>r.status==='mentioned') || rows.find(r=>r.status==='evidence')
  const step = !first ? 'یک وظیفهٔ اصلی آگهی را انتخاب کن. اگر آن را انجام داده‌ای، یک نمونهٔ واقعی از کار و نتیجه‌اش بنویس.'
    : first.status==='evidence' ? 'در سطر '+first.line.toLocaleString('fa-IR')+' سهم خودت و نتیجهٔ قابل‌بررسی را روشن کن. اگر عدد دقیقی نداری، نتیجه را با یک مثال واقعی توضیح بده.'
    : first.status==='mentioned' ? 'کنار «'+first.skill+'» یک مثال بیاور. در کدام کار از آن استفاده کردی و چه چیزی تغییر کرد؟'
    : first.status==='learning' ? '«'+first.name+'» را در بخش یادگیری یا پروژهٔ آموزشی نگه دار. آن را سابقهٔ شغلی حساب نکن.'
    : 'شرط «'+first.name+'» را با اصل سوابق تطبیق بده. فقط اگر تجربهٔ واقعی داری، نمونه‌اش را اضافه کن.'
  return {title, rows, summary, warnings, step, prompt:!first?prompt:undefined, external:!!job.external}
}

function reviewNote(report, note='') {
  return ['برگهٔ اصلاح رزومه برای «'+report.title+'»', report.summary, ...report.warnings, report.step,
    ...report.rows.map(r=>reviewHeading(r,report.external)+' · '+kcReviewStates[r.status]+(r.line?' · سطر '+r.line:'')),
    'یادداشت خودم', note.trim() || 'کار و مسئولیت من …\nابزار یا روش …\nنتیجهٔ قابل بررسی …'].join('\n')
}

function reviewHeading(row,external) {
  return ({required:external?'شرط واردشده':'الزامی',alternative:'یکی از گزینه‌ها',preferred:'ترجیحی',context:'مرتبط با آگهی'})[row.kind]+' · '+row.name
}

function createReview(opts) {
  const {container} = opts
  const report = reviewResume(opts)
  const put = (parent,tag,text,cls) => {
    const el = container.ownerDocument.createElement(tag)
    if (text) el.textContent = text
    if (cls) el.className = cls
    parent.append(el)
    return el
  }
  container.replaceChildren()
  const panel = put(container,'section','','kc-review')
  const heading = put(panel,'h4','بازبینی رزومه برای «'+report.title+'»')
  heading.tabIndex = -1
  put(panel,'p',report.summary)
  for (const warning of report.warnings) put(panel,'p',warning,'hint')
  if (report.prompt) put(panel,'p','از متن آگهی «'+report.prompt+'»','kc-review-duty')
  put(panel,'p',report.step,'why')
  if (report.rows.length) {
    put(panel,'p','این بررسی فقط از متن ورودی استفاده می‌کند. نبود شاهد، نداشتن مهارت را ثابت نمی‌کند.','sub')
    let ul = put(panel,'ul')
    for (const [index,row] of report.rows.entries()) {
      if (index===4) {
        const details = put(panel,'details')
        put(details,'summary','بررسی '+(report.rows.length-4).toLocaleString('fa-IR')+' مورد دیگر')
        ul = put(details,'ul')
      }
      const li = put(ul,'li')
      li.dataset.status = row.status
      put(li,'strong',reviewHeading(row,report.external)).dir='auto'
      put(li,'span',' · '+kcReviewStates[row.status])
      if (row.ad) put(li,'div','متن آگهی «'+row.ad+'»','sub')
      if (row.line) put(li,'div','رزومه، سطر '+row.line.toLocaleString('fa-IR')+(row.quote?' «'+row.quote+'»':''),'kc-review-evidence')
      if (row.conflict) put(li,'div','با اشارهٔ سطر '+row.conflict.toLocaleString('fa-IR')+' هم بررسی کن.')
      if (row.options) put(li,'div',row.options)
    }
  } else put(panel,'p',report.external?'در کادر مهارت‌های الزامی، فقط موارد صریح آگهی را وارد کن.':'برای این موقعیت، شروط آگهی اصلی را هم بخوان.')
  const label = put(panel,'label','یک نمونه از کار خودت بنویس','field')
  const note = put(label,'textarea','','kc-review-note')
  note.dir='auto'
  note.maxLength=1200
  note.rows=3
  note.placeholder='چه کاری انجام دادی، با چه ابزاری و با چه نتیجه‌ای؟'
  note.autocomplete='off'
  note.spellcheck=false
  put(panel,'p','این یادداشت فقط در همین برگه می‌ماند و با تغییر رزومه یا پاک کردن ورودی‌ها حذف می‌شود. فایل فقط گزارش و یادداشت تو را دارد و نقل‌قول‌های رزومه در آن نمی‌آید.','sub')
  const button = put(panel,'button','دریافت برگهٔ اصلاح و یادداشت (TXT)','minor kc-review-export')
  button.type='button'
  button.onclick = () => {
    const file = new Blob(['\uFEFF',reviewNote(report,note.value)],{type:'text/plain;charset=utf-8'})
    const url = URL.createObjectURL(file)
    const a = put(panel,'a')
    a.href=url
    a.download='karchin-review.txt'
    try { a.click() }
    finally { a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1200) }
  }
  return {destroy(){note.value='';button.onclick=null;panel.remove()}}
}

export { createReview, reviewResume, reviewNote }
