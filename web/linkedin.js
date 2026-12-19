// Only the local export and text tools run in the standard build.
function kcProfileId(value) {
  const raw = String(value ?? '').trim()
  if (!raw || raw.length > 1500) return ''
  const m = /^(?:https?:\/\/)?(?:(?:www|[a-z]{2})\.)?linkedin\.com\/in\/([^/?#\\\s]+)\/?(?:[?#][^\s]*)?$/i.exec(raw)
  if (m) {
    try {
      const id = decodeURIComponent(m[1])
      return /^[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]{0,119}$/u.test(id) ? id : ''
    } catch { return '' }
  }
  const short = /^\/?in\/([^/?#\\\s]+)\/?$/i.exec(raw)
  if (short) {
    try {
      const id = decodeURIComponent(short[1])
      return /^[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]{0,119}$/u.test(id) ? id : ''
    } catch { return '' }
  }
  const slug = /^@?([a-z0-9][a-z0-9_-]{2,99})$/i.exec(raw)
  return slug ? slug[1] : ''
}

function kcTidyCareer(value) {
  const cleaned = []
  const noise = /^(?:show (?:all(?:\s+\d+)?(?:\s+(?:skills?|experiences?|licenses?|certifications?|projects?|courses?|languages?|publications?|honors?|education|recommendations?))?|more|less|credentials?)|see (?:more|all|credentials?)|follow(?:ing)?|connect|pending|message|contact info|like|comment|repost|send|more|endorse|recommend|open to work|providing services|save to pdf|page\s+\d+\s+of\s+\d+|·?\s*(?:1st|2nd|3rd\+?)|ارتباط(?: دوطرفه)?|مشاهده همه(?: موارد)?|نمایش بیشتر|مشاهده بیشتر|پیام|دنبال کردن|در حال دنبال کردن|دنبال می[\u200c\s]*کنم|ت[اأ]یید مهارت|ذخیره به[\u200c\s]*عنوان pdf|صفحه\s*[\d۰-۹]+\s*از\s*[\d۰-۹]+|ارسال|اطلاعات تماس|[\d۰-۹,+٬]+\s*(?:نفر\s+)?(?:followers|connections|endorsements?|mutual connections?|دنبال[\u200c\s]*کننده|ارتباط|کانکشن))$/i
  for (const raw of String(value ?? '').slice(0,200000).split(/[\r\n]+/)) {
    const s = raw
      .replace(/(?:https?:\/\/|www\.|(?:[a-z]{2}\.)?linkedin\.com\/)\S+|[^\s@]+@[^\s@]+/gi,' ')
      .replace(/(?:\+?[0-9۰-۹٠-٩][ .()-]*){10,}/g,' ')
      .replace(/[\u202a-\u202e\u2066-\u2069]/g,'')
      .replace(/\s+/g,' ').trim()
    if (s && !noise.test(s) && s !== cleaned[cleaned.length - 1]) cleaned.push(s)
  }
  return cleaned.join('\n')
}

async function kcPairHistory(files, read, address, signal) {
  if (files.length !== 2 || files.some(f => !/\.csv$/i.test(f.name) || !f.size || f.size > 1500000))
    throw Error('دو فایل Positions.csv و Skills.csv را انتخاب کن.')
  const parts = await Promise.all(files.map(file => read(file,{signal})))
  const jobs = parts.find(p => p.format === 'csv' && p.linkedin?.positions?.length)
  const skills = parts.find(p => p.format === 'csv' && p.linkedin?.skills?.length)
  if (!jobs || !skills || jobs === skills) throw Error('یک فایل سوابق و یک فایل مهارت لازم است.')
  const ownerLinks = parts.flatMap(p => p.ownerLinks || [])
  const ids = [...ownerLinks, ...(address ? [address] : [])].map(v => kcProfileId(v).toLowerCase())
  if (ids.includes('') || new Set(ids).size > 1) throw Error('نشانی پروفایل با فایل‌ها هم‌خوان نیست.')
  const text = jobs.text + '\n' + skills.text
  if (text.length > 200000) throw Error('متن فایل‌ها بیش‌ازحد طولانی است.')
  return {text,ownerLinks,warning:[...(jobs.warnings || []),
    ...(skills.warnings || []).filter(w => !w.startsWith('فقط مهارت‌ها'))].join(' ')}
}

function createLinkedIn({container, getAddress, setText, getText, readResume}) {
  const doc = container.ownerDocument
  const item = (tag, id, content, parent = container) => {
    const el = doc.createElement(tag)
    if (id) el.id = 'kc-' + id
    if (content) el.textContent = content
    if (tag === 'button') { el.type = 'button'; el.className = 'minor' }
    if (tag === 'p') el.className = 'sub'
    parent.append(el)
    return el
  }
  const allowed = doc.documentElement.dataset.kcLinkedin === 'enabled' && doc.documentElement.dataset.kcSites !== 'true'
  const remote = item('div','linkremote')
  remote.hidden = true
  const label = item('label',null,'',remote)
  const consent = item('input','linkpermission','',label)
  consent.type = 'checkbox'
  consent.autocomplete = 'off'
  const disclosure = item('span',null,'',label)
  const send = item('button','linkfetch','دریافت خلاصهٔ کاری',remote)
  const tools = item('details','linktools')
  tools.className = 'refine'
  item('summary',null,'ترکیب دو فایل CSV یا مرتب‌کردن متن کپی‌شده',tools)
  const fileLabel = item('label',null,'انتخاب هم‌زمان Positions.csv و Skills.csv',tools)
  fileLabel.className = 'field'
  const files = item('input','linkpair','',fileLabel)
  files.type = 'file'
  files.accept = '.csv'
  files.multiple = true
  item('p',null,'پیوندها و سطرهای تکراری را از متن پاک می‌کند.',tools)
  const tidy = item('button','linktidy','مرتب‌کردن متن',tools)
  const status = item('p','linkprogress')
  status.setAttribute('role','status')
  const preview = item('div','linkdraftwrap')
  const edit = item('label',null,'متن را بررسی و اطلاعات تماس را حذف کن.',preview)
  const draft = item('textarea','linkdraft','',edit)
  draft.dir = 'auto'
  draft.rows = 6
  draft.maxLength = 200000
  draft.autocomplete = 'off'
  draft.spellcheck = false
  const accept = item('button','linkaccept','تأیید و استفاده از این متن',preview)
  const cancel = item('button','linkcancel','انصراف')
  let address = '', provider = '', task, configTask, source
  function clear() {
    task?.abort()
    task = source = null
    files.value = draft.value = status.textContent = ''
    consent.checked = false
    preview.hidden = cancel.hidden = true
    send.disabled = true
  }
  function close() {
    clear()
    configTask?.abort()
    configTask = null
    tools.open = false
    address = provider = ''
    remote.hidden = true
    disclosure.textContent = ''
  }
  const request = (signal, payload) => fetch('/api/linkedin', {
    method:payload ? 'POST' : 'GET', cache:'no-store', credentials:'omit',
    redirect:'error', referrerPolicy:'no-referrer', mode:'same-origin', signal,
    ...(payload ? {headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)} : {})
  })
  async function refresh() {
    const next = String(getAddress() ?? '').trim()
    if (address !== next) { close(); address = next }
    if (!allowed || !kcProfileId(address) || provider || configTask) return
    const ctrl = configTask = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 5000)
    try {
      const res = await request(ctrl.signal)
      if (!res.ok) return
      const data = await res.json()
      if (ctrl.signal.aborted || ctrl !== configTask || next !== String(getAddress() ?? '').trim() || !data.provider) return
      provider = data.provider
      disclosure.textContent = ' این پروفایل متعلق به من است. اجازه می‌دهم شناسهٔ آن فقط برای همین درخواست به «' + provider + '» ارسال شود تا سمت‌ها، تاریخ‌ها و مهارت‌ها را بازبینی کنم.'
      remote.hidden = false
    } catch { /* Local tools remain available. */ }
    finally { clearTimeout(timer); if (configTask === ctrl) configTask = null }
  }
  function show(text, meta, message) {
    source = meta
    draft.value = text
    preview.hidden = cancel.hidden = false
    status.textContent = message
    draft.focus()
  }
  function begin(message) {
    clear()
    status.textContent = message
    cancel.hidden = false
    return task = new AbortController()
  }
  function fail(message) { clear(); status.textContent = message }
  tidy.onclick = () => {
    clear()
    const raw = String(getText() ?? '')
    const text = kcTidyCareer(raw)
    if (!text) return fail('ابتدا سوابق خودت را در کادر وارد کن.')
    const refs = raw.match(/(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/[^\s،؛()<>"']+/ig) || []
    show(text,{preserveOwner:true, ownerLinks:refs.slice(0,4)},'متن تمیز شد؛ پیش از تأیید بازبینی کن.')
  }
  files.onchange = async () => {
    const selected = Array.from(files.files || [])
    if (!selected.length) return
    const ctrl = begin('در حال خواندن فایل‌های CSV…')
    try {
      const result = await kcPairHistory(selected,readResume,getAddress(),ctrl.signal)
      if (ctrl !== task) return
      show(result.text,{ownerLinks:result.ownerLinks}, result.warning || 'فایل‌ها خوانده شدند؛ پیش از تأیید بازبینی کن.')
    } catch(e) {
      if (ctrl === task) fail(e.message || 'فایل‌ها خوانده نشدند؛ از خروجی لینکدین استفاده کن.')
    }
  }
  consent.onchange = () => { send.disabled = !consent.checked }
  send.onclick = async () => {
    const id = kcProfileId(address)
    if (!allowed || !id || !provider || !consent.checked || address !== String(getAddress() ?? '').trim()) return
    const ctrl = begin('در حال دریافت خلاصهٔ کاری…')
    const timer = setTimeout(() => ctrl.abort(), 12000)
    try {
      const res = await request(ctrl.signal,{id,provider,consent:'self-summary-v1'})
      if (ctrl !== task) return
      if (res.status === 429) return fail('سهمیه فعلاً تمام است؛ فایل خودت را بده.')
      if (!res.ok) throw Error()
      const data = await res.json()
      if (ctrl !== task || ctrl.signal.aborted || address !== String(getAddress() ?? '').trim()) return
      const lines = (Array.isArray(data.positions) ? data.positions : []).map(p => [p.title, [p.start, p.end === 'present' ? 'اکنون' : p.end].filter(Boolean).join(' - ')].filter(Boolean).join(' | '))
      const skills = Array.isArray(data.skills) ? data.skills : []
      if (skills.length) lines.push('مهارت‌ها\n' + skills.join('، '))
      if (!lines.length) throw Error()
      show(lines.join('\n'),{ownerLinks:[address]},'خلاصه آماده شد؛ با سوابق خودت مقایسه کن.')
    } catch {
      if (ctrl === task) fail('خلاصه دریافت نشد؛ عنوان یا فایل وارد کن.')
    } finally { clearTimeout(timer) }
  }
  accept.onclick = () => {
    const text = draft.value.trim()
    if (address && address !== String(getAddress() ?? '').trim()) { close(); return }
    if (!text) { status.textContent = 'متن خالی است؛ عنوان شغلی اضافه کن.'; return }
    if (source && setText(text,source)) {
      clear()
      tools.open = false
      status.textContent = 'خلاصه به کادر متن منتقل شد.'
    }
  }
  cancel.onclick = clear
  close()
  return { refresh, close, reset:close }
}

export { createLinkedIn, kcPairHistory, kcTidyCareer, kcProfileId }
