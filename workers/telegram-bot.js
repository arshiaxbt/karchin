// Zero-dependency Telegram Sniper Bot module for Karchin v2 (Cloudflare Workers compatible).
// Privacy-strict: never stores resumes or PII; stores only bounded search alert criteria.

const TG_BOT_API_BASE = 'https://api.telegram.org/bot';
const TG_MAX_BODY_BYTES = 65536;
const TG_POPULAR_ROLES = [
  ['فرانت‌اند', 'بک‌اند'],
  ['تحلیلگر داده', 'مدیر محصول'],
  ['دواپس', 'حسابدار']
];

const TG_ROLE_SYNONYMS = {
  'فرانت اند': ['frontend', 'front-end', 'react', 'next.js', 'vue', 'angular', 'javascript', 'typescript', 'فرانت'],
  'بک اند': ['backend', 'back-end', 'node.js', 'python', 'django', 'fastapi', 'golang', 'laravel', 'php', 'java', '.net', 'بک'],
  'تحلیلگر داده': ['data analyst', 'data science', 'bi', 'power bi', 'sql', 'excel', 'tableau', 'تحلیل داده', 'دیتا'],
  'مدیر محصول': ['product manager', 'product owner', 'pm', 'po', 'محصول'],
  'دواپس': ['devops', 'sre', 'docker', 'kubernetes', 'linux', 'ci/cd', 'terraform', 'aws'],
  'حسابدار': ['accounting', 'accountant', 'حسابداری', 'مالی', 'سپیدار', 'مالیات', 'خزانه'],
  'طراح محصول': ['ui/ux', 'ui', 'ux', 'figma', 'طراح رابط', 'تجربه کاربری'],
  'موبایل': ['android', 'ios', 'flutter', 'react native', 'kotlin', 'swift'],
  'فروش': ['sales', 'business development', 'crm', 'بازاریابی', 'فروش'],
  'هوش مصنوعی': ['ai', 'ml', 'machine learning', 'deep learning', 'llm', 'nlp', 'python']
};

const TG_CITIES = [
  'تهران', 'مشهد', 'اصفهان', 'شیراز', 'تبریز', 'کرج', 'قم', 'اهواز',
  'کرمانشاه', 'ارومیه', 'رشت', 'زاهدان', 'همدان', 'کرمان', 'یزد',
  'اردبیل', 'بندرعباس', 'قزوین', 'زنجان', 'ساری', 'گرگان', 'کیش'
];

const TG_CITY_ALIASES = {
  tehran: 'تهران',
  mashhad: 'مشهد',
  isfahan: 'اصفهان',
  esfahan: 'اصفهان',
  shiraz: 'شیراز',
  tabriz: 'تبریز',
  karaj: 'کرج',
  qom: 'قم',
  ahvaz: 'اهواز',
  rasht: 'رشت',
  yazd: 'یزد',
  kerman: 'کرمان',
  kish: 'کیش'
};

const TG_KNOWN_SKILLS = [
  [/\b(?:react(?:\.js)?|ری[\s‌]?اکت)\b/i, 'React'],
  [/\b(?:next(?:\.js)?|نکست)\b/i, 'Next.js'],
  [/\b(?:vue(?:\.js)?|ویو)\b/i, 'Vue.js'],
  [/\bangular\b/i, 'Angular'],
  [/\b(?:typescript|ts)\b/i, 'TypeScript'],
  [/\b(?:javascript|js)\b/i, 'JavaScript'],
  [/\b(?:node(?:\.js)?|نود[\s‌]?جی[\s‌]?اس)\b/i, 'Node.js'],
  [/\b(?:python|پایتون)\b/i, 'Python'],
  [/\b(?:django|جنگو)\b/i, 'Django'],
  [/\bfastapi\b/i, 'FastAPI'],
  [/\b(?:golang|گولنگ)\b|\bgo\b(?=\s*[,/،|)]|$)/i, 'Go'],
  [/\b(?:php|پی[\s‌]?اچ[\s‌]?پی)\b/i, 'PHP'],
  [/\b(?:laravel|لاراول)\b/i, 'Laravel'],
  [/\b(?:c#|سی[\s‌]?شارپ|\.net|asp\.net)\b/i, '.NET'],
  [/\bjava\b/i, 'Java'],
  [/\bspring\s*boot\b/i, 'Spring Boot'],
  [/\b(?:flutter|فلاتر)\b/i, 'Flutter'],
  [/\bkotlin\b/i, 'Kotlin'],
  [/\bswift\b/i, 'Swift'],
  [/\breact\s*native\b/i, 'React Native'],
  [/\b(?:sql|postgresql|postgres|mysql|mssql|sql\s*server)\b/i, 'SQL'],
  [/\bpostgresql\b/i, 'PostgreSQL'],
  [/\bredis\b/i, 'Redis'],
  [/\bmongodb\b/i, 'MongoDB'],
  [/\b(?:docker|داکر)\b/i, 'Docker'],
  [/\b(?:kubernetes|k8s|کوبرنتیز)\b/i, 'Kubernetes'],
  [/\b(?:linux|لینوکس)\b/i, 'Linux'],
  [/\b(?:devops|دواپس|ci\/cd)\b/i, 'DevOps'],
  [/\bterraform\b/i, 'Terraform'],
  [/\b(?:git|gitlab|github)\b/i, 'Git'],
  [/\b(?:power\s*bi|پاور[\s‌]?بی[\s‌]?آی)\b/i, 'Power BI'],
  [/\b(?:excel|اکسل)\b/i, 'Excel'],
  [/\b(?:figma|فیگما)\b/i, 'Figma'],
  [/\b(?:photoshop|فتوشاپ)\b/i, 'Photoshop'],
  [/\b(?:seo|سئو)\b/i, 'SEO'],
  [/\b(?:tailwind)\b/i, 'Tailwind CSS'],
  [/\b(?:machine\s*learning|یادگیری[\s‌]?ماشین|llm|rag)\b/i, 'Machine Learning'],
  [/تحلیل[\s‌]?داده/i, 'تحلیل داده'],
  [/مدیریت[\s‌]?محصول/i, 'مدیریت محصول'],
  [/حسابداری/i, 'حسابداری'],
  [/سپیدار/i, 'سپیدار'],
  [/همکاران[\s‌]?سیستم/i, 'همکاران سیستم'],
  [/مالیات|ارزش[\s‌]?افزوده/i, 'مالیات'],
  [/دیجیتال[\s‌]?مارکتینگ/i, 'دیجیتال مارکتینگ']
];

const tgEnc = new TextEncoder();

function tgJson(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders
    }
  });
}

function tgNormalizeDigits(s) {
  return String(s || '')
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function tgNormalizeText(s) {
  return tgNormalizeDigits(s)
    .normalize('NFKC')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\uFEFF]/g, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function tgSafeStr(v, max = 160) {
  if (typeof v !== 'string') return '';
  return v
    .replace(/[\u0000-\u001F\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function tgStripPII(text) {
  return tgNormalizeDigits(String(text || ''))
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, ' ')
    .replace(/https?:\/\/\S+|www\.\S+|(?:t\.me|telegram\.me)\/\S+/gi, ' ')
    .replace(/(?:^|[\s:،(])@[A-Za-z0-9_]{3,64}\b/g, ' ')
    .replace(/(?:\+?98|0)?9\d{2}[\s.-]?\d{3}[\s.-]?\d{4}\b/g, ' ')
    .replace(/\b0\d{2,3}[\s.-]?\d{7,8}\b/g, ' ')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function tgContainsPII(text) {
  const s = tgNormalizeDigits(String(text || ''));
  return (
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(s) ||
    /https?:\/\/|www\.|t\.me\//i.test(s) ||
    /(?:\+?98|0)?9\d{2}[\s.-]?\d{3}[\s.-]?\d{4}/.test(s) ||
    /(?:رزومه|شماره\s*تماس|کد\s*ملی|شماره\s*ملی)/i.test(s)
  );
}

function tgEscapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function tgSafeHttpsUrl(raw) {
  if (typeof raw !== 'string') return '';
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:' || u.username || u.password) return '';
    return u.href;
  } catch {
    return '';
  }
}

async function tgTimingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const [ha, hb] = await Promise.all([
      crypto.subtle.digest('SHA-256', tgEnc.encode(a)),
      crypto.subtle.digest('SHA-256', tgEnc.encode(b))
    ]);
    if (typeof crypto.subtle.timingSafeEqual === 'function') {
      return crypto.subtle.timingSafeEqual(ha, hb) && a.length === b.length;
    }
    const va = new Uint8Array(ha);
    const vb = new Uint8Array(hb);
    let diff = a.length ^ b.length;
    for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
    return diff === 0;
  }
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function tgReadBoundedBody(request, maxBytes = TG_MAX_BODY_BYTES) {
  const cl = request.headers.get('content-length');
  if (cl !== null && (!/^\d+$/.test(cl.trim()) || Number(cl) > maxBytes)) {
    throw new Error('payload_too_large');
  }
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.byteLength) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        reader.cancel().catch(() => {});
        throw new Error('payload_too_large');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(out);
}

function tgNormalizeCity(raw) {
  const norm = tgNormalizeText(raw).replace(/^#/, '');
  if (!norm || /^(?:همه|all|any|ایران|iran|نامشخص|-)$/.test(norm)) return '';
  if (Object.hasOwn(TG_CITY_ALIASES, norm)) return TG_CITY_ALIASES[norm];
  for (const city of TG_CITIES) {
    if (norm === tgNormalizeText(city) || norm.includes(tgNormalizeText(city))) return city;
  }
  return tgSafeStr(raw, 40);
}

function tgExtractSkills(text) {
  const found = [];
  const seen = new Set();
  const s = tgNormalizeDigits(String(text || ''));
  for (const [rx, label] of TG_KNOWN_SKILLS) {
    if (rx.test(s) && !seen.has(label.toLowerCase())) {
      seen.add(label.toLowerCase());
      found.push(label);
      if (found.length >= 20) break;
    }
  }
  return found;
}

function tgParseSalaryText(raw) {
  const text = tgNormalizeDigits(String(raw || ''))
    .replace(/[٬,](?=\d{3}(?:\D|$))/g, '')
    .replace(/٫/g, '.')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .toLowerCase();

  if (/توافقی|نامشخص/.test(text) && !/\d+\s*(?:میلیون|تومان|تومن|ریال|م\b)/.test(text)) {
    return null;
  }

  const m = text.match(
    /(?:حقوق(?:\s*(?:پیشنهادی|ثابت|پایه|دریافتی))?|دستمزد|درآمد|salary)?\s*[:：]?\s*(?:(ماهانه|سالانه|روزانه|ساعتی|هفتگی)\s*[:：]?\s*)?(?:بین|از|حداقل)?\s*(\d{1,12}(?:\.\d{1,2})?)\s*(میلیون|م\b|هزار|m\b)?\s*(?:(?:تا|الی|و|[-–~])\s*(\d{1,12}(?:\.\d{1,2})?)\s*(میلیون|م\b|هزار|m\b)?)?\s*(تومان|تومن|ریال|irr\b|irt\b|دلار|usd\b)?(?:\s*(?:در\s*|\/)?(ماهانه|سالانه|روزانه|ساعتی|هفتگی|ماه|سال|روز|هفته|ساعت|month|year|week|day|hour))?/
  );
  if (!m || !m[2]) return null;

  const hasUnitHint = Boolean(m[3] || m[5] || m[6] || /حقوق|دستمزد|salary/.test(m[0]));
  if (!hasUnitHint) return null;

  const unitMul = u => (u === 'میلیون' || u === 'م' || u === 'm' ? 1e6 : u === 'هزار' ? 1e3 : 1);
  const mul1 = unitMul(m[3] || m[5]);
  const mul2 = unitMul(m[5] || m[3]);
  const rawMin = Number(m[2]) * mul1;
  const rawMax = m[4] ? Number(m[4]) * mul2 : rawMin;
  if (!Number.isFinite(rawMin) || !Number.isFinite(rawMax) || rawMin <= 0 || rawMax < rawMin) return null;

  const min = Math.round(rawMin);
  const max = Math.round(rawMax);
  let currency = 'IRT';
  if (m[6] === 'ریال' || m[6] === 'irr') currency = 'IRR';
  else if (m[6] === 'دلار' || m[6] === 'usd') currency = 'USD';
  else if (!m[6] && min >= 1e8 && !m[3] && !m[5]) currency = 'IRR';

  if (currency === 'IRT' && min < 100000) return null;
  if (currency === 'IRR' && min < 1000000) return null;
  if (min > 1e13 || max > 1e13) return null;

  const span = m[1] || m[7] || '';
  const period = !span
    ? 'month'
    : /سال|year/.test(span)
      ? 'year'
      : /هفت|week/.test(span)
        ? 'week'
        : /ساعت|hour/.test(span)
          ? 'hour'
          : /روز|day/.test(span)
            ? 'day'
            : 'month';

  return { min, max, currency, period };
}

function parseTelegramJobPost(text, channelMeta = {}) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const normalizedRaw = tgNormalizeDigits(text)
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\r\n?/g, '\n');

  const lines = normalizedRaw
    .split('\n')
    .map(l => tgStripPII(l))
    .map(l => l.replace(/^[🔴🟢🟡🔵📌📍💼💰⚡🚀✨•\-*]+\s*/, '').trim())
    .filter(Boolean);

  if (!lines.length) return null;
  const joined = lines.join('\n');
  const normJoined = tgNormalizeText(joined);

  const hasHiringIntent =
    /#?(?:استخدام|فرصت[\s_]?شغلی|دعوت[\s_]?به[\s_]?همکاری|جذب[\s_]?نیرو|نیازمند|آگهی[\s_]?استخدام)/.test(normJoined) ||
    /(?:عنوان\s*شغلی|موقعیت\s*شغلی|مهارت[\s‌]?های\s*مورد\s*نیاز|شرایط\s*احراز|ارسال\s*رزومه)\s*[:：]/.test(normJoined);

  if (!hasHiringIntent || /خبر\s*استخدامی|نتایج\s*آزمون|اطلاعیه\s*سازمان\s*سنجش/.test(normJoined)) {
    return null;
  }

  let title = '';
  let company = '';
  let city = '';

  for (const line of lines) {
    const tMatch = line.match(/^(?:عنوان(?:\s*شغلی)?|موقعیت(?:\s*شغلی)?|شغل|ردیف\s*شغلی)\s*[:：]\s*(.+)$/i);
    if (tMatch && !title) {
      title = tgSafeStr(tMatch[1].replace(/#\S+/g, '').trim(), 140);
      continue;
    }
    const cMatch = line.match(/^(?:شرکت|مجموعه|تیم|سازمان|کارفرما|برند)\s*[:：]\s*(.+)$/i);
    if (cMatch && !company) {
      company = tgSafeStr(cMatch[1].replace(/#\S+/g, '').trim(), 100);
      continue;
    }
    const locMatch = line.match(/^(?:شهر|موقعیت\s*مکانی|محل\s*کار|استان)\s*[:：]\s*(.+)$/i);
    if (locMatch && !city) {
      city = tgNormalizeCity(locMatch[1].replace(/\(.*?\)|#\S+/g, '').split(/[-–,/،|]/)[0]);
    }
  }

  if (!title) {
    const candidate = lines.find(l => {
      const cleaned = l.replace(/#\S+/g, '').trim();
      return cleaned.length >= 4 && !/^(?:حقوق|مهارت|شرایط|مزایا|ارسال|نوع\s*همکاری|شهر|شرکت)\s*[:：]/.test(cleaned);
    }) || '';
    let t = candidate.replace(/#\S+/g, '').trim();
    const inCompany = t.match(/^(?:استخدام|جذب|دعوت\s*به\s*همکاری)\s+(.{3,90}?)\s+(?:در|برای)\s+(?:شرکت|مجموعه|تیم)?\s*(.{2,60})$/);
    if (inCompany) {
      t = inCompany[1].trim();
      if (!company) company = tgSafeStr(inCompany[2], 100);
    } else {
      t = t.replace(/^(?:آگهی\s*)?(?:استخدام|نیازمند|جذب|فراخوان)\s+/i, '').trim();
    }
    title = tgSafeStr(t, 140);
  }

  if (!title || title.length < 3) return null;

  if (!city) {
    for (const c of TG_CITIES) {
      const rx = new RegExp(`(?:#|\\b|\\s)${c}(?:\\b|\\s|$|[،,])`);
      if (rx.test(joined)) {
        city = c;
        break;
      }
    }
  }

  let workMode = null;
  if (/#?هیبرید|\bhybrid\b|ترکیبی/.test(normJoined)) workMode = 'hybrid';
  else if ((/#?دورکاری|\bremote\b/.test(normJoined)) && !/غیر\s*دورکاری|بدون\s*دورکاری|عدم\s*دورکاری/.test(normJoined)) workMode = 'remote';
  else if (/#?حضوری|\bon-?site\b/.test(normJoined) && !/غیر\s*حضوری/.test(normJoined)) workMode = 'onsite';

  const remote = workMode === 'hybrid' ? null : workMode === 'remote' ? true : workMode === 'onsite' ? false : null;

  const employmentType = /پاره[\s‌]?وقت|part[\s-]?time/.test(normJoined)
    ? 'part-time'
    : /فریلنس|پروژه[\s‌]?ای|freelance/.test(normJoined)
      ? 'freelance'
      : /تمام[\s‌]?وقت|full[\s-]?time/.test(normJoined)
        ? 'full-time'
        : null;

  let compensation = null;
  for (const line of lines) {
    if (/حقوق|دستمزد|میلیون|تومان|ریال|salary|usd|دلار/i.test(line)) {
      compensation = tgParseSalaryText(line);
      if (compensation) break;
    }
  }

  const skills = tgExtractSkills(joined);
  const rawChannel = String(channelMeta?.channel || channelMeta?.username || '')
    .replace(/^@/, '')
    .replace(/^https?:\/\/t\.me\//i, '')
    .split('/')[0]
    .trim();
  const channel = /^[A-Za-z0-9_]{3,64}$/.test(rawChannel) ? rawChannel : '';
  const msgIdNum = Number(channelMeta?.msgId ?? channelMeta?.messageId);
  const msgId = Number.isInteger(msgIdNum) && msgIdNum > 0 ? msgIdNum : null;
  const url = channel && msgId ? `https://t.me/${channel}/${msgId}` : (channel ? `https://t.me/${channel}` : null);

  const rawDate = channelMeta?.postedAt ?? channelMeta?.date;
  let postedAt = null;
  if (typeof rawDate === 'number' && Number.isFinite(rawDate)) {
    postedAt = new Date(rawDate > 1e12 ? rawDate : rawDate * 1000).toISOString();
  } else if (typeof rawDate === 'string' && Number.isFinite(Date.parse(rawDate))) {
    postedAt = new Date(rawDate).toISOString();
  }

  const employerDisclosed = Boolean(company && !/محرمانه|نامشخص/.test(company));
  const cleanCompany = company || 'کارفرما (تلگرام)';
  const description = tgSafeStr(lines.join(' · ').replace(/#\S+/g, '').replace(/\s+/g, ' ').trim(), 600);

  return {
    title,
    company: cleanCompany,
    employerDisclosed,
    city: city || '',
    workMode,
    remote,
    employmentType,
    compensation,
    skills,
    url,
    source: channel ? `telegram:${channel}` : 'telegram',
    sourceName: channel ? `تلگرام @${channel}` : 'کانال تلگرام',
    postedAt,
    description
  };
}

function tgMonthlyToman(comp) {
  if (!comp || typeof comp !== 'object') return null;
  const cur = comp.currency;
  if (cur !== 'IRT' && cur !== 'IRR') return null;
  if (comp.period && comp.period !== 'month' && comp.period !== 'year') return null;
  const scale = (cur === 'IRR' ? 0.1 : 1) * (comp.period === 'year' ? 1 / 12 : 1);
  const min = Number.isFinite(comp.min) && comp.min > 0 ? comp.min * scale : null;
  const max = Number.isFinite(comp.max) && comp.max > 0 ? comp.max * scale : null;
  if (!min && !max) return null;
  return {
    min: min ?? max,
    max: max ?? min,
    mid: ((min ?? max) + (max ?? min)) / 2
  };
}

function tgExpandQueryTerms(query) {
  const norm = tgNormalizeText(query);
  if (!norm) return [];
  const terms = new Set(norm.split(/[\s،,/+|]+/).filter(t => t.length >= 2));
  for (const [key, synonyms] of Object.entries(TG_ROLE_SYNONYMS)) {
    const keyNorm = tgNormalizeText(key);
    if (norm.includes(keyNorm) || synonyms.some(s => norm.includes(tgNormalizeText(s)))) {
      for (const kw of keyNorm.split(' ')) if (kw.length >= 2) terms.add(kw);
      for (const syn of synonyms) terms.add(tgNormalizeText(syn));
    }
  }
  return [...terms];
}

function tgJobSearchHaystack(job) {
  return tgNormalizeText([
    job.title,
    job.occupation,
    job.company,
    job.city,
    ...(Array.isArray(job.skills) ? job.skills : []),
    ...(Array.isArray(job.requiredSkills) ? job.requiredSkills : []),
    ...(Array.isArray(job.preferredSkills) ? job.preferredSkills : []),
    job.description
  ].filter(Boolean).join(' '));
}

function matchTelegramAlert(alert, job) {
  if (!alert || !job || typeof job !== 'object') return false;

  if (alert.remoteOnly === true) {
    const isRemote = job.workMode === 'remote' || job.remote === true;
    if (!isRemote) return false;
  }

  if (alert.city) {
    const targetCity = tgNormalizeText(tgNormalizeCity(alert.city));
    const jobCity = tgNormalizeText(tgNormalizeCity(job.city || ''));
    if (targetCity && jobCity !== targetCity) return false;
  }

  if (Number.isFinite(alert.minSalary) && alert.minSalary > 0) {
    const pay = tgMonthlyToman(job.compensation);
    if (!pay || pay.max < alert.minSalary) return false;
  }

  const hay = tgJobSearchHaystack(job);
  const titleHay = tgNormalizeText([job.title, job.occupation, ...(job.skills || [])].filter(Boolean).join(' '));

  if (alert.role) {
    const roleTerms = tgExpandQueryTerms(alert.role);
    if (roleTerms.length && !roleTerms.some(t => titleHay.includes(t) || hay.includes(t))) {
      return false;
    }
  }

  if (Array.isArray(alert.skills) && alert.skills.length) {
    const hasSkill = alert.skills.some(sk => {
      const n = tgNormalizeText(sk);
      return n && hay.includes(n);
    });
    if (!hasSkill) return false;
  }

  return true;
}

function tgFormatToman(amount) {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  if (amount >= 1e6) {
    const m = Math.round((amount / 1e6) * 10) / 10;
    return `${m.toLocaleString('fa-IR')} میلیون تومان`;
  }
  return `${Math.round(amount).toLocaleString('fa-IR')} تومان`;
}

function tgFormatCompensation(comp) {
  if (!comp || (!comp.min && !comp.max)) return '';
  if (comp.currency === 'USD' || comp.currency === 'EUR') {
    const unit = comp.currency === 'USD' ? 'دلار' : 'یورو';
    const range = comp.min && comp.max && comp.min !== comp.max
      ? `${comp.min.toLocaleString('en-US')} تا ${comp.max.toLocaleString('en-US')}`
      : `${(comp.min || comp.max).toLocaleString('en-US')}`;
    return `${range} ${unit}`;
  }
  const scale = comp.currency === 'IRR' ? 0.1 : 1;
  const minT = comp.min ? comp.min * scale : null;
  const maxT = comp.max ? comp.max * scale : null;
  const periodLabel = comp.period === 'month' ? ' ماهانه' : comp.period === 'year' ? ' سالانه' : '';
  if (minT && maxT && minT !== maxT) {
    if (minT >= 1e6 && maxT >= 1e6) {
      const a = (Math.round((minT / 1e6) * 10) / 10).toLocaleString('fa-IR');
      const b = (Math.round((maxT / 1e6) * 10) / 10).toLocaleString('fa-IR');
      return `${a} تا ${b} میلیون تومان${periodLabel}`;
    }
    return `${tgFormatToman(minT)} تا ${tgFormatToman(maxT)}${periodLabel}`;
  }
  return `${tgFormatToman(minT || maxT)}${periodLabel}`;
}

function formatTelegramJobCard(job) {
  if (!job || typeof job !== 'object') return '';
  const title = tgEscapeHtml(tgSafeStr(job.title, 140) || 'فرصت شغلی');
  const company = tgEscapeHtml(tgSafeStr(job.company, 100) || 'کارفرما');
  const city = tgSafeStr(job.city, 50);
  const modeLabel = job.workMode === 'remote' || job.remote === true
    ? 'دورکاری'
    : job.workMode === 'hybrid'
      ? 'هیبرید'
      : job.workMode === 'onsite' || job.remote === false
        ? 'حضوری'
        : '';

  const locationParts = [city, modeLabel].filter(Boolean).map(tgEscapeHtml);
  const salaryText = tgFormatCompensation(job.compensation);
  const skills = Array.isArray(job.skills) ? job.skills.slice(0, 5).map(s => tgEscapeHtml(tgSafeStr(s, 32))).filter(Boolean) : [];
  const safeUrl = tgSafeHttpsUrl(job.url);

  const lines = [
    `💼 <b>${title}</b>`,
    `🏢 ${company}${locationParts.length ? ` · 📍 ${locationParts.join(' · ')}` : ''}`
  ];
  if (salaryText) lines.push(`💰 ${tgEscapeHtml(salaryText)}`);
  if (skills.length) lines.push(`🛠 ${skills.join(' · ')}`);
  if (safeUrl) lines.push(`🔗 <a href="${tgEscapeHtml(safeUrl)}">مشاهده آگهی و ارسال رزومه</a>`);

  return lines.join('\n');
}

function telegramDigestForJob(job, alerts = []) {
  if (!job || !Array.isArray(alerts)) {
    return { jobId: job?.id || null, card: '', matchedAlerts: [], targets: [] };
  }
  const card = formatTelegramJobCard(job);
  const matchedAlerts = [];
  const byChat = new Map();

  for (const alert of alerts) {
    if (!matchTelegramAlert(alert, job)) continue;
    matchedAlerts.push(alert);
    const chatId = String(alert.chatId ?? alert.chat_id ?? '');
    if (!chatId) continue;
    const tier = alert.tier === 'plus' ? 'plus' : 'free';
    const prev = byChat.get(chatId);
    if (!prev || (tier === 'plus' && prev.tier !== 'plus')) {
      byChat.set(chatId, {
        chatId,
        tier,
        delivery: tier === 'plus' ? 'instant' : 'daily_digest',
        role: alert.role || ''
      });
    }
  }

  return {
    jobId: job.id || null,
    card,
    matchedAlerts,
    targets: [...byChat.values()]
  };
}

async function tgEnsureAlertsTable(db) {
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS kc_telegram_alerts (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
    'chat_id TEXT NOT NULL, ' +
    'role TEXT NOT NULL, ' +
    'city TEXT NOT NULL DEFAULT \'\', ' +
    'remote_only INTEGER NOT NULL DEFAULT 0, ' +
    'min_salary INTEGER NOT NULL DEFAULT 0, ' +
    'skills_json TEXT NOT NULL DEFAULT \'[]\', ' +
    'tier TEXT NOT NULL DEFAULT \'free\', ' +
    'created_at INTEGER NOT NULL)'
  ).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_kc_tg_alerts_chat ON kc_telegram_alerts(chat_id)').run();
}

function tgParseAlertArgs(rawArgs) {
  const parts = String(rawArgs || '').split(/[|｜]/).map(p => p.trim());
  const roleRaw = parts[0] || '';
  if (!roleRaw || tgContainsPII(roleRaw)) {
    return { error: 'لطفاً عنوان شغلی معتبر بدون ایمیل، لینک یا شماره وارد کن.' };
  }
  const role = tgSafeStr(tgStripPII(roleRaw), 80);
  if (role.length < 2) {
    return { error: 'عنوان شغلی خیلی کوتاه است.' };
  }

  const city = parts[1] ? tgNormalizeCity(tgStripPII(parts[1])) : '';
  const remotePart = tgNormalizeText(parts[2] || '');
  const remoteOnly = /^(?:بله|دورکاری|remote|true|yes|1|فقط دورکاری)$/.test(remotePart);

  let minSalary = 0;
  if (parts[3]) {
    const numMatch = tgNormalizeDigits(parts[3]).replace(/[,٬]/g, '').match(/\d+(?:\.\d+)?/);
    if (numMatch) {
      const n = Number(numMatch[0]);
      if (Number.isFinite(n) && n > 0) {
        minSalary = n < 1000 ? Math.round(n * 1e6) : Math.round(n);
      }
    }
  }

  const skills = tgExtractSkills(roleRaw).slice(0, 10);
  return { role, city, remoteOnly, minSalary, skills, tier: 'free' };
}

async function tgLoadFeed(getPublicFeed) {
  if (typeof getPublicFeed !== 'function') return [];
  const data = await getPublicFeed();
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.jobs)) return data.jobs;
  return [];
}

function tgSearchJobs(jobs, queryText, limit = 5) {
  const norm = tgNormalizeText(queryText);
  if (!norm) return [];

  let cityFilter = '';
  for (const c of TG_CITIES) {
    if (norm.includes(tgNormalizeText(c))) {
      cityFilter = c;
      break;
    }
  }
  if (!cityFilter) {
    for (const [alias, c] of Object.entries(TG_CITY_ALIASES)) {
      if (new RegExp(`\\b${alias}\\b`).test(norm)) {
        cityFilter = c;
        break;
      }
    }
  }

  const remoteHint = /دورکاری|\bremote\b/.test(norm);
  const terms = tgExpandQueryTerms(queryText).filter(t => t !== tgNormalizeText(cityFilter) && t !== 'دورکاری' && t !== 'remote');

  const scored = [];
  for (const job of jobs) {
    if (!job || typeof job !== 'object') continue;
    if (cityFilter && tgNormalizeText(tgNormalizeCity(job.city || '')) !== tgNormalizeText(cityFilter)) continue;
    if (remoteHint && job.workMode !== 'remote' && job.remote !== true) continue;

    const titleNorm = tgNormalizeText(job.title || '');
    const companyNorm = tgNormalizeText(job.company || '');
    const skillsNorm = tgNormalizeText((job.skills || []).join(' '));
    const descNorm = tgNormalizeText(job.description || '');

    let score = 0;
    if (terms.length === 0) {
      score = cityFilter || remoteHint ? 1 : 0;
    } else {
      for (const t of terms) {
        if (titleNorm.includes(t)) score += 6;
        if (skillsNorm.includes(t)) score += 4;
        if (companyNorm.includes(t)) score += 2;
        if (descNorm.includes(t)) score += 1;
      }
    }
    if (score > 0) {
      if (job.compensation) score += 0.5;
      scored.push({ job, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(x => x.job);
}

function tgPercentile(sorted, p) {
  if (!sorted.length) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function tgSalaryStats(jobs, roleQuery) {
  const matched = tgSearchJobs(jobs, roleQuery, 500);
  const samples = [];
  for (const job of matched) {
    const pay = tgMonthlyToman(job.compensation);
    if (pay && pay.mid >= 1e6 && pay.mid <= 1e9) {
      samples.push(pay.mid);
    }
  }
  samples.sort((a, b) => a - b);
  if (!samples.length) {
    return { count: 0, matchedJobs: matched.length, p25: null, median: null, p75: null };
  }
  return {
    count: samples.length,
    matchedJobs: matched.length,
    p25: Math.round(tgPercentile(samples, 0.25)),
    median: Math.round(tgPercentile(samples, 0.5)),
    p75: Math.round(tgPercentile(samples, 0.75))
  };
}

async function tgCallApi(token, method, payload) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(`${TG_BOT_API_BASE}${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function handleTelegramWebhook(request, env, getPublicFeed) {
  if (!env?.TELEGRAM_BOT_TOKEN) {
    return tgJson({ ok: false, configured: false }, 503);
  }
  if (request.method !== 'POST') {
    return tgJson({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'POST' });
  }

  if (env.TELEGRAM_WEBHOOK_SECRET) {
    const provided = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
    const valid = await tgTimingSafeEqual(provided, String(env.TELEGRAM_WEBHOOK_SECRET));
    if (!valid) {
      return tgJson({ ok: false, error: 'forbidden' }, 403);
    }
  }

  let update;
  try {
    const raw = await tgReadBoundedBody(request, TG_MAX_BODY_BYTES);
    update = JSON.parse(raw || '{}');
  } catch {
    return tgJson({ ok: false, error: 'invalid_payload' }, 400);
  }

  const cb = update?.callback_query;
  const msg = cb?.message || update?.message;
  const chatId = msg?.chat?.id;
  if (chatId === undefined || chatId === null || !/^-?\d{1,20}$/.test(String(chatId))) {
    return tgJson({ ok: true, ignored: true }, 200);
  }

  let rawInput = '';
  if (cb && typeof cb.data === 'string') {
    if (cb.data.startsWith('role:')) {
      rawInput = '/search ' + cb.data.slice(5);
    }
    if (cb.id) {
      await tgCallApi(env.TELEGRAM_BOT_TOKEN, 'answerCallbackQuery', { callback_query_id: cb.id });
    }
  } else if (typeof update?.message?.text === 'string') {
    rawInput = update.message.text.trim();
  }

  if (!rawInput) {
    return tgJson({ ok: true, ignored: true }, 200);
  }

  const firstSpace = rawInput.indexOf(' ');
  const head = (firstSpace === -1 ? rawInput : rawInput.slice(0, firstSpace)).split('@')[0].toLowerCase();
  const argText = firstSpace === -1 ? '' : rawInput.slice(firstSpace + 1).trim();

  let reply = '';
  let replyMarkup;
  let command = 'search';
  let resultsCount = 0;

  if (head === '/start') {
    command = 'start';
    reply =
      '👋 <b>به ربات شکار شغل کارچین خوش آمدی!</b>\n\n' +
      'کارچین فرصت‌های شغلی و فریلنسری ایران را بدون ذخیرهٔ رزومه یا اطلاعات شخصی جست‌وجو می‌کند.\n\n' +
      '• جست‌وجوی فوری: عنوان شغل یا <code>/search بک‌اند تهران</code>\n' +
      '• ساخت هشدار شغلی: <code>/alert فرانت‌اند | تهران | دورکاری | 45</code>\n' +
      '• آمار حقوق بازار: <code>/salary تحلیلگر داده</code>\n' +
      '• مدیریت هشدارها: <code>/alerts</code> و <code>/stop</code>\n\n' +
      'یکی از حوزه‌های محبوب زیر را انتخاب کن:';
    replyMarkup = {
      inline_keyboard: TG_POPULAR_ROLES.map(row =>
        row.map(role => ({ text: role, callback_data: `role:${role}` }))
      )
    };
  } else if (head === '/help') {
    command = 'help';
    reply =
      '📌 <b>راهنمای دستورهای کارچین</b>\n\n' +
      '• <code>/search عنوان یا شهر</code> — نمایش ۵ فرصت شغلی برتر\n' +
      '• <code>/alert نقش | شهر | دورکاری؟ | حداقل حقوق (میلیون)</code> — ثبت هشدار\n' +
      '• <code>/alerts</code> — نمایش هشدارهای فعال تو\n' +
      '• <code>/stop</code> — پاک‌کردن هشدارها\n' +
      '• <code>/salary نقش</code> — آمار حقوق P25، میانه و P75 از آگهی‌های زنده\n\n' +
      '🔒 حریم خصوصی: لطفاً رزومه، ایمیل یا شماره تماس نفرست.';
  } else if (head === '/alert') {
    command = 'alert';
    const parsed = tgParseAlertArgs(argText);
    if (parsed.error) {
      reply =
        `⚠️ ${tgEscapeHtml(parsed.error)}\n\n` +
        'نمونهٔ درست:\n<code>/alert بک‌اند | تهران | دورکاری | 50</code>';
    } else if (!env.OWNER_DB) {
      reply = '⚠️ پایگاه دادهٔ هشدارها موقتاً در دسترس نیست.';
    } else {
      await tgEnsureAlertsTable(env.OWNER_DB);
      await env.OWNER_DB
        .prepare(
          'INSERT INTO kc_telegram_alerts (chat_id, role, city, remote_only, min_salary, skills_json, tier, created_at) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(
          String(chatId),
          parsed.role,
          parsed.city,
          parsed.remoteOnly ? 1 : 0,
          parsed.minSalary,
          JSON.stringify(parsed.skills),
          parsed.tier,
          Math.floor(Date.now() / 1000)
        )
        .run();

      const minLabel = parsed.minSalary > 0 ? tgFormatToman(parsed.minSalary) : 'مهم نیست';
      reply =
        '✅ <b>هشدار شغلی ثبت شد!</b>\n\n' +
        `• نقش: <b>${tgEscapeHtml(parsed.role)}</b>\n` +
        `• شهر: ${tgEscapeHtml(parsed.city || 'همه شهرها')}\n` +
        `• فقط دورکاری: ${parsed.remoteOnly ? 'بله' : 'خیر'}\n` +
        `• حداقل حقوق: ${tgEscapeHtml(minLabel)}\n` +
        '• سطح تحویل: خلاصهٔ روزانه (رایگان)\n\n' +
        'برای مشاهدهٔ لیست از <code>/alerts</code> و برای حذف از <code>/stop</code> استفاده کن.';
    }
  } else if (head === '/alerts') {
    command = 'alerts';
    if (!env.OWNER_DB) {
      reply = '⚠️ پایگاه دادهٔ هشدارها موقتاً در دسترس نیست.';
    } else {
      await tgEnsureAlertsTable(env.OWNER_DB);
      const { results } = await env.OWNER_DB
        .prepare('SELECT id, role, city, remote_only, min_salary, tier FROM kc_telegram_alerts WHERE chat_id = ? ORDER BY id DESC LIMIT 20')
        .bind(String(chatId))
        .all();
      resultsCount = results?.length || 0;
      if (!resultsCount) {
        reply = '📭 هنوز هشداری ثبت نکرده‌ای.\nنمونه: <code>/alert فرانت‌اند | تهران | دورکاری | 40</code>';
      } else {
        const items = results.map((r, i) => {
          const sal = r.min_salary > 0 ? ` · حداقل ${tgFormatToman(r.min_salary)}` : '';
          const loc = r.city ? ` · ${tgEscapeHtml(r.city)}` : '';
          const rem = r.remote_only ? ' · دورکاری' : '';
          return `${i + 1}. <b>${tgEscapeHtml(r.role)}</b>${loc}${rem}${sal ? tgEscapeHtml(sal) : ''}`;
        });
        reply = `🔔 <b>هشدارهای فعال تو (${resultsCount.toLocaleString('fa-IR')})</b>\n\n${items.join('\n')}\n\nبرای پاک‌کردن همه: <code>/stop</code>`;
      }
    }
  } else if (head === '/stop') {
    command = 'stop';
    if (!env.OWNER_DB) {
      reply = '⚠️ پایگاه دادهٔ هشدارها موقتاً در دسترس نیست.';
    } else {
      await tgEnsureAlertsTable(env.OWNER_DB);
      await env.OWNER_DB.prepare('DELETE FROM kc_telegram_alerts WHERE chat_id = ?').bind(String(chatId)).run();
      reply = '🛑 تمام هشدارهای شغلی تو پاک شد. هر زمان خواستی با <code>/alert</code> دوباره بساز.';
    }
  } else if (head === '/salary') {
    command = 'salary';
    if (!argText) {
      reply = '📊 لطفاً عنوان شغلی را بنویس. نمونه: <code>/salary فرانت‌اند</code>';
    } else {
      const feed = await tgLoadFeed(getPublicFeed);
      const stats = tgSalaryStats(feed, argText);
      resultsCount = stats.count;
      if (!stats.count) {
        reply = `📊 برای «<b>${tgEscapeHtml(tgSafeStr(argText, 60))}</b>» در فید زنده هنوز نمونهٔ کافی با حقوق اعلام‌شده ثبت نشده است (${stats.matchedJobs.toLocaleString('fa-IR')} آگهی بدون عدد حقوق).`;
      } else {
        reply =
          `📊 <b>آمار حقوق بازار برای «${tgEscapeHtml(tgSafeStr(argText, 60))}»</b>\n` +
          `بر اساس ${stats.count.toLocaleString('fa-IR')} آگهی دارای حقوق اعلام‌شده در فید زنده:\n\n` +
          `• چارک اول (P25): <b>${tgEscapeHtml(tgFormatToman(stats.p25))}</b>\n` +
          `• میانه (Median): <b>${tgEscapeHtml(tgFormatToman(stats.median))}</b>\n` +
          `• چارک سوم (P75): <b>${tgEscapeHtml(tgFormatToman(stats.p75))}</b>`;
      }
    }
  } else {
    command = 'search';
    const query = head === '/search' ? argText : rawInput;
    if (!query || tgContainsPII(query)) {
      reply = '🔍 لطفاً فقط عنوان شغل، مهارت یا شهر را بفرست (بدون رزومه، ایمیل یا شماره). نمونه: <code>/search تحلیلگر داده تهران</code>';
    } else {
      const feed = await tgLoadFeed(getPublicFeed);
      const top = tgSearchJobs(feed, query, 5);
      resultsCount = top.length;
      if (!top.length) {
        reply =
          `🔎 برای «<b>${tgEscapeHtml(tgSafeStr(query, 60))}</b>» آگهی منطبقی پیدا نشد.\n\n` +
          `می‌توانی با دستور زیر هشدار بگذاری تا به‌محض انتشار خبرت کنیم:\n` +
          `<code>/alert ${tgEscapeHtml(tgSafeStr(query, 40))}</code>`;
      } else {
        const cards = top.map(formatTelegramJobCard).join('\n\n');
        reply = `🎯 <b>نتایج برتر برای «${tgEscapeHtml(tgSafeStr(query, 60))}»</b>\n\n${cards}`.slice(0, 4000);
      }
    }
  }

  const sendPayload = {
    chat_id: chatId,
    text: reply,
    parse_mode: 'HTML',
    disable_web_page_preview: true
  };
  if (replyMarkup) sendPayload.reply_markup = replyMarkup;

  const telegramSent = await tgCallApi(env.TELEGRAM_BOT_TOKEN, 'sendMessage', sendPayload);
  return tgJson({
    ok: true,
    command,
    chatId: String(chatId),
    resultsCount,
    telegramSent,
    reply
  }, 200);
}

export { handleTelegramWebhook, parseTelegramJobPost, matchTelegramAlert, telegramDigestForJob, formatTelegramJobCard }
