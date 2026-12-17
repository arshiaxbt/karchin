// Track dates are civil YYYY-MM-DD values in the same calendar as the editor.
// One entry per real milestone. A board move never invents intermediate events.
function boardMove(track, destination, today) {
  if (!Number.isInteger(destination) || destination < 0 || destination > 7 ||
      destination === track.stage || !Array.isArray(track.dates) || !today) return null
  const dates = track.dates.slice()
  if (!dates[destination]) dates[destination] = today
  const known = dates.slice(0, 6).filter(Boolean)
  if (known.some((d, i) => d > today || (i && d < known[i - 1]))) return null
  return { ...track, stage: destination, dates,
    follow: destination < 3 ? track.follow || '' : '', nextFollow: '' }
}

function boardDate(day, delta) {
  return new Date(Date.parse(day + 'T00:00:00Z') + delta * 86400000).toISOString().slice(0, 10)
}

function boardDelay(track, today) {
  if (track.stage >= 3 || !track.follow || track.follow > today) return null
  const follow = boardDate(today, 1)
  // Preserve spacing when a two-step reminder slips past its original due date.
  const nextFollow = track.stage === 2 && track.nextFollow > track.follow
    ? boardDate(follow, (Date.parse(track.nextFollow) - Date.parse(track.follow)) / 86400000) : ''
  return { ...track, follow, nextFollow }
}

function boardInfo(track, job, today, now) {
  const follow = track.stage < 3 && track.follow || ''
  const ended = track.stage === 5 || track.stage === 7
  const expired = job?.expired === true || Date.parse(job ? job.expiresAt : track.facts?.expiresAt) <= now
  const missing = !job || expired || job.closed === true || job.validated === false
  const due = !!follow && follow <= today
  const week = !!follow && follow > today && follow <= boardDate(today, 7)
  const updated = track.dates[track.stage] || ''
  const pending = !ended && !follow && !!updated && updated <= boardDate(today, -14)
  const action = [
    'شرایط آگهی را مرور کن', 'نسخهٔ نهایی درخواست را بررسی کن',
    due ? 'پیش از پیگیری، پاسخ‌های تازه را بررسی کن' : 'پاسخ کارفرما را بررسی کن',
    'پرسش‌ها و نتیجهٔ مصاحبه را یادداشت کن', 'شرایط پیشنهاد و مهلت تصمیم را بررسی کن',
    'پرونده بسته شده', 'پاسخ را مرور کن و مرحلهٔ بعد را ثبت کن', 'انصراف ثبت شده'
  ][track.stage]
  return { track, current: missing ? null : job, follow, due, week, pending, missing, expired,
    updated, closed: ended, action: missing && track.stage < 2 ? 'قبل از ارسال، اعتبار آگهی را بررسی کن' : action }
}

function boardColumns(rows, { filter, search, sort, stage }, norm) {
  const query = norm(search)
  const filtered = rows.filter(r =>
    (stage === '' || String(r.track.stage) === stage) &&
    (filter === 'all' || r[filter] === true) &&
    (!query || norm([r.track.company, r.track.title, r.track.city,
      r.track.facts?.title, r.track.facts?.city].filter(Boolean).join(' ')).includes(query)))
  const compare = (a, b) => {
    if (sort === 'recent') return b.updated.localeCompare(a.updated)
    if (sort === 'company') return String(a.track.company || '').localeCompare(b.track.company || '', 'fa')
    return (a.follow || 'z').localeCompare(b.follow || 'z') || Number(a.closed) - Number(b.closed) ||
      Number(b.pending) - Number(a.pending) || a.updated.localeCompare(b.updated)
  }
  const groups = new Map()
  for (const info of filtered.sort(compare)) {
    const key = info.track.stage
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(info)
  }
  return groups
}

// No storage or network layer here. The workspace validates a fresh record on every write.
function createBoard({ tracks, jobs, id, name, appendBoardName, norm, stages, day, dt, num,
  el, p, h, row, btn, input, select, say, trackChange, render }) {
  const panel = el('section')
  panel.setAttribute('data-board', '')
  panel.setAttribute('aria-label', 'برد درخواست‌ها')
  const style = el('style')
  style.textContent = (
    '@{margin:18px 0;display:grid;gap:12px;min-width:0}' +
    '@ .bd-tools,@ .bd-lanes{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));align-items:start}' +
    '@ .bd-tools{grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));align-items:end}' +
    '@ .bd-lane{display:grid;gap:10px;padding:10px;min-width:0;background:var(--wash,#eef8f3);border:1px solid var(--line,#cbdfda);border-radius:16px}' +
    '@ .bd-lane>h3{padding:1px 5px;color:var(--green,#075f50)}' +
    '@ [data-board-card]{margin:0;padding:14px;gap:9px;min-width:0;background:var(--paper,white);border-radius:14px}' +
    '@ [data-board-card]>h3{font-size:1.04rem;line-height:1.6}' +
    '@ .bd-action{padding:8px 10px;background:var(--wash,#eef8f3);color:var(--ink,#143937);border-radius:10px}' +
    '@ .bd-actions{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end;padding-block:6px;border-top:1px solid var(--line,#cbdfda)}' +
    '@ .bd-actions button{min-height:46px}' +
    '@ .bd-quick button[aria-pressed=true]{background:var(--lime,#cbf78d);color:var(--deep,#123937)}' +
    '@ .bd-quick{display:flex;flex-wrap:wrap;gap:7px}' +
    '@ .bd-quick button{padding-inline:10px}' +
    '@ .bd-change{border-inline-start:4px solid var(--green,#075f50);padding-inline-start:10px}' +
    '@ .bd-actions label{overflow-wrap:anywhere}' +
    '@ .bd-tools>*,@ .bd-actions>*{min-width:0;max-width:100%}' +
    '@ [data-board-card]>*{min-width:0;max-width:100%}'
  ).replace(/@/g, '#karchin .kc-workspace [data-board]')
  const records = tracks.slice()
  const lookup = new Map(jobs.map(j => [id(j), j]))
  const quick = el('div', null, 'bd-quick')
  const tools = el('div', null, 'bd-tools')
  const lanes = el('div', null, 'bd-lanes')
  const undoBox = el('div')
  const count = p('')
  count.setAttribute('role', 'status')
  const search = input('عنوان، شرکت یا شهر', '', 'search')
  const filter = select('نمایش', [
    ['all','همهٔ درخواست‌ها'], ['due','موعد رسیده'], ['week','۷ روز آینده'],
    ['pending','۱۴ روز در یک مرحله بدون موعد'], ['missing','خارج از فهرست فعال'], ['closed','بسته یا انصراف']
  ], 'all')
  const stage = select('محدود به مرحله', [['','همهٔ مراحل'], ...stages.map((s,i)=>[String(i),s])], '')
  const sort = select('ترتیب در هر مرحله', [['due','نزدیک‌ترین موعد'],['recent','تازه‌ترین مرحله'],['company','نام شرکت']], 'due')
  for (const [field, key] of [[search,'search'],[filter,'filter'],[stage,'group'],[sort,'sort']]) {
    field.e.setAttribute('data-board-' + key,'')
  }
  function reset() {
    search.e.value = stage.e.value = ''
    sort.e.value = 'due'
    filter.e.value = 'all'
    draw()
    search.e.focus()
  }
  const clear = btn('نمایش همه', reset)
  clear.setAttribute('data-board-reset','')
  tools.append(search.wrap, filter.wrap, stage.wrap, sort.wrap)
  panel.append(style, h('برد درخواست‌ها'), quick, tools, row(clear, count), undoBox, lanes)
  search.e.oninput = () => draw()
  for (const field of [filter, stage, sort]) field.e.onchange = () => draw()
  function change(before, after, message, reversing = false) {
    const index = records.indexOf(before)
    if (index < 0 || !trackChange(before, before, after)) return false
    records[index] = after
    undoBox.replaceChildren()
    const result = p(message + ' · ')
    if (appendBoardName) appendBoardName(result, after)
    else result.append(name(after))
    result.tabIndex = -1
    undoBox.className = 'bd-change'
    undoBox.append(result)
    if (!reversing) {
      const undo = btn('برگرداندن آخرین تغییر', () => change(after, before, 'تغییر برگردانده شد', true))
      undo.setAttribute('data-board-undo', '')
      undoBox.append(undo)
    }
    const visible = draw(after)
    if (!visible) result.append(' · در این فیلتر دیده نمی‌شود')
    result.focus()
    say(result.textContent)
    return true
  }
  function card(info) {
    const {track:t, current, action, expired, pending, due, follow} = info
    const accept = facts => !!facts && change(t, { ...t, facts }, 'مشخصات آگهی به‌روز شد')
    const b = render(t, current, accept)
    b.setAttribute('data-board-card', String(t.stage))
    const actions = el('div', null, 'bd-actions')
    const stageLabel = 'انتقال به مرحله'
    const destination = select(stageLabel, stages.map((s,i)=>[String(i),s]), String(t.stage))
    destination.e.setAttribute('data-board-stage','')
    destination.e.setAttribute('aria-label',stageLabel + ' برای ' + name(t))
    const move = btn('ثبت مرحله', () => {
      const target = Number(destination.e.value)
      if (target === t.stage) return
      const next = boardMove(t, target, day())
      if (!next) return say('تاریخ‌ها ترتیب درستی ندارند. از ویرایش، تاریخ واقعی این مرحله را وارد کن.')
      change(t, next, 'ثبت شد · ' + stages[target] + (follow && !next.follow ? ' · موعد کارچین متوقف شد' : ''))
    }, 'wk-primary')
    move.setAttribute('data-board-move','')
    move.setAttribute('aria-label', 'ثبت مرحله برای ' + name(t))
    move.disabled = true
    const warning = p('')
    warning.hidden = true
    destination.e.onchange = () => {
      const target = Number(destination.e.value)
      move.disabled = target === t.stage
      warning.hidden = move.disabled
      warning.textContent = 'ثبت دستی ' + stages[target] + ' با تاریخ ' + dt(t.dates[target] || day()) +
        (target === 2 ? '، فقط اگر واقعاً ارسال کرده‌ای' : '') +
        (follow && target >= 3 ? ' · موعدهای کارچین متوقف می‌شوند. تقویم شخصی را جداگانه تغییر بده.' : '')
    }
    actions.append(destination.wrap, move)
    const hint = p(action)
    hint.className = 'bd-action'
    if (expired) hint.textContent = 'مهلت ثبت‌شده گذشته · ' + action
    else if (pending) hint.textContent = '۱۴ روز یا بیشتر بدون موعد در این مرحله · ' + action
    else if (due) hint.textContent = (follow === day() ? 'امروز' : 'موعد گذشته') + ' · ' + action
    const controls = [hint, actions, warning]
    if (due) {
      const delay = btn('تعویق تا فردا', () => {
        const next = boardDelay(t, day())
        if (next) change(t, next, 'موعد جدید · ' + dt(next.follow) + ' · تقویم شخصی را جداگانه به‌روزرسانی کن')
      })
      delay.setAttribute('data-board-delay', '')
      delay.setAttribute('aria-label', 'تعویق تا فردا برای ' + name(t))
      controls.push(delay)
    }
    // Place actions after the heading and milestone date, before notes and utilities.
    const anchor = b.children[2] || null
    for (const node of controls) b.insertBefore(node, anchor)
    return b
  }
  function draw(changed) {
    const today = day(), now = Date.now()
    const rows = records.map(t => boardInfo(t, lookup.get(id(t)), today, now))
    const groups = boardColumns(rows, {
      search: search.get(), stage: stage.e.value, filter: filter.e.value, sort: sort.e.value
    }, norm)
    const shortcuts = [['due','سررسید'],['week','۷ روز آینده'],['missing','غیرفعال یا ناموجود']]
    quick.replaceChildren()
    for (const [k,label] of shortcuts) {
      const button = btn(label + ' ' + num(rows.filter(r=>r[k]).length), () => {
        filter.e.value = filter.e.value === k ? 'all' : k
        search.e.value = stage.e.value = ''
        draw()
        quick.querySelector('[data-board-quick="' + k + '"]')?.focus()
      })
      button.setAttribute('aria-pressed', String(filter.e.value === k))
      button.setAttribute('data-board-quick', k)
      quick.append(button)
    }
    lanes.replaceChildren()
    let shown = 0, visible = false
    for (const [key, items] of groups) {
      const lane = el('section', null, 'bd-lane')
      lane.setAttribute('aria-label', stages[key])
      lane.append(h(stages[key] + ' · ' + num(items.length)))
      for (const item of items) {
        lane.append(card(item))
        if (item.track === changed) visible = true
        shown++
      }
      lanes.append(lane)
    }
    count.textContent = num(shown) + ' از ' + num(records.length) + ' درخواست'
    if (!shown) lanes.append(p('درخواستی با این مشخصات پیدا نشد. برای برداشتن فیلترها «نمایش همه» را بزن.'))
    return visible
  }
  draw()
  return panel
}

export { createBoard, boardInfo, boardColumns, boardMove, boardDelay }
