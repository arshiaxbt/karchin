// Narrow exception for a single approved bulletin board. Both index and
// detail reads recheck the complete path and query against robots policy.
function employerNewsLink(row, href) {
  if (row.id !== 11 || typeof href !== 'string' || /[\\\s#]|\.\.|%/i.test(href)) return ''
  try {
    const base = new URL(row.url)
    if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' ||
        base.search || base.hash || base.port) return ''
    const u = new URL(href, base)
    if (u.origin !== base.origin || u.username || u.password ||
        u.pathname !== '/news.php' || !/^\?p=[1-9]\d{0,8}$/.test(u.search)) return ''
    return u.href
  } catch {
    return ''
  }
}

// Use a close Gregorian estimate, then verify the exact Tehran calendar day.
// The date parser does not accept rollover, missing years, or invented dates.
function employerCalendarDay(date) {
  const match = /^(\d{1,2})\s+(\S+)\s+(14\d{2})$/.exec(date)
  if (!match) return null
  const day = Number(match[1]), year = Number(match[3])
  const month = 'فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند'.split(' ').indexOf(match[2]) + 1
  if (day < 1 || day > 31 || month < 1) return null
  const offset = (month - 1) * 30 + Math.min(month - 1, 6) + day - 1
  const cal = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
    timeZone:'Asia/Tehran', year:'numeric', month:'numeric', day:'numeric'
  })
  for (const anchor of [20, 21, 22]) {
    const utc = Date.UTC(year + 621, 2, anchor + offset)
    const parts = Object.fromEntries(cal.formatToParts(utc).map(p => [p.type, Number(p.value)]))
    if (parts.year === year && parts.month === month && parts.day === day) return utc - 210 * 60000
  }
  return null
}

function employerNewsJob(row, doc, href, ts, dep) {
  if (!href || employerNewsLink(row, href) !== href) return
  const body = doc.replace(/<(script|nav|style|footer|template|aside)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
  const flat = body.replace(/<[^>]{0,800}>/g,' ').replace(/&nbsp;|&zwnj;|\s+/g,' ')
    .replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15))
    .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\s+/g,' ')
  if (/آزمون استخدامی|ثبت نام آزمون|اطلاعیه|آگهی منقضی|ظرفیت تکمیل|پایان یافته|مهلت به پایان/.test(flat)) return
  const postedMatch = [...flat.matchAll(/تاریخ انتشار\s*:\s*(\d{1,2}\s+\S{2,12}\s+14\d{2})/g)]
  const expiryMatch = [...flat.matchAll(/تاریخ انقضا[ء]?\s*:\s*(\d{1,2}\s+\S{2,12}\s+14\d{2})/g)]
  if (postedMatch.length !== 1 || expiryMatch.length !== 1 || expiryMatch[0].index <= postedMatch[0].index) return
  const posted = employerCalendarDay(postedMatch[0][1]), end = employerCalendarDay(expiryMatch[0][1])
  const day = 86400000, now = Date.parse(ts)
  if (posted === null || end === null || !Number.isFinite(now) || posted > now || end < posted ||
      end + day <= now || end - posted > day*90) throw Error('invalid_or_expired')
  const article = flat.slice(postedMatch[0].index, expiryMatch[0].index)
  if (!/ارسال درخواست استخدام/.test(article) ||
      !/(?:ارسال|دریافت) (?:فرم )?رزومه|مراجعه (?:حضوری|نمایند)/.test(article)) return
  const city = dep.roleText(article.match(/موقعیت\s*[,،]\s*([آ-ی‌ ]{2,45}?)\s*حقوق/)?.[1],45)
  const lead = body.split(/تاریخ\s*انتشار/)[0]
  const titles = [...lead.matchAll(/<h[12]\b(?![^>]*sitetitle)[^>]*>([\s\S]{1,440}?)<\/h[12]>/gi)]
    .map(x=>dep.roleText(x[1],180)).filter(x=>/^استخدام /.test(x))
  if (titles.length !== 1 || !city) return
  // Corroborate the exact name from the single heading against the
  // introduction, before contact details and related advertisements.
  const title = titles[0].replace(/[يى]/g,'ی').replace(/ك/g,'ک')
  const core = title.endsWith(' در '+city) ? title.slice(0,-city.length-4) : title
  const parts = core.match(/^استخدام (.{3,70}?) (?:در|برای) ([آ-ی‌ ]{3,90})$/)
  if (!parts || /چند|ردیف|عنوان|سراسری|\d|[۰-۹]/.test(parts[1]) ||
      /معتبر|محرمانه|ناشناس|نامشخص/.test(parts[2]) ||
      !employerOpeningMatches(article,parts[2])) return
  const job = dep.directCard(row,parts[1],parts[2],city,href,new Date(posted).toISOString())
  if (!job) return
  job.id = row.source+':'+dep.hash(href)
  job.expires = new Date(end + day).toISOString()
  return job
}

function employerOpeningMatches(article, company) {
  const marker = 'ارسال درخواست استخدام'
  const start = article.indexOf(marker)
  if (start < 0) return false
  const normalize = value => value.replace(/[\u200c\u200e\u200f\u00a0\s]+/g,' ').trim()
  const opening = normalize(article.slice(start+marker.length,start+marker.length+480))
    .split(/اطلاعات تماس|موقعیت\s*[,،]|آگهی های مشابه|ارسال رزومه|شرایط احراز|تلفن تماس/)[0].trim()
  const name = normalize(company)
  if (opening.startsWith(name+' ')) return true
  // The site sometimes places controls between its apply button and
  // introductory sentence. Match only a complete employer name followed
  // by a recruitment phrase. A mention anywhere in the article is unsafe.
  const at = opening.indexOf(name)
  if (at < 0 || (at && !/[\s:،.؛]/.test(opening[at-1]))) return false
  const before = opening.slice(0,at)
  if (/تکمیل کادر|دعوت به همکاری|استخدام نیرو|جهت جذب|برای جذب|متقاضیان/.test(before)) return false
  return /^ (?:جهت|با هدف|به منظور|برای|در راستای) (?:تکمیل|جذب|استخدام) /.test(opening.slice(at+name.length))
}

export { employerNewsLink, employerNewsJob }
