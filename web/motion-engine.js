// Karchin V6 Kinetic Motion Graphics Engine
// Zero-CDN, CSP-safe SVG + Web Animations API (WAAPI) choreography with instant prefers-reduced-motion fallback.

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

function createMotionEngine(options = {}) {
  const doc = options.document || (typeof document !== 'undefined' ? document : null)
  const win = options.window || (typeof window !== 'undefined' ? window : null)
  let activeAnims = []
  let activeRaf = 0
  let traceTimer = 0
  let currentScenarioIndex = 0
  let liveScenario = null
  let paused = false

  function isReducedMotion() {
    if (!win || typeof win.matchMedia !== 'function') return true
    try {
      return win.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      return false
    }
  }

  function clearActiveAnimations() {
    for (const anim of activeAnims) {
      try { anim.cancel() } catch {}
    }
    activeAnims = []
    if (activeRaf && win && win.cancelAnimationFrame) {
      win.cancelAnimationFrame(activeRaf)
      activeRaf = 0
    }
    if (traceTimer) {
      clearTimeout(traceTimer)
      traceTimer = 0
    }
  }

  function getActiveScenario() {
    if (liveScenario && currentScenarioIndex === -1) return liveScenario
    return MOTION_SCENARIOS[currentScenarioIndex] || MOTION_SCENARIOS[0]
  }

  function renderScenarioDom(scenario) {
    if (!doc || !scenario) return
    const setText = (id, text, dir) => {
      const node = doc.getElementById(id)
      if (!node) return
      node.textContent = text
      if (dir) node.setAttribute('dir', dir)
    }
    setText('kc-spec-cv-title', scenario.cvTitle)
    setText('kc-spec-cv-sub', scenario.cvSub)
    setText('kc-spec-phrase', `«${scenario.cvLine1}»`)
    setText('kc-spec-cv-line2', scenario.cvLine2)

    scenario.nodes.forEach((n, idx) => {
      const badge = doc.getElementById(`kc-spec-node-${idx + 1}`)
      if (badge) {
        badge.textContent = n.label
        badge.setAttribute('dir', n.dir || 'auto')
        badge.dataset.status = n.status
      }
    })

    setText('kc-spec-win-title', scenario.winner.title)
    setText('kc-spec-win-meta', scenario.winner.meta)
    setText('kc-spec-match-req', scenario.winner.matchBadge)
    setText('kc-spec-gap-req', scenario.winner.gapBadge)
    setText('kc-spec-run-title', scenario.runnerUp.title)
    setText('kc-spec-run-meta', scenario.runnerUp.meta)
    setText('kc-spec-run-pct', motionFaInt(scenario.runnerUp.pct) + '٪')

    const ring = doc.getElementById('kc-stage-ring')
    const circumference = 113.1 // 2 * PI * 18
    const targetOffset = circumference * (1 - Math.min(100, Math.max(0, scenario.winner.pct)) / 100)
    if (ring) {
      ring.style.strokeDasharray = String(circumference)
      ring.style.strokeDashoffset = String(targetOffset.toFixed(2))
    }
    setText('kc-stage-pct', motionFaInt(scenario.winner.pct) + '٪')

    const tabs = doc.querySelectorAll('[data-kc-scenario]')
    tabs.forEach(btn => {
      const key = btn.getAttribute('data-kc-scenario')
      const selected = (currentScenarioIndex === -1 && key === 'live') ||
        (currentScenarioIndex >= 0 && MOTION_SCENARIOS[currentScenarioIndex]?.id === key)
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false')
      btn.classList.toggle('is-active', selected)
    })
    const liveTab = doc.getElementById('kc-scenario-live')
    if (liveTab) liveTab.hidden = !liveScenario
  }

  function settleSpecimenImmediate() {
    clearActiveAnimations()
    if (!doc) return
    const spec = doc.getElementById('kc-evidence-specimen')
    if (spec) spec.classList.remove('is-tracing')
    renderScenarioDom(getActiveScenario())
    for (const id of ['kc-trace-path', 'kc-trace-path-2', 'kc-trace-gap-path']) {
      const p = doc.getElementById(id)
      if (p) p.style.strokeDashoffset = '0'
    }
    for (const id of ['kc-packet-1', 'kc-packet-2', 'kc-scan-beam']) {
      const el = doc.getElementById(id)
      if (el) el.style.opacity = '0'
    }
  }

  function playSpecimenTrace() {
    if (!doc) return
    const scenario = getActiveScenario()
    renderScenarioDom(scenario)
    const spec = doc.getElementById('kc-evidence-specimen')
    if (!spec) return

    if (isReducedMotion() || paused) {
      settleSpecimenImmediate()
      return
    }

    clearActiveAnimations()
    spec.classList.remove('is-tracing')
    void spec.offsetWidth
    spec.classList.add('is-tracing')

    const scanBeam = doc.getElementById('kc-scan-beam')
    if (scanBeam && typeof scanBeam.animate === 'function') {
      activeAnims.push(scanBeam.animate([
        { transform: 'translateY(0px)', opacity: 0 },
        { transform: 'translateY(10px)', opacity: 0.92, offset: 0.2 },
        { transform: 'translateY(62px)', opacity: 0.92, offset: 0.82 },
        { transform: 'translateY(74px)', opacity: 0 }
      ], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }))
    }

    // Bezier conduits in RTL coordinate space (viewBox 0 0 520 220): Right CV (x=378) -> Center Nodes (x=260) -> Left Winner Card (x=142)
    const conduits = [
      { id: 'kc-trace-path', delay: 140, dur: 300 },
      { id: 'kc-trace-path-2', delay: 185, dur: 300 },
      { id: 'kc-trace-gap-path', delay: 240, dur: 280 }
    ]
    for (const c of conduits) {
      const path = doc.getElementById(c.id)
      if (path && typeof path.animate === 'function') {
        const len = typeof path.getTotalLength === 'function' ? Math.ceil(path.getTotalLength()) : 260
        path.style.strokeDasharray = String(len)
        activeAnims.push(path.animate([
          { strokeDashoffset: len },
          { strokeDashoffset: 0 }
        ], { duration: c.dur, delay: c.delay, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }))
      }
    }

    // Traveling vector data packets along upper & middle cubic-bezier tracks
    const pkt1 = doc.getElementById('kc-packet-1')
    if (pkt1 && typeof pkt1.animate === 'function') {
      const frames1 = sampleCubicBezier([382, 62], [312, 62], [206, 56], [142, 56], 14)
      activeAnims.push(pkt1.animate(frames1, {
        duration: 360,
        delay: 150,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards'
      }))
    }
    const pkt2 = doc.getElementById('kc-packet-2')
    if (pkt2 && typeof pkt2.animate === 'function') {
      const frames2 = sampleCubicBezier([382, 108], [312, 108], [206, 78], [142, 78], 14)
      activeAnims.push(pkt2.animate(frames2, {
        duration: 370,
        delay: 195,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards'
      }))
    }

    // Center skill capsules sequential lock-in (< 200ms stagger)
    ;['kc-spec-node-1', 'kc-spec-node-2', 'kc-spec-node-3'].forEach((id, i) => {
      const node = doc.getElementById(id)
      if (node && typeof node.animate === 'function') {
        activeAnims.push(node.animate([
          { transform: 'scale(0.92)', opacity: 0.55 },
          { transform: 'scale(1.03)', opacity: 1, offset: 0.7 },
          { transform: 'scale(1)', opacity: 1 }
        ], { duration: 220, delay: 170 + i * 50, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }))
      }
    })

    // Winner job card physical settle + radial gauge + tabular Persian counter (total sequence <= 670ms < 700ms)
    const winCard = doc.getElementById('kc-spec-winner-card')
    if (winCard && typeof winCard.animate === 'function') {
      activeAnims.push(winCard.animate([
        { transform: 'translateY(4px) scale(0.988)' },
        { transform: 'translateY(-2px) scale(1.008)', offset: 0.65 },
        { transform: 'translateY(0px) scale(1)' }
      ], { duration: 240, delay: 410, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }))
    }

    const ring = doc.getElementById('kc-stage-ring')
    const circumference = 113.1
    const targetOffset = circumference * (1 - scenario.winner.pct / 100)
    if (ring && typeof ring.animate === 'function') {
      activeAnims.push(ring.animate([
        { strokeDashoffset: circumference },
        { strokeDashoffset: targetOffset }
      ], { duration: 260, delay: 400, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }))
    }

    const pctEl = doc.getElementById('kc-stage-pct')
    if (pctEl && win && win.requestAnimationFrame) {
      const target = scenario.winner.pct
      const startTs = (win.performance ? win.performance.now() : Date.now()) + 390
      const dur = 260
      const step = now => {
        const t = now || (win.performance ? win.performance.now() : Date.now())
        if (t < startTs) {
          activeRaf = win.requestAnimationFrame(step)
          return
        }
        const p = Math.min(1, (t - startTs) / dur)
        const eased = 1 - Math.pow(1 - p, 3)
        pctEl.textContent = motionFaInt(Math.round(target * eased)) + '٪'
        if (p < 1) activeRaf = win.requestAnimationFrame(step)
        else activeRaf = 0
      }
      activeRaf = win.requestAnimationFrame(step)
    }

    traceTimer = setTimeout(() => {
      spec.classList.remove('is-tracing')
      traceTimer = 0
    }, 670)
  }

  function selectScenario(keyOrIndex, shouldAnimate = true) {
    if (keyOrIndex === 'live' && liveScenario) {
      currentScenarioIndex = -1
    } else if (typeof keyOrIndex === 'number') {
      currentScenarioIndex = Math.max(0, Math.min(MOTION_SCENARIOS.length - 1, keyOrIndex))
    } else {
      const found = MOTION_SCENARIOS.findIndex(s => s.id === keyOrIndex)
      currentScenarioIndex = found >= 0 ? found : 0
    }
    if (shouldAnimate && !isReducedMotion()) playSpecimenTrace()
    else settleSpecimenImmediate()
  }

  function syncLiveSkills(payload = {}, shouldAnimate = false) {
    const built = buildLiveMotionScenario(payload)
    liveScenario = built
    const liveTab = doc && doc.getElementById('kc-scenario-live')
    if (liveTab) liveTab.hidden = !built
    if (built) {
      currentScenarioIndex = -1
      if (shouldAnimate && !isReducedMotion()) playSpecimenTrace()
      else renderScenarioDom(built)
    } else if (currentScenarioIndex === -1) {
      currentScenarioIndex = 0
      renderScenarioDom(MOTION_SCENARIOS[0])
    }
  }

  function animateStageTransition(container) {
    if (!container || isReducedMotion() || typeof container.animate !== 'function') return
    try {
      container.animate([
        { opacity: 0.01, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'translateY(0px)' }
      ], { duration: 230, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
    } catch {}
  }

  function animateCardCascade(listEl, maxItems = 8) {
    if (!listEl || isReducedMotion()) return
    const items = listEl.querySelectorAll('article')
    const count = Math.min(items.length, maxItems)
    for (let i = 0; i < count; i++) {
      const card = items[i]
      if (typeof card.animate !== 'function') continue
      try {
        card.animate([
          { opacity: 0.01, transform: 'translateY(10px)' },
          { opacity: 1, transform: 'translateY(0px)' }
        ], {
          duration: 210,
          delay: i * 32,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards'
        })
      } catch {}
    }
  }

  function animateDetailSwitch(paneEl) {
    if (!paneEl || isReducedMotion()) return
    if (typeof paneEl.animate === 'function') {
      try {
        paneEl.animate([
          { opacity: 0.45, transform: 'translateX(-6px)' },
          { opacity: 1, transform: 'translateX(0px)' }
        ], { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
      } catch {}
    }
    const fills = paneEl.querySelectorAll('.kc-tele-fill')
    fills.forEach((bar, i) => {
      if (typeof bar.animate !== 'function') return
      const targetScale = Number(bar.dataset.scale || '0')
      try {
        bar.animate([
          { transform: 'scaleX(0)' },
          { transform: `scaleX(${targetScale})` }
        ], {
          duration: 260,
          delay: 30 + i * 35,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          fill: 'both'
        })
      } catch {}
    })
  }

  function bindSpecimenControls() {
    if (!doc) return
    renderScenarioDom(getActiveScenario())
    doc.querySelectorAll('[data-kc-scenario]').forEach(btn => {
      btn.addEventListener('click', () => {
        paused = false
        selectScenario(btn.getAttribute('data-kc-scenario'), true)
      })
    })
    if (win && typeof win.matchMedia === 'function') {
      try {
        const mq = win.matchMedia('(prefers-reduced-motion: reduce)')
        const listener = e => { if (e.matches) settleSpecimenImmediate() }
        if (mq.addEventListener) mq.addEventListener('change', listener)
      } catch {}
    }
  }

  return {
    isReducedMotion,
    playSpecimenTrace,
    settleSpecimenImmediate,
    selectScenario,
    syncLiveSkills,
    animateStageTransition,
    animateCardCascade,
    animateDetailSwitch,
    bindSpecimenControls,
    getActiveScenario
  }
}

export { MOTION_SCENARIOS, buildLiveMotionScenario, sampleCubicBezier, computeEvidenceTelemetry, createMotionEngine }
