// Some employer ATS pages publish no closing date. A listing must still be
// present on the employer's current index and point to a role-specific form.
function indexedEmployer(row) {
  return row.method === 'strict' && [102, 125, 126, 127, 128, 129].includes(row.id)
}

function strictRoleText(html) {
  return String(html || '').replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|zwnj);/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/[\s\u200c\u200e\u200f]+/g, ' ').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .trim().toLowerCase()
}

function strictRoleURL(row, raw) {
  try {
    if (!raw || /[?#\\]|%(?:2f|5c|00)|\.\./i.test(raw)) return
    const u = new URL(raw, row.url)
    if (u.protocol !== 'https:' || u.username || u.password ||
        u.origin !== new URL(row.url).origin) return
    const route = /^\/jobs\/[a-z0-9]{6}\/?$/
    if (route.test(decodeURIComponent(u.pathname))) return u
  } catch {}
}

function strictClosed(text) {
  return /منقضی|غیر\s*فعال|تکمیل ظرفیت|بسته شده|مهلت(?:\s+\S+){0,4}\s+تمام(?!\s*وقت)|no longer accepting|closed|expired|disabled/i.test(text)
}

function strictBodyClosed(text) {
  return /منقضی|غیر\s*فعال|تکمیل ظرفیت|بسته شده|مهلت(?:\s+\S+){0,4}\s+تمام(?!\s*وقت)|no longer accepting|(?<![a-z-])(?:closed|expired)(?![a-z-])|(?:\b(?:position|job|role|application|applications|form)\s+(?:is\s+|has\s+been\s+)?disabled\b)/i.test(text)
}

function currentEmployerIndex(row, doc, allowed) {
  const hints = new Map()
  if (!indexedEmployer(row)) return hints
  const html = doc.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, '')
  const marker = html.includes('js-filter-item') ? /\bjs-filter-item\b/i : /\bjs-job-card\b/i
  const starts = []
  for (const tag of html.matchAll(/<(?:article|a|div|li)\b[^>]{0,1500}>/gi)) {
    if (marker.test(tag[0])) starts.push(tag.index)
    if (starts.length === 101) break
  }
  for (const [i, start] of starts.slice(0, 100).entries()) {
    const card = html.slice(start, Math.min(start + 9000, starts[i+1] ?? html.length))
    const heading = card.match(/<h3\b[^>]*>([\s\S]{1,420}?)<\/h3>/i)?.[1]
    const title = strictRoleText(heading)
    if (!title || strictClosed(title) || strictClosed(card.slice(0, card.indexOf('>')))) continue
    for (const a of card.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
      const u = strictRoleURL(row, a[1])
      if (u && allowed(u.pathname) && !strictClosed(a[0])) {
        hints.set(u.href, title)
        break
      }
    }
  }
  return hints
}

function strictApplicationLink(row, html, target) {
  for (const tag of html.matchAll(/<a\b[^>]{1,1400}>/gi)) {
    if (strictClosed(tag[0]) || /\bhidden\b/i.test(tag[0])) continue
    const raw = tag[0].match(/\shref\s*=\s*["']([^"']+)["']/i)?.[1]
    if (!raw || /[?#\\]|\.\./.test(raw)) continue
    try {
      const u = new URL(raw, row.url)
      if (u.href === target.href.replace(/\/$/, '') + '/apply') return u
    } catch {}
  }
}

function strictLiveForm(doc, title, apply) {
  const html = doc.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, '')
  const body = strictRoleText(html)
  if (strictBodyClosed(body) || /<base\b|\sformaction\s*=/i.test(html)) return false
  const repeatsTitle = body.includes(title)
  // A role-specific form can omit the role in its visible heading. Only a
  // single same-route POST with the full ATS field set may then corroborate
  // the exact ID and title already checked on the index and the detail page.
  if (!repeatsTitle) {
    if ((html.match(/<form\b/gi) || []).length !== 1) return false
    const headings = html.matchAll(/<(h[12])\b[^>]*>([\s\S]*?)<\/\1>/gi)
    for (const h of headings) {
      const text = strictRoleText(h[2])
      if (text && !/^(?:فرم )?(?:درخواست استخدام|درخواست همکاری|ارسال رزومه|اطلاعات شخصی)$/.test(text)) return false
    }
    if (/\b(?:data-job-title|data-role-title)\s*=|(?:عنوان شغل|موقعیت شغلی)\s*[:：]/i.test(html)) return false
  }
  for (const form of html.matchAll(/<form\b([^>]{0,1500})>([\s\S]{1,140000}?)<\/form>/gi)) {
    if (strictClosed(form[1]) || /\bhidden\b/i.test(form[1]) ||
        !/\smethod\s*=\s*["']post["']/i.test(form[1])) continue
    const action = form[1].match(/\saction\s*=\s*["']([^"']*)["']/i)?.[1]
    if (/\saction\s*=/i.test(form[1]) && action === undefined) continue
    if (action) {
      try { if (new URL(action, apply.href).href !== apply.href) continue } catch { continue }
    }
    const fields = [...form[2].matchAll(/<(?:input|button)\b[^>]{0,1800}>/gi)]
      .map(x => x[0]).filter(tag => !strictClosed(tag))
    const contact = fields.some(tag => /\s(?:type|name)=["'](?:email|tel|phone|mobile)["']/i.test(tag)) ||
      /\bjs-personal-information\b/.test(form[2]) && fields.filter(t => /\stype=["']text["']/i.test(t)).length >= 2
    const upload = fields.some(tag => /\stype=["']file["']/i.test(tag))
    const submit = fields.some(tag => /\stype=["']submit["']/i.test(tag) ||
      /\bjs-apply-form\b/.test(form[1]) && /^<button\b/i.test(tag) && /\bjs-apply-job-button\b/.test(tag))
    if (!repeatsTitle && (!/\bjs-apply-form\b/.test(form[1]) ||
        !/\bjs-personal-information\b/.test(form[2]) ||
        !fields.some(tag => /^<button\b/i.test(tag) && /\bjs-apply-job-button\b/.test(tag)))) continue
    if (contact && upload && submit) return true
  }
  return false
}

async function currentEmployerDetail(row, doc, href, ts, { allowed, read, extracted, pause }) {
  if (!indexedEmployer(row)) return
  const target = strictRoleURL(row, href)
  if (!target || target.href !== href || !allowed(target.pathname)) return
  const jobs = extracted(doc)
  if (jobs.length !== 1) return
  const job = jobs[0]
  if (!job.hiringOrganization?.name || job.validThrough || !job.title ||
      strictRoleURL(row, job.url)?.href !== href || job.directApply !== true) return
  const stamp = Date.parse(job.datePosted)
  const days = (Date.parse(ts) - stamp) / 86400000
  if (!(days > 90 && days <= 180)) return
  const html = doc.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, '')
  const title = strictRoleText(job.title)
  // This ATS can reserve a literal empty heading for the employer. Ignore
  // only that known placeholder when the role uses its paired h2 template.
  const placeholder = /<h1\b[^>]*\sclass=["']f-s-30 medium-font["'][^>]*>\s*<\/h1>/i
  const roleHeading = /<h2\b[^>]*\sclass=["']f-s-22 medium-font display-inline-block["'][^>]*>/i
  const skipPlaceholder = placeholder.test(html) && !/<h1\b/i.test(html.replace(placeholder, '')) &&
    roleHeading.test(html.match(/<h2\b[^>]*>/i)?.[0] || '')
  const primary = /<h1\b/i.test(html) && !skipPlaceholder ? /<h1\b[^>]*>([\s\S]{1,460}?)<\/h1>/i :
    /<h2\b[^>]*>([\s\S]{1,460}?)<\/h2>/i
  const heading = strictRoleText(html.match(primary)?.[1])
  if (!title || title !== heading || /talent pool|بانک رزومه|درخواست عمومی/i.test(title) ||
      strictBodyClosed(strictRoleText(html))) return
  const apply = strictApplicationLink(row, html, target)
  if (!apply || !allowed(apply.pathname) || !allowed(new URL(row.url).pathname)) return
  const wait = pause || (() => new Promise(resolve => setTimeout(resolve, 2600)))
  await wait()
  const index = await read(row.url, 1000000)
  if (index.status !== 200 || currentEmployerIndex(row, index.text, allowed).get(href) !== title) return
  await wait()
  const response = await read(apply.href, 1000000)
  if (response.status !== 200 || !strictLiveForm(response.text, title, apply)) return
  return { href, title: job.title, posted: new Date(stamp).toISOString() }
}

export { indexedEmployer, currentEmployerIndex, currentEmployerDetail }
