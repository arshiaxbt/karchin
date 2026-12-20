const MOTION_FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
function motionFaInt(value) {
  const n = Math.max(0, Math.round(Number(value) || 0))
  return String(n).replace(/\d/g, d => MOTION_FA_DIGITS[Number(d)])
}

const MOTION_SCENARIOS = [
  {
    id: 'android',
    tabLabel: 'اندروید · Kotlin',
    cvTitle: 'رزومهٔ توسعه‌دهندهٔ موبایل',
    cvSub: '۴ سال سابقه · تهران',
    cvLine1: 'با Kotlin اپلیکیشن اندروید ساختم',
    cvLine2: 'معماری MVVM، اتصال REST API و تست واحد',
    nodes: [
      { label: 'Kotlin', status: 'matched', dir: 'ltr' },
      { label: 'Android SDK', status: 'matched', dir: 'ltr' },
      { label: 'Compose', status: 'gap', dir: 'ltr' }
    ],
    winner: {
      title: 'توسعه‌دهندهٔ ارشد اندروید',
      meta: 'تهران · تمام‌وقت · شواهد مستقیم',
      pct: 92,
      matchBadge: 'تجربهٔ Kotlin',
      gapBadge: 'Compose: در رزومه پیدا نشد'
    },
    runnerUp: {
      title: 'برنامه‌نویس موبایل (Kotlin)',
      meta: 'دورکاری · استخدامی',
      pct: 79
    }
  },
  {
    id: 'data',
    tabLabel: 'تحلیل داده · SQL',
    cvTitle: 'رزومهٔ تحلیلگر داده و BI',
    cvSub: '۳ سال سابقه · تهران',
    cvLine1: 'داشبوردهای فروش را با SQL و Power BI ساختم',
    cvLine2: 'پاک‌سازی داده با Python برای گزارش‌های ماهانه',
    nodes: [
      { label: 'SQL', status: 'matched', dir: 'ltr' },
      { label: 'Power BI', status: 'matched', dir: 'ltr' },
      { label: 'Airflow', status: 'gap', dir: 'ltr' }
    ],
    winner: {
      title: 'تحلیلگر داده و هوش تجاری',
      meta: 'تهران · ترکیبی · شواهد مستقیم',
      pct: 94,
      matchBadge: 'داشبورد SQL و BI',
      gapBadge: 'Airflow: در رزومه پیدا نشد'
    },
    runnerUp: {
      title: 'کارشناس گزارش‌دهی داده',
      meta: 'اصفهان · تمام‌وقت',
      pct: 81
    }
  },
  {
    id: 'product',
    tabLabel: 'طراحی محصول · Figma',
    cvTitle: 'رزومهٔ طراح محصول دیجیتال',
    cvSub: '۵ سال سابقه · دورکاری',
    cvLine1: 'مسیر خرید را در Figma و Design System بازطراحی کردم',
    cvLine2: 'اجرای مصاحبهٔ کاربری و آزمون کاربردپذیری موبایل',
    nodes: [
      { label: 'Figma', status: 'matched', dir: 'ltr' },
      { label: 'Design System', status: 'matched', dir: 'ltr' },
      { label: 'Motion 3D', status: 'gap', dir: 'ltr' }
    ],
    winner: {
      title: 'طراح ارشد محصول (UI/UX)',
      meta: 'دورکاری · تمام‌وقت · شواهد مستقیم',
      pct: 90,
      matchBadge: 'Figma و دیزاین سیستم',
      gapBadge: 'سه‌بعدی: در رزومه پیدا نشد'
    },
    runnerUp: {
      title: 'طراح رابط کاربری وب',
      meta: 'تهران · حضوری',
      pct: 77
    }
  }
]

function buildLiveMotionScenario(input = {}) {
  const rawSkills = Array.isArray(input.skills) ? input.skills.filter(Boolean) : []
  const cleanText = String(input.text || '').replace(/\s+/g, ' ').trim()
  if (!rawSkills.length && cleanText.length < 14) return null
  const s1 = String(rawSkills[0] || input.role || 'مهارت اصلی').slice(0, 20)
  const s2 = String(rawSkills[1] || (rawSkills.length > 0 ? 'سابقهٔ مرتبط' : 'کلیدواژهٔ رزومه')).slice(0, 20)
  const roleLabel = String(input.role || '').trim() || 'موقعیت متناسب با رزومهٔ شما'
  const firstLine = cleanText
    ? cleanText.slice(0, 46) + (cleanText.length > 46 ? '…' : '')
    : 'مهارت‌های استخراج‌شده از رزومهٔ شما'
  const pct = Math.min(96, Math.max(72, 74 + Math.min(rawSkills.length, 6) * 3))
  return {
    id: 'live',
    tabLabel: 'رزومهٔ شما',
    cvTitle: 'سیگنال‌های رزومهٔ فعلی شما',
    cvSub: rawSkills.length ? `${motionFaInt(rawSkills.length)} مهارت تشخیص داده شد` : 'استخراج زنده در مرورگر',
    cvLine1: firstLine,
    cvLine2: rawSkills.slice(0, 4).join(' · ') || 'آمادهٔ تطبیق با آگهی‌های فعال',
    nodes: [
      { label: s1, status: 'matched', dir: /[A-Za-z]/.test(s1) ? 'ltr' : 'rtl' },
      { label: s2, status: 'matched', dir: /[A-Za-z]/.test(s2) ? 'ltr' : 'rtl' },
      { label: 'شرط تکمیلی آگهی', status: 'gap', dir: 'rtl' }
    ],
    winner: {
      title: roleLabel.slice(0, 34),
      meta: (input.city ? `${input.city} · ` : '') + 'تطبیق محلی در مرورگر',
      pct,
      matchBadge: `شاهد: ${s1}`,
      gapBadge: 'کسری‌ها شفاف جدا می‌شوند'
    },
    runnerUp: {
      title: 'گزینه‌های هم‌خانواده در فهرست',
      meta: 'رتبه‌بندی بر پایهٔ شواهد واقعی',
      pct: Math.max(64, pct - 13)
    }
  }
}

function sampleCubicBezier(p0, p1, p2, p3, steps = 14) {
  const frames = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    const op = i === 0 ? 0 : i === steps ? 0 : i < 3 ? i / 3 : i > steps - 3 ? (steps - i) / 3 : 1
    frames.push({
      transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`,
      opacity: Number(op.toFixed(2))
    })
  }
  return frames
}

function computeEvidenceTelemetry(job = {}) {
  const reqMatched = Array.isArray(job.matchedRequired) ? job.matchedRequired.length : 0
  const reqMissing = Array.isArray(job.missingRequired) ? job.missingRequired.length : 0
  const prefMatched = Array.isArray(job.matchedPreferred) ? job.matchedPreferred.length : 0
  const prefMissing = Array.isArray(job.missingPreferred) ? job.missingPreferred.length : 0
  const genericMatched = Array.isArray(job.matched) ? job.matched.length : 0
  const reqTotal = reqMatched + reqMissing
  const prefTotal = prefMatched + prefMissing

  let skillPct = 0
  let skillNote = 'بدون فهرست مهارت در آگهی'
  if (reqTotal > 0) {
    skillPct = Math.round((reqMatched / reqTotal) * 100)
    skillNote = `${motionFaInt(reqMatched)} از ${motionFaInt(reqTotal)} مهارت الزامی`
  } else if (genericMatched > 0 || prefTotal > 0) {
    const denom = Math.max(genericMatched + prefMissing, 1)
    skillPct = Math.min(100, Math.round(((genericMatched || prefMatched) / denom) * 100))
    skillNote = `${motionFaInt(genericMatched || prefMatched)} مهارت مشترک در رزومه`
  }

  let rolePct = 48
  let roleNote = 'هم‌پوشانی کلیدواژه‌های شغلی'
  if (job.roleExact || job.titleExact) {
    rolePct = 95
    roleNote = 'تطابق مستقیم عنوان شغلی'
  } else if (job.titleHit || (typeof job.score === 'number' && job.score >= 75)) {
    rolePct = 82
    roleNote = 'نقش هم‌خانواده با تجربهٔ شما'
  } else if (typeof job.score === 'number' && job.score > 0) {
    rolePct = Math.max(38, Math.min(78, Math.round(job.score)))
  }

  const hasKnownCity = Boolean(job.city && !/نامشخص/.test(job.city))
  const isRemote = Boolean(job.remote || job.workMode === 'remote')
  const cityConflict = Array.isArray(job.preferenceDiffs) && job.preferenceDiffs.some(d => /شهر/.test(String(d)))
  let locPct = cityConflict ? 42 : (hasKnownCity || isRemote ? 90 : 58)
  let locNote = isRemote
    ? (hasKnownCity ? `${job.city} · دورکاری` : 'دورکاری تأییدشده')
    : (hasKnownCity ? String(job.city) : 'شهر در آگهی ذکر نشده')
  if (cityConflict) locNote += ' (متفاوت با ترجیح)'

  let coverageCount = 1 // title always exists
  if (hasKnownCity || isRemote) coverageCount++
  if (reqTotal > 0 || prefTotal > 0 || (Array.isArray(job.skills) && job.skills.length > 0)) coverageCount++
  if (job.hasDisclosedCompensation || (job.compensation && (job.compensation.min || job.compensation.max))) coverageCount++
  if (job.postedAt || job.lastSeen) coverageCount++
  const dataPct = Math.round((coverageCount / 5) * 100)
  const dataNote = coverageCount <= 2
    ? 'فقط عنوان و شهر موجوده'
    : `${motionFaInt(coverageCount)} از ۵ شاخص اطلاعاتی شفاف`

  return [
    { id: 'skills', label: 'مهارت‌های مستقیم', pct: skillPct, note: skillNote, tone: reqMissing > 0 && reqMatched === 0 ? 'gap' : 'match' },
    { id: 'role', label: 'هم‌خوانی عنوان و نقش', pct: rolePct, note: roleNote, tone: 'cobalt' },
    { id: 'location', label: 'شهر و شیوهٔ همکاری', pct: locPct, note: locNote, tone: cityConflict ? 'gap' : 'cobalt' },
    { id: 'coverage', label: 'شفافیت دادهٔ آگهی', pct: dataPct, note: dataNote, tone: coverageCount <= 2 ? 'gap' : 'neutral' }
  ]
}

/** Flight, example and result choreography. No timer owns application state. */
function createMotionEngine({document:doc,window:win}={}) {
  const media=win?.matchMedia?.('(prefers-reduced-motion: reduce)')
  const isReducedMotion=()=>!!media?.matches
  const get=id=>doc?.getElementById(id)
  const running=new Set()
  const ease='cubic-bezier(.16,.76,.26,1)'
  function play(el,frames,duration,delay=0,easing=ease) {
    if(!el?.animate || isReducedMotion())return
    const a=el.animate(frames,{duration,easing,delay,fill:'backwards'})
    running.add(a)
    a.oncancel=a.onfinish=()=>running.delete(a)
    return a
  }
  function stop(){
    for(const a of running)a.cancel()
    running.clear()
  }
  media?.addEventListener?.('change',e=>{if(e.matches)stop()})
  doc?.addEventListener('visibilitychange',()=>{if(doc.hidden)stop()})

  let flightFrames
  function fly(){
    const plane=get('plane'), arc=get('arc')
    if(!plane || !arc || isReducedMotion() || !arc.getTotalLength)return
    stop()
    // Sample by arc length. Banking depends on local heading, not screen size.
    if(!flightFrames){
      const length=arc.getTotalLength()
      flightFrames=Array.from({length:121},(_,i)=>{
        const t=i/120,s=t*length,p=arc.getPointAtLength(s)
        const a=arc.getPointAtLength(Math.max(0,s-2)),b=arc.getPointAtLength(Math.min(length,s+2))
        const angle=Math.atan2(a.y-b.y,a.x-b.x)*180/Math.PI-32
        const scale=.22+.78*t*t
        const bank=1-.66*Math.sin(Math.PI*t)**4
        return {transform:'translate('+p.x+'px,'+p.y+'px) rotate('+angle+'deg) scale('+scale+','+scale*bank+')',opacity:Math.min(1,t*5)}
      })
      // Unwrap the angle over the loop to prevent a spurious full turn.
      for(let i=1;i<flightFrames.length;i++){
        const angle=f=>Number(f.transform.split('rotate(')[1].split('deg')[0])
        const frame=flightFrames[i],rot=angle(frame)
        const nearest=rot+360*Math.round((angle(flightFrames[i-1])-rot)/360)
        frame.transform=frame.transform.replace('rotate('+rot,'rotate('+nearest)
      }
    }
    play(plane,flightFrames,2650,90,'cubic-bezier(.32,.08,.19,1)')
    play(arc,[{opacity:0},{opacity:0,offset:.21},{opacity:.95}],2450)
    play(get('bank'),[{transform:'translateY(0)'},{transform:'translateY(-8px) rotate(2deg)'},{transform:'translateY(0)'}],1850,2730,'ease-in-out')
  }
  let live=null,selected=0
  function showExample(){
    const scenario=selected===-1&&live?live:MOTION_SCENARIOS[selected]||MOTION_SCENARIOS[0]
    for(const [id,value] of Object.entries({
      'phrase':'«'+scenario.cvLine1+'»','win-title':scenario.winner.title,
      'match-req':scenario.winner.matchBadge,'gap-req':scenario.winner.gapBadge
    }))get('kc-spec-'+id).textContent=value
    doc.querySelectorAll('[data-kc-scenario]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.kcScenario===scenario.id)))
    get('kc-scenario-live').hidden=!live
    const cells=get('kc-evidence-specimen').children
    Array.from(cells).forEach((el,i)=>reveal(el,12,i*100))
  }
  function bindSpecimenControls(){
    doc.querySelectorAll('[data-kc-scenario]').forEach(btn=>btn.addEventListener('click',()=>{
      selected=MOTION_SCENARIOS.findIndex(x=>x.id===btn.dataset.kcScenario)
      showExample()
    }))
    get('kc-how').addEventListener('click',()=>{
      get('kc-tour').showModal()
      showExample()
    })
    get('kc-tourclose').addEventListener('click',()=>get('kc-tour').close())
    get('kc-replay-trace').addEventListener('click',fly)
    const toggle=get('kc-menu'),links=get('kc-links')
    get('kc-tour').addEventListener('close',()=>{if(toggle.offsetWidth)toggle.focus()})
    const menu=open=>{
      toggle.setAttribute('aria-expanded',String(open))
      links.classList.toggle('open',open)
    }
    toggle.onclick=()=>{const open=!links.classList.contains('open'); menu(open); if(open)get('kc-how').focus()}
    doc.addEventListener('click',e=>{if(!toggle.contains(e.target))menu(false)})
    doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&links.classList.contains('open')){menu(false);toggle.focus()}})
    const lights=doc.querySelector('.lights')
    if(!isReducedMotion())for(let i=0;i<24;i++){
      const dot=doc.createElement('i')
      dot.style.left=(7+(i*19.7)%46)+'%'
      dot.style.top=(i%2?70+(i*31.7)%24:4+(i*13.7)%18)+'%'
      dot.style.opacity='0'
      lights.append(dot)
      play(dot,[{opacity:0},{opacity:.96},{opacity:0}],1900,i*109)
    }
    fly()
  }
  function syncLiveSkills(input={},animate=false){
    live=buildLiveMotionScenario(input)
    if(selected===-1&&!live)selected=0
    if(animate&&live)play(get('bank'),[{transform:'translate(0)'},{transform:'translate(-28px,-18px) rotate(4deg)'},{transform:'translate(0)'}],780)
  }
  function reveal(el,y,delay=0){
    play(el,[{opacity:0,transform:'translateY('+y+'px)'},{opacity:1,transform:'none'}],410,delay)
  }
  function animateStageTransition(el){reveal(el,12)}
  function animateCardCascade(list){
    Array.from(list.querySelectorAll('article')).slice(0,6).forEach((el,i)=>reveal(el,22,32+i*48))
  }
  function animateDetailSwitch(el){
    reveal(el.firstElementChild,10)
    el.querySelectorAll('.kc-tele-fill,.kc-verdict-fill').forEach((bar,i)=>{
      play(bar,[{transform:'scaleX(0)'},{transform:bar.style.transform||'none'}],520,i*65)
    })
  }
  return {isReducedMotion,bindSpecimenControls,syncLiveSkills,animateStageTransition,animateCardCascade,animateDetailSwitch,stop,fly}
}
export { MOTION_SCENARIOS, buildLiveMotionScenario, sampleCubicBezier, computeEvidenceTelemetry, createMotionEngine }
