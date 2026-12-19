// Zero-dependency Iran-native Billing & Early-Access Waitlist module for Karchin v2.
// Supports ZarinPal & Zibal REST v4/v1 adapters with strict server-side Rial verification.

const BILL_DEFAULT_CALLBACK = 'https://karchin.arshiaxbt.workers.dev/api/billing/callback';
const BILL_MAX_WAITLIST_BYTES = 4096;

const PLANS = Object.freeze({
  free: Object.freeze({
    slug: 'free',
    tier: 'seeker',
    titleFa: 'رایگان همیشگی',
    priceToman: 0,
    priceRial: 0,
    durationDays: null,
    autoRenew: false,
    badgeFa: '۰ تومان',
    descriptionFa: 'جست‌وجو و تطبیق محلی رزومه با آگهی‌های معتبر، فیلترهای دقیق، تفکیک استخدامی و فریلنسری، کارت اشتراک‌گذاری، اتصال MCP، نقد اولیه رزومه و خلاصه روزانه تلگرام.'
  }),
  plus_sprint: Object.freeze({
    slug: 'plus_sprint',
    tier: 'plus',
    titleFa: 'پاس ۲ هفته‌ای شکار شغل',
    priceToman: 149000,
    priceRial: 1490000,
    durationDays: 14,
    autoRenew: false,
    badgeFa: '۱۴۹٬۰۰۰ تومان',
    descriptionFa: '۱۴ روز دسترسی کامل کارچین پلاس بدون تمدید خودکار، خبررسانی اولویت‌دار تلگرام و نقد نامحدود رزومه (در مرحله دسترسی زودهنگام).'
  }),
  plus_monthly: Object.freeze({
    slug: 'plus_monthly',
    tier: 'plus',
    titleFa: 'کارچین پلاس ماهانه',
    priceToman: 249000,
    priceRial: 2490000,
    durationDays: 30,
    autoRenew: false,
    badgeFa: '۲۴۹٬۰۰۰ تومان',
    descriptionFa: '۳۰ روز خبررسانی اولویت‌دار تلگرام، نقد و بازنویسی نامحدود رزومه و تحلیل شکاف مهارت (در مرحله دسترسی زودهنگام).'
  }),
  plus_quarterly: Object.freeze({
    slug: 'plus_quarterly',
    tier: 'plus',
    titleFa: 'کارچین پلاس سه‌ماهه',
    priceToman: 590000,
    priceRial: 5900000,
    durationDays: 90,
    autoRenew: false,
    badgeFa: '۵۹۰٬۰۰۰ تومان',
    descriptionFa: '۹۰ روز کامل کارچین پلاس با صرفه‌جویی ویژه، مناسب برای تغییر شغل یا جست‌وجوی هدفمند.'
  }),
  employer_free: Object.freeze({
    slug: 'employer_free',
    tier: 'employer',
    titleFa: 'همکاری مستقیم کارفرما',
    priceToman: 0,
    priceRial: 0,
    durationDays: 30,
    autoRenew: false,
    badgeFa: 'رایگان',
    descriptionFa: 'نمایه شدن فرصت‌های شغلی تأییدشدهٔ کارفرما در فهرست عمومی کارچین و جست‌وجوهای MCP از طریق دسترسی زودهنگام.'
  }),
  employer_featured: Object.freeze({
    slug: 'employer_featured',
    tier: 'employer',
    titleFa: 'آگهی ویژه کارفرما',
    priceToman: 1490000,
    priceRial: 14900000,
    durationDays: 30,
    autoRenew: false,
    badgeFa: '۱٬۴۹۰٬۰۰۰ تومان',
    descriptionFa: '۳۰ روز پین‌شده در بالای نتایج مرتبط، نشان کارفرمای ویژه و ارسال اولویت‌دار در کانال و ربات تلگرام.'
  }),
  employer_talent: Object.freeze({
    slug: 'employer_talent',
    tier: 'employer',
    titleFa: 'استخر استعدادهای ناشناس',
    priceToman: 3900000,
    priceRial: 39000000,
    durationDays: 30,
    autoRenew: false,
    badgeFa: '۳٬۹۰۰٬۰۰۰ تومان',
    descriptionFa: '۳۰ روز دسترسی به کاندیداهای Opt-in با تطابق بالای ۸۵٪ (ارتباط اولیه بدون افشای اطلاعات شخصی پیش از رضایت کاندیدا).'
  })
});

function billJson(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      ...extraHeaders
    }
  });
}

function billSafeStr(v, max = 160) {
  if (typeof v !== 'string') return '';
  return v
    .replace(/[\u0000-\u001F\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function billIsEnv(obj) {
  return Boolean(
    obj &&
    typeof obj === 'object' &&
    !(obj instanceof Request) &&
    !Object.hasOwn(obj, 'plan') &&
    !Object.hasOwn(obj, 'planSlug') &&
    !Object.hasOwn(obj, 'authority') &&
    !Object.hasOwn(obj, 'Authority') &&
    !Object.hasOwn(obj, 'trackId')
  );
}

function planFeatures(slugOrPlan) {
  const slug = typeof slugOrPlan === 'string' ? slugOrPlan : slugOrPlan?.slug;
  const plan = slug && Object.hasOwn(PLANS, slug) ? PLANS[slug] : null;
  if (!plan) return null;

  const isPlus = plan.tier === 'plus';
  const isEmployer = plan.tier === 'employer';

  return {
    slug: plan.slug,
    tier: plan.tier,
    titleFa: plan.titleFa,
    priceToman: plan.priceToman,
    priceRial: plan.priceRial,
    durationDays: plan.durationDays,
    autoRenew: plan.autoRenew,
    searchAllJobs: true,
    resumeMatchInBrowser: true,
    workTypeSplit: true,
    mcpAccess: true,
    viralXCard: true,
    resumeReviewsLimit: isPlus ? null : (plan.slug === 'free' ? 2 : 0),
    unlimitedResumeReviews: isPlus,
    telegramDigest: !isEmployer || plan.slug === 'employer_featured',
    instantTelegramSniper: isPlus,
    maxSavedAlerts: isPlus ? 25 : (plan.slug === 'free' ? 3 : 0),
    directJobPosting: isEmployer,
    pinnedFeaturedListing: plan.slug === 'employer_featured',
    anonymousTalentPoolMinMatch: plan.slug === 'employer_talent' ? 85 : null
  };
}

function billingStatus(env = {}) {
  const zarinpal = typeof env?.ZARINPAL_MERCHANT_ID === 'string' && env.ZARINPAL_MERCHANT_ID.trim().length > 0;
  const zibal = typeof env?.ZIBAL_MERCHANT_ID === 'string' && env.ZIBAL_MERCHANT_ID.trim().length > 0;
  const telegramStars = env?.TELEGRAM_STARS_ENABLED === 'true' ||
    (typeof env?.TELEGRAM_PROVIDER_TOKEN === 'string' && env.TELEGRAM_PROVIDER_TOKEN.trim().length > 0);
  const mode = zarinpal || zibal || telegramStars ? 'live' : 'early_access';

  return {
    mode,
    gateways: {
      zarinpal,
      zibal,
      telegramStars
    }
  };
}

function billValidateCallbackUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return BILL_DEFAULT_CALLBACK;
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' || (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'))) {
      return u.href;
    }
  } catch {
    // fallback below
  }
  return BILL_DEFAULT_CALLBACK;
}

function billOrderId(planSlug) {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    : Math.random().toString(36).slice(2, 14);
  return `kc_${planSlug}_${Date.now()}_${rand}`;
}

async function createCheckoutIntent(arg1 = {}, arg2 = {}) {
  const env = billIsEnv(arg1) ? arg1 : (billIsEnv(arg2) ? arg2 : {});
  const input = billIsEnv(arg1) ? (arg2 || {}) : (arg1 || {});

  const slug = String(input.plan || input.planSlug || '').trim();
  if (!Object.hasOwn(PLANS, slug)) {
    return { ok: false, error: 'invalid_plan', message: 'طرح انتخابی معتبر نیست.' };
  }
  const plan = PLANS[slug];

  if (plan.priceToman === 0) {
    return {
      ok: true,
      mode: 'free',
      plan: plan.slug,
      amountToman: 0,
      amountRial: 0,
      activated: true
    };
  }

  const status = billingStatus(env);
  if (!status.gateways.zarinpal && !status.gateways.zibal) {
    return {
      ok: false,
      mode: 'early_access',
      plan: plan.slug,
      amountToman: plan.priceToman,
      amountRial: plan.priceRial,
      message: 'درگاه پرداخت در مرحلهٔ دسترسی زودهنگام است؛ ایمیل یا آیدی خود را برای فعال‌سازی رایگان ثبت کن.'
    };
  }

  const requestedGw = String(input.gateway || '').toLowerCase();
  const gateway = requestedGw === 'zibal' && status.gateways.zibal
    ? 'zibal'
    : requestedGw === 'zarinpal' && status.gateways.zarinpal
      ? 'zarinpal'
      : status.gateways.zarinpal
        ? 'zarinpal'
        : 'zibal';

  // Strictly derive Rial amount from server-side plan catalog (never trust client price).
  const amountRial = plan.priceToman * 10;
  const callbackUrl = billValidateCallbackUrl(input.callbackUrl);
  const orderId = billSafeStr(input.orderId, 64) || billOrderId(plan.slug);
  const description = `Karchin - ${plan.titleFa} (${plan.slug})`;
  const dryRun = input.dryRun === true || env?.BILLING_DRY_RUN === 'true';

  if (gateway === 'zarinpal') {
    const endpoint = 'https://payment.zarinpal.com/pg/v4/payment/request.json';
    const payload = {
      merchant_id: env.ZARINPAL_MERCHANT_ID.trim(),
      amount: amountRial,
      currency: 'IRR',
      description,
      callback_url: callbackUrl,
      metadata: {
        order_id: orderId,
        plan: plan.slug
      }
    };
    const publicPayload = { ...payload, merchant_id: '[CONFIGURED]' };
    if (dryRun) {
      return {
        ok: true,
        dryRun: true,
        mode: 'live',
        gateway: 'zarinpal',
        endpoint,
        orderId,
        plan: plan.slug,
        amountToman: plan.priceToman,
        amountRial,
        requestPayload: publicPayload
      };
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      const json = await res.json().catch(() => ({}));
      const authority = json?.data?.authority;
      if (res.ok && json?.data?.code === 100 && typeof authority === 'string' && authority.length > 0) {
        return {
          ok: true,
          mode: 'live',
          gateway: 'zarinpal',
          orderId,
          plan: plan.slug,
          amountToman: plan.priceToman,
          amountRial,
          authority,
          redirectUrl: `https://payment.zarinpal.com/pg/StartPay/${encodeURIComponent(authority)}`
        };
      }
      return { ok: false, gateway: 'zarinpal', error: 'gateway_rejected', code: json?.errors?.code || res.status };
    } catch {
      return { ok: false, gateway: 'zarinpal', error: 'gateway_unreachable' };
    } finally {
      clearTimeout(timer);
    }
  }

  // Zibal v1 adapter
  const endpoint = 'https://gateway.zibal.ir/v1/request';
  const payload = {
    merchant: env.ZIBAL_MERCHANT_ID.trim(),
    amount: amountRial,
    callbackUrl,
    orderId,
    description
  };
  const publicPayload = { ...payload, merchant: '[CONFIGURED]' };
  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      mode: 'live',
      gateway: 'zibal',
      endpoint,
      orderId,
      plan: plan.slug,
      amountToman: plan.priceToman,
      amountRial,
      requestPayload: publicPayload
    };
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json?.result === 100 && json?.trackId) {
      return {
        ok: true,
        mode: 'live',
        gateway: 'zibal',
        orderId,
        plan: plan.slug,
        amountToman: plan.priceToman,
        amountRial,
        trackId: String(json.trackId),
        redirectUrl: `https://gateway.zibal.ir/start/${encodeURIComponent(String(json.trackId))}`
      };
    }
    return { ok: false, gateway: 'zibal', error: 'gateway_rejected', code: json?.result || res.status };
  } catch {
    return { ok: false, gateway: 'zibal', error: 'gateway_unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

async function verifyPaymentCallback(arg1 = {}, arg2 = {}) {
  const env = billIsEnv(arg1) ? arg1 : (billIsEnv(arg2) ? arg2 : {});
  const params = billIsEnv(arg1) ? (arg2 || {}) : (arg1 || {});

  const slug = String(params.plan || params.planSlug || '').trim();
  if (!Object.hasOwn(PLANS, slug) || PLANS[slug].priceToman === 0) {
    return { ok: false, verified: false, error: 'invalid_plan' };
  }
  const plan = PLANS[slug];
  const expectedAmountRial = plan.priceToman * 10;

  const status = billingStatus(env);
  if (!status.gateways.zarinpal && !status.gateways.zibal) {
    return { ok: false, verified: false, mode: 'early_access', error: 'gateway_not_configured' };
  }

  const authority = params.Authority || params.authority;
  const trackId = params.trackId;
  const gateway = params.gateway === 'zibal' || (trackId && !authority) ? 'zibal' : 'zarinpal';

  if (gateway === 'zarinpal') {
    if (!status.gateways.zarinpal) return { ok: false, verified: false, error: 'zarinpal_not_configured' };
    const zpStatus = String(params.Status || params.status || '');
    if (zpStatus !== 'OK' || typeof authority !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(authority)) {
      return { ok: false, verified: false, gateway: 'zarinpal', status: 'cancelled' };
    }

    const endpoint = 'https://payment.zarinpal.com/pg/v4/payment/verify.json';
    const payload = {
      merchant_id: env.ZARINPAL_MERCHANT_ID.trim(),
      amount: expectedAmountRial,
      authority
    };
    if (params.dryRun === true || env?.BILLING_DRY_RUN === 'true') {
      return {
        ok: true,
        dryRun: true,
        verified: false,
        gateway: 'zarinpal',
        endpoint,
        expectedAmountRial,
        requestPayload: { ...payload, merchant_id: '[CONFIGURED]' }
      };
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      const json = await res.json().catch(() => ({}));
      const code = json?.data?.code;
      if (res.ok && (code === 100 || code === 101)) {
        return {
          ok: true,
          verified: true,
          alreadyVerified: code === 101,
          gateway: 'zarinpal',
          plan: plan.slug,
          amountRial: expectedAmountRial,
          amountToman: plan.priceToman,
          refId: json?.data?.ref_id ?? null
        };
      }
      return { ok: false, verified: false, gateway: 'zarinpal', error: 'verification_failed', code: json?.errors?.code || code || res.status };
    } catch {
      return { ok: false, verified: false, gateway: 'zarinpal', error: 'gateway_unreachable' };
    } finally {
      clearTimeout(timer);
    }
  }

  // Zibal verification
  if (!status.gateways.zibal) return { ok: false, verified: false, error: 'zibal_not_configured' };
  const successFlag = String(params.success ?? '');
  if (successFlag !== '1' || !/^\d{1,32}$/.test(String(trackId || ''))) {
    return { ok: false, verified: false, gateway: 'zibal', status: 'cancelled' };
  }

  const endpoint = 'https://gateway.zibal.ir/v1/verify';
  const payload = {
    merchant: env.ZIBAL_MERCHANT_ID.trim(),
    trackId: Number(trackId)
  };
  if (params.dryRun === true || env?.BILLING_DRY_RUN === 'true') {
    return {
      ok: true,
      dryRun: true,
      verified: false,
      gateway: 'zibal',
      endpoint,
      expectedAmountRial,
      requestPayload: { ...payload, merchant: '[CONFIGURED]' }
    };
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && (json?.result === 100 || json?.result === 201)) {
      if (Number(json?.amount) !== expectedAmountRial) {
        return { ok: false, verified: false, gateway: 'zibal', error: 'amount_mismatch' };
      }
      return {
        ok: true,
        verified: true,
        alreadyVerified: json.result === 201,
        gateway: 'zibal',
        plan: plan.slug,
        amountRial: expectedAmountRial,
        amountToman: plan.priceToman,
        refId: json?.refNumber ?? String(trackId)
      };
    }
    return { ok: false, verified: false, gateway: 'zibal', error: 'verification_failed', code: json?.result || res.status };
  } catch {
    return { ok: false, verified: false, gateway: 'zibal', error: 'gateway_unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

async function billReadBoundedBody(request, maxBytes = BILL_MAX_WAITLIST_BYTES) {
  const cl = request.headers.get('content-length');
  if (cl !== null && (!/^\d+$/.test(cl.trim()) || Number(cl) > maxBytes)) {
    throw new Error('size');
  }
  const reader = request.body?.getReader();
  if (!reader) throw new Error('empty');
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
        throw new Error('size');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total === 0) throw new Error('empty');
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(out);
}

function billParseContact(body) {
  const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
  const rawTelegram = typeof body.telegram === 'string' ? body.telegram.trim() : '';
  const rawContact = typeof body.contact === 'string' ? body.contact.trim() : '';

  const candidate = rawContact || rawEmail || rawTelegram;
  if (!candidate || candidate.length > 120) return null;

  const emailRx = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,120}\.[A-Za-z]{2,24}$/;
  if (emailRx.test(candidate)) {
    return { type: 'email', value: candidate.toLowerCase() };
  }

  const tgCandidate = candidate.startsWith('@') ? candidate : (rawTelegram && !rawEmail && !rawContact.includes('@') ? '@' + candidate : candidate);
  if (/^@[A-Za-z0-9_]{5,32}$/.test(tgCandidate)) {
    return { type: 'telegram', value: tgCandidate.toLowerCase() };
  }

  return null;
}

async function handleWaitlistPost(request, env = {}) {
  if (request.method !== 'POST') {
    return billJson({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'POST' });
  }
  const reqOrigin = request.headers.get('origin');
  if (reqOrigin) {
    try {
      if (reqOrigin !== new URL(request.url).origin) {
        return billJson({ ok: false, error: 'forbidden' }, 403);
      }
    } catch {
      return billJson({ ok: false, error: 'forbidden' }, 403);
    }
  }
  const secFetch = request.headers.get('sec-fetch-site');
  if (secFetch && !['same-origin', 'none'].includes(secFetch)) {
    return billJson({ ok: false, error: 'forbidden' }, 403);
  }

  const limiter = env?.WAITLIST_LIMIT || env?.LOGIN_LIMIT;
  if (limiter && typeof limiter.limit === 'function' && typeof crypto?.subtle?.digest === 'function') {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('waitlist:' + ip));
    const key = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    const rl = await limiter.limit({ key });
    if (rl && rl.success === false) {
      return billJson({ ok: false, error: 'rate_limited', message: 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کن.' }, 429, { 'Retry-After': '60' });
    }
  }

  let body;
  try {
    const raw = await billReadBoundedBody(request, BILL_MAX_WAITLIST_BYTES);
    body = JSON.parse(raw);
  } catch (err) {
    const status = err?.message === 'size' ? 413 : 400;
    return billJson({ ok: false, error: status === 413 ? 'payload_too_large' : 'invalid_json' }, status);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return billJson({ ok: false, error: 'invalid_payload' }, 400);
  }

  const planSlug = String(body.plan || body.planSlug || '').trim();
  if (!Object.hasOwn(PLANS, planSlug)) {
    return billJson({ ok: false, error: 'invalid_plan', message: 'اسلاگ طرح معتبر نیست.' }, 400);
  }

  const contact = billParseContact(body);
  if (!contact) {
    return billJson({
      ok: false,
      error: 'invalid_contact',
      message: 'لطفاً یک ایمیل معتبر یا آیدی تلگرام (@username) وارد کن.'
    }, 400);
  }

  const role = billSafeStr(body.role || '', 80);
  const note = billSafeStr(body.note || '', 280);

  if (!env?.OWNER_DB) {
    return billJson({ ok: false, error: 'database_unavailable' }, 503);
  }

  try {
    await env.OWNER_DB.prepare(
      'CREATE TABLE IF NOT EXISTS kc_early_access (' +
      'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
      'plan TEXT NOT NULL, ' +
      'contact_type TEXT NOT NULL, ' +
      'contact_value TEXT NOT NULL, ' +
      'role TEXT NOT NULL DEFAULT \'\', ' +
      'note TEXT NOT NULL DEFAULT \'\', ' +
      'created_at INTEGER NOT NULL)'
    ).run();

    const createdAt = Math.floor(Date.now() / 1000);
    const res = await env.OWNER_DB
      .prepare(
        'INSERT INTO kc_early_access (plan, contact_type, contact_value, role, note, created_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?) RETURNING id'
      )
      .bind(planSlug, contact.type, contact.value, role, note, createdAt)
      .first();

    return billJson({
      ok: true,
      id: res?.id ?? null,
      plan: planSlug,
      mode: billingStatus(env).mode,
      message: 'درخواست دسترسی زودهنگام ثبت شد؛ به‌محض فعال‌سازی با تو تماس می‌گیریم.'
    }, 200);
  } catch {
    return billJson({ ok: false, error: 'storage_failed' }, 500);
  }
}

export { PLANS, billingStatus, createCheckoutIntent, verifyPaymentCallback, handleWaitlistPost, planFeatures }
