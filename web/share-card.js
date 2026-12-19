const DEFAULT_ORIGIN = 'karchin.arshiaxbt.workers.dev';
const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;
const FONT_STACK = 'Vazirmatn, Tahoma, Arial, sans-serif';

const THEMES = {
  dark: {
    bgStart: '#0b1c18',
    bgEnd: '#0f2e27',
    glowPrimary: 'rgba(115, 225, 190, 0.16)',
    glowSecondary: 'rgba(219, 255, 126, 0.10)',
    grid: 'rgba(115, 225, 190, 0.055)',
    frameBorder: 'rgba(115, 225, 190, 0.22)',
    panelBg: 'rgba(16, 44, 38, 0.82)',
    panelBorder: 'rgba(115, 225, 190, 0.20)',
    subPanelBg: 'rgba(11, 30, 26, 0.65)',
    emblemBg: '#103b39',
    emblemBorder: 'rgba(115, 225, 190, 0.34)',
    emblemDiamond: '#dbff7e',
    emblemChevron: '#ffffff',
    ink: '#eefaf4',
    dim: '#a9cbc0',
    accent: '#73e1be',
    lime: '#dbff7e',
    amber: '#fbbf24',
    ringTrack: 'rgba(115, 225, 190, 0.16)',
    ringStart: '#73e1be',
    ringEnd: '#dbff7e',
    statBg: 'rgba(23, 63, 53, 0.86)',
    statBorder: 'rgba(115, 225, 190, 0.26)',
    statText: '#dff7ee',
    hitBg: 'rgba(20, 74, 58, 0.90)',
    hitBorder: 'rgba(115, 225, 190, 0.42)',
    hitText: '#eefaf4',
    hitMarkBg: '#73e1be',
    hitMarkInk: '#09241e',
    gapBg: 'rgba(69, 46, 12, 0.84)',
    gapBorder: 'rgba(251, 191, 36, 0.46)',
    gapText: '#fef3c7',
    gapMarkBg: '#fbbf24',
    gapMarkInk: '#2c1802',
    badgeBg: 'rgba(219, 255, 126, 0.12)',
    badgeBorder: 'rgba(219, 255, 126, 0.34)',
    badgeText: '#dbff7e',
    divider: 'rgba(115, 225, 190, 0.16)',
    originBg: 'rgba(115, 225, 190, 0.10)',
    originBorder: 'rgba(115, 225, 190, 0.24)'
  },
  light: {
    bgStart: '#f4f8f6',
    bgEnd: '#eaf3ee',
    glowPrimary: 'rgba(0, 96, 76, 0.09)',
    glowSecondary: 'rgba(16, 185, 129, 0.08)',
    grid: 'rgba(9, 62, 53, 0.045)',
    frameBorder: 'rgba(9, 62, 53, 0.14)',
    panelBg: 'rgba(255, 255, 255, 0.92)',
    panelBorder: 'rgba(9, 62, 53, 0.13)',
    subPanelBg: 'rgba(241, 248, 244, 0.90)',
    emblemBg: '#093e35',
    emblemBorder: 'rgba(9, 62, 53, 0.20)',
    emblemDiamond: '#ffd16b',
    emblemChevron: '#ffffff',
    ink: '#093e35',
    dim: '#43645c',
    accent: '#00604c',
    lime: '#093e35',
    amber: '#b45309',
    ringTrack: 'rgba(9, 62, 53, 0.11)',
    ringStart: '#00604c',
    ringEnd: '#10b981',
    statBg: '#e4f2eb',
    statBorder: 'rgba(0, 96, 76, 0.20)',
    statText: '#093e35',
    hitBg: '#ddf4e8',
    hitBorder: 'rgba(8, 89, 66, 0.30)',
    hitText: '#084c39',
    hitMarkBg: '#085942',
    hitMarkInk: '#ffffff',
    gapBg: '#fef4dc',
    gapBorder: 'rgba(217, 119, 6, 0.35)',
    gapText: '#78350f',
    gapMarkBg: '#d97706',
    gapMarkInk: '#ffffff',
    badgeBg: '#e3f2ea',
    badgeBorder: 'rgba(0, 96, 76, 0.22)',
    badgeText: '#00604c',
    divider: 'rgba(9, 62, 53, 0.13)',
    originBg: '#ffffff',
    originBorder: 'rgba(9, 62, 53, 0.18)'
  }
};

function toPersianDigits(input) {
  return String(input).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function faNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '۰';
  try {
    return toPersianDigits(Math.round(num).toLocaleString('fa-IR'));
  } catch {
    return toPersianDigits(Math.round(num));
  }
}

function formatMillionToman(amount) {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (amount >= 1e6) {
    const millions = amount / 1e6;
    let numText;
    if (Number.isInteger(millions)) {
      numText = faNumber(millions);
    } else {
      try {
        numText = toPersianDigits(millions.toLocaleString('fa-IR', { maximumFractionDigits: 1 }));
      } catch {
        numText = toPersianDigits(millions.toFixed(1).replace('.', '٫'));
      }
    }
    return numText + ' میلیون تومان';
  }
  return faNumber(amount) + ' تومان';
}

function stripPii(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/(?:https?:\/\/|www\.)\S+/gi, ' ')
    .replace(/(?:[\w-]+\.)?linkedin\.com\S*/gi, ' ')
    .replace(/[\w.%+-]+@[\w.-]+\.\w+/gi, ' ')
    .replace(/(?:^|\s)@[\w.-]+/g, ' ')
    .replace(/(?:\+?\d[\d\s\-().]{6,}\d|[۰-۹٠-٩][\d۰-۹٠-٩\s\-().]{6,}[۰-۹٠-٩])/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function skillNormKey(skill) {
  return String(skill ?? '')
    .normalize('NFKC')
    .replace(/[\u200c\u200d]/g, ' ')
    .replace(/[ك]/g, 'ک')
    .replace(/[يى]/g, 'ی')
    .replace(/آ/g, 'ا')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function sanitizeSkill(value) {
  const raw = String(value ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!raw || raw.length > 36) return '';
  if (/@|https?:|www\.|linkedin\.com/i.test(raw)) return '';
  if (/(?:\d[ -]?){7,}|[۰-۹٠-٩]{7,}/.test(raw)) return '';
  const cleaned = stripPii(raw);
  if (!cleaned || cleaned.length > 36) return '';
  return cleaned;
}

function expandSkillEntry(entry) {
  if (typeof entry !== 'string') return [];
  return entry
    .split(/\s+یا\s+/)
    .map(sanitizeSkill)
    .filter(Boolean);
}

function sanitizeRoleLabel(value) {
  const cleaned = stripPii(value)
    .replace(/^[\-–—·:،؛\s]+|[\-–—·:،؛\s]+$/g, '')
    .trim();
  if (!cleaned || cleaned.length < 2) return '';
  if (cleaned.length <= 54) return cleaned;
  const sliced = cleaned.slice(0, 54);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 20 ? sliced.slice(0, lastSpace) : sliced).trim();
}

function sanitizeOrigin(origin) {
  const raw = String(origin ?? '').trim();
  if (!raw) return DEFAULT_ORIGIN;
  try {
    const candidate = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase().replace(/^\.+|\.+$/g, '');
    if (!host || host.includes('@') || !host.includes('.')) return DEFAULT_ORIGIN;
    return host;
  } catch {
    const hostOnly = stripPii(raw).replace(/^https?:\/\//i, '').split(/[/?#]/)[0].trim();
    return hostOnly && hostOnly.includes('.') ? hostOnly : DEFAULT_ORIGIN;
  }
}

function sanitizeShareUrl(shareUrl, origin) {
  const fallback = 'https://' + origin;
  if (!shareUrl) return fallback;
  try {
    const u = new URL(String(shareUrl));
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return fallback;
    u.username = '';
    u.password = '';
    return u.toString();
  } catch {
    return fallback;
  }
}

function monthlyMidToman(job) {
  const c = job?.compensation;
  if (!c || !['IRT', 'IRR'].includes(c.currency) || c.period !== 'month') return null;
  const factor = c.currency === 'IRR' ? 10 : 1;
  const mn = Number.isFinite(c.min) && c.min > 0 ? c.min / factor : null;
  const mx = Number.isFinite(c.max) && c.max > 0 ? c.max / factor : null;
  if (mn && mx) return (mn + mx) / 2;
  return mx || mn || null;
}

function isRemoteJob(row) {
  const j = row?.j;
  if (!j && !row) return false;
  const mode = j?.workMode;
  if (mode === 'remote') return true;
  if (mode === 'hybrid' || mode === 'onsite') return false;
  return j?.remote === true || row?.remote === true;
}

function buildShareSummary(rows = [], profile = {}, options = {}) {
  const list = Array.isArray(rows) ? rows.filter(r => r && typeof r === 'object') : [];
  const origin = sanitizeOrigin(options?.origin);
  const matchedJobsCount = list.length;
  const totalJobs = Number.isFinite(options?.totalJobs) && options.totalJobs >= matchedJobsCount
    ? Math.round(options.totalJobs)
    : matchedJobsCount;

  // Determine anonymized role label
  const roleVotes = new Map();
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    const candidate = sanitizeRoleLabel(r?.role?.label || r?.role?.target || '');
    if (!candidate) continue;
    const key = skillNormKey(candidate);
    const weight = (r?.role?.direct ? 3 : 1) + Math.max(0, 1 - i * 0.05);
    const prev = roleVotes.get(key);
    roleVotes.set(key, { label: prev?.label || candidate, weight: (prev?.weight || 0) + weight });
  }
  const topVotedRole = [...roleVotes.values()].sort((a, b) => b.weight - a.weight)[0]?.label || '';
  const profileRole = sanitizeRoleLabel(profile?.role || '');
  const roleLabel = profileRole || topVotedRole || 'فرصت‌های شغلی ایران';

  // Salary & remote aggregate stats
  const pays = [];
  let remoteCount = 0;
  for (const row of list) {
    if (isRemoteJob(row)) remoteCount++;
    const mid = monthlyMidToman(row?.j);
    if (Number.isFinite(mid) && mid > 0) pays.push(mid);
  }
  pays.sort((a, b) => a - b);
  let medianSalaryToman = null;
  if (pays.length) {
    const midIdx = Math.floor(pays.length / 2);
    medianSalaryToman = pays.length % 2 === 1 ? pays[midIdx] : (pays[midIdx - 1] + pays[midIdx]) / 2;
    medianSalaryToman = Math.round(medianSalaryToman);
  }
  const medianSalaryLabel = medianSalaryToman ? formatMillionToman(medianSalaryToman) : null;
  const remotePct = matchedJobsCount > 0 ? Math.round((remoteCount / matchedJobsCount) * 100) : 0;

  // Aggregate market skills and candidate matched skills (PII-free)
  const marketStats = new Map(); // normKey -> { name, jobCount, reqCount, weight }
  const matchedMap = new Map(); // normKey -> { name, hitCount }

  const profileSkills = Array.isArray(profile?.skills)
    ? profile.skills.flatMap(expandSkillEntry)
    : [];
  for (const sk of profileSkills) {
    const key = skillNormKey(sk);
    if (key && !matchedMap.has(key)) matchedMap.set(key, { name: sk, hitCount: 1 });
  }

  const recordMarket = (skill, isRequired, seenJob) => {
    const key = skillNormKey(skill);
    if (!key) return;
    let entry = marketStats.get(key);
    if (!entry) {
      entry = { name: skill, jobCount: 0, reqCount: 0, weight: 0 };
      marketStats.set(key, entry);
    }
    if (!seenJob.has(key)) {
      seenJob.add(key);
      entry.jobCount += 1;
      if (isRequired) entry.reqCount += 1;
      entry.weight += isRequired ? 2 : 1;
    } else if (isRequired) {
      entry.reqCount += 1;
      entry.weight += 1;
    }
  };

  for (const row of list) {
    const j = row?.j || {};
    const seenJob = new Set();

    for (const s of (row.reqHit || []).flatMap(expandSkillEntry)) {
      recordMarket(s, true, seenJob);
      const key = skillNormKey(s);
      const prev = matchedMap.get(key);
      matchedMap.set(key, { name: prev?.name || s, hitCount: (prev?.hitCount || 0) + 2 });
    }
    for (const s of (row.reqGap || []).flatMap(expandSkillEntry)) {
      recordMarket(s, true, seenJob);
    }
    for (const s of (j.requiredSkills || []).flatMap(expandSkillEntry)) {
      recordMarket(s, true, seenJob);
    }
    for (const s of (row.prefHit || []).flatMap(expandSkillEntry)) {
      recordMarket(s, false, seenJob);
      const key = skillNormKey(s);
      const prev = matchedMap.get(key);
      matchedMap.set(key, { name: prev?.name || s, hitCount: (prev?.hitCount || 0) + 1 });
    }
    for (const s of (row.hit || []).flatMap(expandSkillEntry)) {
      recordMarket(s, false, seenJob);
      const key = skillNormKey(s);
      const prev = matchedMap.get(key);
      matchedMap.set(key, { name: prev?.name || s, hitCount: (prev?.hitCount || 0) + 1 });
    }
    for (const s of (row.prefGap || []).flatMap(expandSkillEntry)) {
      recordMarket(s, false, seenJob);
    }
    for (const s of [...(j.preferredSkills || []), ...(j.skills || [])].flatMap(expandSkillEntry)) {
      recordMarket(s, false, seenJob);
    }
  }

  const rankedMarket = [...marketStats.entries()]
    .map(([key, info]) => ({ key, ...info }))
    .sort((a, b) => b.weight - a.weight || b.reqCount - a.reqCount || b.jobCount - a.jobCount);

  const topMarketPool = rankedMarket.slice(0, 12);
  const totalMarketSkills = topMarketPool.length > 0 ? topMarketPool.length : matchedMap.size;
  const matchedInTopMarket = topMarketPool.length > 0
    ? topMarketPool.filter(item => matchedMap.has(item.key)).length
    : 0;
  const matchedCount = topMarketPool.length > 0 ? matchedInTopMarket : matchedMap.size;

  const coveragePct = matchedJobsCount > 0 && totalMarketSkills > 0
    ? Math.max(0, Math.min(100, Math.round((matchedCount / totalMarketSkills) * 100)))
    : 0;

  const matchedSkills = [...matchedMap.entries()]
    .map(([key, info]) => {
      const m = marketStats.get(key);
      return {
        name: m?.name || info.name,
        score: (m ? m.weight * 10 : 0) + info.hitCount
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(item => item.name);

  const nextSkills = rankedMarket
    .filter(item => !matchedMap.has(item.key))
    .slice(0, 3)
    .map(item => ({
      name: item.name,
      count: item.jobCount,
      pct: matchedJobsCount > 0 ? Math.min(100, Math.round((item.jobCount / matchedJobsCount) * 100)) : 0
    }));

  return {
    roleLabel,
    matchedJobsCount,
    totalJobs,
    matchedSkills,
    allMatchedCount: matchedMap.size,
    matchedCount,
    totalMarketSkills,
    coveragePct,
    nextSkills,
    medianSalaryToman,
    medianSalaryLabel,
    salarySampleCount: pays.length,
    remoteCount,
    remotePct,
    origin,
    brand: 'کارچین',
    generatedAt: new Date().toISOString().slice(0, 10)
  };
}

function setCanvasDirection(ctx, dir) {
  try {
    ctx.direction = dir;
  } catch {}
}

function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function fillRoundRect(ctx, x, y, width, height, radius, fillStyle, strokeStyle = null, lineWidth = 1) {
  roundRectPath(ctx, x, y, width, height, radius);
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function measureTextWidth(ctx, text) {
  const m = ctx.measureText(String(text || ''));
  return Number.isFinite(m?.width) ? m.width : String(text || '').length * 10;
}

function fitTextSingleLine(ctx, text, maxWidth) {
  const str = String(text || '').trim();
  if (!str) return '';
  if (measureTextWidth(ctx, str) <= maxWidth) return str;
  let end = str.length;
  while (end > 3 && measureTextWidth(ctx, str.slice(0, end) + '…') > maxWidth) {
    end -= 1;
  }
  return str.slice(0, Math.max(1, end)).trim() + '…';
}

function hasRtlChars(text) {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(String(text || ''));
}

function drawEmblem(ctx, x, y, size, palette) {
  fillRoundRect(ctx, x, y, size, size, size * 0.28, palette.emblemBg, palette.emblemBorder, 1.5);
  const scale = size / 42;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Top gold/lime diamond
  ctx.beginPath();
  ctx.moveTo(8, 17);
  ctx.lineTo(21, 9);
  ctx.lineTo(34, 17);
  ctx.lineTo(21, 25);
  ctx.closePath();
  ctx.fillStyle = palette.emblemDiamond;
  ctx.fill();

  // Lower crisp chevron
  ctx.beginPath();
  ctx.moveTo(8, 24);
  ctx.lineTo(21, 32);
  ctx.lineTo(34, 24);
  ctx.strokeStyle = palette.emblemChevron;
  ctx.lineWidth = 3.3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawPill(ctx, opts) {
  const {
    rightX, y, height, label, badgeText,
    bg, border, textColor, badgeBg, badgeColor,
    font, badgeFont
  } = opts;

  ctx.font = font;
  const labelDir = hasRtlChars(label) ? 'rtl' : 'ltr';
  const labelW = measureTextWidth(ctx, label);
  const hasBadge = Boolean(badgeText);
  const badgeRadius = hasBadge ? 10 : 0;
  const padRight = hasBadge ? 8 : 14;
  const padLeft = 14;
  const gap = hasBadge ? 8 : 0;
  const pillW = Math.ceil(padRight + (hasBadge ? badgeRadius * 2 + gap : 0) + labelW + padLeft);
  const pillX = rightX - pillW;

  fillRoundRect(ctx, pillX, y, pillW, height, height / 2, bg, border, 1.25);

  if (hasBadge) {
    const cx = pillX + pillW - padRight - badgeRadius;
    const cy = y + height / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, badgeRadius, 0, Math.PI * 2);
    ctx.fillStyle = badgeBg;
    ctx.fill();

    ctx.font = badgeFont || '700 13px ' + FONT_STACK;
    ctx.fillStyle = badgeColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    setCanvasDirection(ctx, 'ltr');
    ctx.fillText(badgeText, cx, cy + 0.5);
  }

  ctx.font = font;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setCanvasDirection(ctx, labelDir);
  ctx.fillText(label, pillX + padLeft, y + height / 2 + 0.5);

  return pillX;
}

function drawSkillWrap(ctx, items, config) {
  const {
    rightX, minX, startY, rowHeight, rowGap, pillGap, maxRows,
    bg, border, textColor, badgeBg, badgeColor, badgeText, font
  } = config;

  let cursorRight = rightX;
  let cursorY = startY;
  let rowIndex = 0;

  for (const item of items) {
    const text = typeof item === 'string' ? item : item.label;
    if (!text) continue;
    ctx.font = font;
    const estW = 48 + measureTextWidth(ctx, text);
    if (cursorRight - estW < minX && cursorRight < rightX) {
      rowIndex += 1;
      if (rowIndex >= maxRows) break;
      cursorRight = rightX;
      cursorY += rowHeight + rowGap;
    }
    const maxPillTextW = Math.max(80, cursorRight - minX - 52);
    const fitted = fitTextSingleLine(ctx, text, maxPillTextW);
    const nextRight = drawPill(ctx, {
      rightX: cursorRight,
      y: cursorY,
      height: rowHeight,
      label: fitted,
      badgeText,
      bg,
      border,
      textColor,
      badgeBg,
      badgeColor,
      font
    });
    cursorRight = nextRight - pillGap;
  }
}

function renderShareCard(canvas, summary, theme = 'dark') {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('A valid Canvas element is required');
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D Canvas rendering context');
  }

  const data = summary && typeof summary === 'object' && 'roleLabel' in summary
    ? summary
    : buildShareSummary();
  const palette = theme === 'light' ? THEMES.light : THEMES.dark;

  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;

  // 1. Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  bgGrad.addColorStop(0, palette.bgStart);
  bgGrad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle ambient glows
  const glow1 = ctx.createRadialGradient(1040, 90, 20, 1040, 90, 420);
  glow1.addColorStop(0, palette.glowPrimary);
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const glow2 = ctx.createRadialGradient(180, 540, 10, 180, 540, 380);
  glow2.addColorStop(0, palette.glowSecondary);
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle architectural grid
  ctx.save();
  ctx.strokeStyle = palette.grid;
  ctx.lineWidth = 1;
  for (let gx = 40; gx < CARD_WIDTH; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx + 0.5, 0);
    ctx.lineTo(gx + 0.5, CARD_HEIGHT);
    ctx.stroke();
  }
  for (let gy = 40; gy < CARD_HEIGHT; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(CARD_WIDTH, gy + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Outer card frame
  fillRoundRect(ctx, 20, 20, CARD_WIDTH - 40, CARD_HEIGHT - 40, 26, null, palette.frameBorder, 1.5);

  // 2. Top Brand Header
  const rightMargin = 1144;
  const leftMargin = 56;
  drawEmblem(ctx, rightMargin - 46, 46, 46, palette);

  setCanvasDirection(ctx, 'rtl');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = '800 25px ' + FONT_STACK;
  ctx.fillStyle = palette.ink;
  ctx.fillText('کارچین', rightMargin - 60, 44);

  ctx.font = '500 13px ' + FONT_STACK;
  ctx.fillStyle = palette.dim;
  ctx.fillText('تحلیل هوشمند بازار کار ایران', rightMargin - 60, 74);

  // Privacy-safe top-left badge
  drawPill(ctx, {
    rightX: leftMargin + 266,
    y: 52,
    height: 34,
    label: 'آمار ناشناس بازار · بدون دادهٔ شخصی',
    badgeText: '●',
    bg: palette.badgeBg,
    border: palette.badgeBorder,
    textColor: palette.badgeText,
    badgeBg: 'transparent',
    badgeColor: palette.accent,
    font: '600 13px ' + FONT_STACK,
    badgeFont: '700 10px ' + FONT_STACK
  });

  // 3. Left Column: Circular Coverage Ring Card + Median Salary Card
  const leftColX = leftMargin;
  const leftColW = 280;
  const ringCardY = 122;
  const ringCardH = 264;
  fillRoundRect(ctx, leftColX, ringCardY, leftColW, ringCardH, 22, palette.panelBg, palette.panelBorder, 1.5);

  const cx = leftColX + leftColW / 2;
  const cy = ringCardY + 106;
  const radius = 68;
  const pct = Math.max(0, Math.min(100, Number(data.coveragePct) || 0));

  // Track ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = palette.ringTrack;
  ctx.lineWidth = 14;
  ctx.stroke();

  // Progress arc
  if (pct > 0) {
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + (pct / 100) * Math.PI * 2;
    const ringGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    ringGrad.addColorStop(0, palette.ringStart);
    ringGrad.addColorStop(1, palette.ringEnd);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Center percentage & subtext
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setCanvasDirection(ctx, 'rtl');
  ctx.font = '900 34px ' + FONT_STACK;
  ctx.fillStyle = palette.ink;
  ctx.fillText(faNumber(pct) + '٪', cx, cy - 8);

  ctx.font = '600 13px ' + FONT_STACK;
  ctx.fillStyle = palette.dim;
  ctx.fillText('پوشش مهارت‌ها', cx, cy + 24);

  // Skill ratio below ring
  ctx.font = '700 16px ' + FONT_STACK;
  ctx.fillStyle = palette.ink;
  const ratioText = data.totalMarketSkills > 0
    ? faNumber(data.matchedCount) + ' از ' + faNumber(data.totalMarketSkills) + ' مهارت پرتقاضا'
    : 'تحلیل مهارت‌های بازار';
  ctx.fillText(ratioText, cx, ringCardY + 206);

  ctx.font = '400 12.5px ' + FONT_STACK;
  ctx.fillStyle = palette.dim;
  ctx.fillText('نسبت تطابق با آگهی‌های فعال', cx, ringCardY + 234);

  // Salary / Market Highlight Card below ring
  const payCardY = 402;
  const payCardH = 124;
  fillRoundRect(ctx, leftColX, payCardY, leftColW, payCardH, 22, palette.panelBg, palette.panelBorder, 1.5);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setCanvasDirection(ctx, 'rtl');
  if (data.medianSalaryLabel) {
    ctx.font = '600 13px ' + FONT_STACK;
    ctx.fillStyle = palette.dim;
    ctx.fillText('میانهٔ حقوق ماهانه در بازار', cx, payCardY + 30);

    ctx.font = '800 24px ' + FONT_STACK;
    ctx.fillStyle = theme === 'light' ? palette.accent : palette.lime;
    ctx.fillText(fitTextSingleLine(ctx, data.medianSalaryLabel, leftColW - 28), cx, payCardY + 66);

    ctx.font = '400 12px ' + FONT_STACK;
    ctx.fillStyle = palette.dim;
    ctx.fillText('برآورد از ' + faNumber(data.salarySampleCount) + ' آگهی با حقوق شفاف', cx, payCardY + 98);
  } else {
    ctx.font = '600 13px ' + FONT_STACK;
    ctx.fillStyle = palette.dim;
    ctx.fillText('وضعیت دورکاری این نقش', cx, payCardY + 30);

    ctx.font = '800 26px ' + FONT_STACK;
    ctx.fillStyle = palette.accent;
    ctx.fillText(faNumber(data.remotePct) + '٪ دورکاری', cx, payCardY + 66);

    ctx.font = '400 12px ' + FONT_STACK;
    ctx.fillStyle = palette.dim;
    ctx.fillText('در میان ' + faNumber(data.matchedJobsCount) + ' آگهی هم‌راستا', cx, payCardY + 98);
  }

  // 4. Right Column: Role Headline + Snapshot Pills + Skills Panels
  const rightColMinX = leftColX + leftColW + 28; // 364
  const rightColW = rightMargin - rightColMinX;   // 780

  setCanvasDirection(ctx, 'rtl');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = '700 14.5px ' + FONT_STACK;
  ctx.fillStyle = palette.accent;
  ctx.fillText('نقش هدف در بازار کار ایران', rightMargin, 122);

  // Adaptive headline size so bilingual role titles stay crisp
  let titleSize = 38;
  ctx.font = '900 ' + titleSize + 'px ' + FONT_STACK;
  if (measureTextWidth(ctx, data.roleLabel) > rightColW) {
    titleSize = 31;
    ctx.font = '900 ' + titleSize + 'px ' + FONT_STACK;
  }
  const roleDisplay = fitTextSingleLine(ctx, data.roleLabel, rightColW);
  setCanvasDirection(ctx, hasRtlChars(roleDisplay) ? 'rtl' : 'ltr');
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.ink;
  ctx.fillText(roleDisplay, rightMargin, titleSize === 38 ? 148 : 152);

  // Market snapshot pills row
  const snapshotPills = [
    faNumber(data.matchedJobsCount) + ' آگهی فعال',
    faNumber(data.remotePct) + '٪ دورکاری'
  ];
  if (data.medianSalaryLabel) {
    snapshotPills.push('میانهٔ حقوق: ' + data.medianSalaryLabel);
  } else if (data.totalJobs > data.matchedJobsCount) {
    snapshotPills.push('از کل ' + faNumber(data.totalJobs) + ' آگهی');
  }

  let snapRight = rightMargin;
  for (const label of snapshotPills) {
    ctx.font = '600 13.5px ' + FONT_STACK;
    const estW = 30 + measureTextWidth(ctx, label);
    if (snapRight - estW < rightColMinX) break;
    snapRight = drawPill(ctx, {
      rightX: snapRight,
      y: 208,
      height: 34,
      label,
      badgeText: '',
      bg: palette.statBg,
      border: palette.statBorder,
      textColor: palette.statText,
      font: '600 13.5px ' + FONT_STACK
    }) - 10;
  }

  // Skills Panel 1: Matched Skills (Green ✓ pills)
  const matchedBoxY = 262;
  const matchedBoxH = 126;
  fillRoundRect(ctx, rightColMinX, matchedBoxY, rightColW, matchedBoxH, 20, palette.panelBg, palette.panelBorder, 1.5);

  setCanvasDirection(ctx, 'rtl');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = '700 14px ' + FONT_STACK;
  ctx.fillStyle = palette.accent;
  ctx.fillText('مهارت‌های منطبق با نیاز بازار', rightMargin - 20, matchedBoxY + 16);

  const matchedItems = (data.matchedSkills || []).slice(0, 6);
  if (matchedItems.length > 0) {
    drawSkillWrap(ctx, matchedItems, {
      rightX: rightMargin - 20,
      minX: rightColMinX + 20,
      startY: matchedBoxY + 46,
      rowHeight: 34,
      rowGap: 8,
      pillGap: 8,
      maxRows: 2,
      bg: palette.hitBg,
      border: palette.hitBorder,
      textColor: palette.hitText,
      badgeBg: palette.hitMarkBg,
      badgeColor: palette.hitMarkInk,
      badgeText: '✓',
      font: '600 13.5px ' + FONT_STACK
    });
  } else {
    ctx.font = '500 14px ' + FONT_STACK;
    ctx.fillStyle = palette.dim;
    ctx.fillText('تطابق بر پایهٔ عنوان شغلی و دامنهٔ فعالیت ثبت شده است.', rightMargin - 20, matchedBoxY + 56);
  }

  // Skills Panel 2: Highest-impact missing/next skills (Amber + pills)
  const nextBoxY = 402;
  const nextBoxH = 124;
  fillRoundRect(ctx, rightColMinX, nextBoxY, rightColW, nextBoxH, 20, palette.subPanelBg, palette.panelBorder, 1.5);

  setCanvasDirection(ctx, 'rtl');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = '700 14px ' + FONT_STACK;
  ctx.fillStyle = palette.amber;
  ctx.fillText('مهارت‌های پربازده بعدی در بازار ایران', rightMargin - 20, nextBoxY + 16);

  const nextItems = (data.nextSkills || []).slice(0, 3).map(item =>
    item.pct > 0 ? item.name + ' · ' + faNumber(item.pct) + '٪' : item.name
  );
  if (nextItems.length > 0) {
    drawSkillWrap(ctx, nextItems, {
      rightX: rightMargin - 20,
      minX: rightColMinX + 20,
      startY: nextBoxY + 48,
      rowHeight: 36,
      rowGap: 8,
      pillGap: 10,
      maxRows: 2,
      bg: palette.gapBg,
      border: palette.gapBorder,
      textColor: palette.gapText,
      badgeBg: palette.gapMarkBg,
      badgeColor: palette.gapMarkInk,
      badgeText: '+',
      font: '600 13.5px ' + FONT_STACK
    });
  } else {
    ctx.font = '500 14px ' + FONT_STACK;
    ctx.fillStyle = palette.accent;
    ctx.fillText('پوشش کامل مهارت‌های کلیدی پرتقاضا در این فرصت‌ها ✓', rightMargin - 20, nextBoxY + 56);
  }

  // 5. Footer Bar
  ctx.beginPath();
  ctx.moveTo(leftMargin, 548.5);
  ctx.lineTo(rightMargin, 548.5);
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1;
  ctx.stroke();

  setCanvasDirection(ctx, 'rtl');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '700 15px ' + FONT_STACK;
  ctx.fillStyle = palette.ink;
  ctx.fillText('تحلیل بازار کار ایران · کارچین', rightMargin, 576);

  // Domain pill on left
  ctx.font = '600 13.5px ' + FONT_STACK;
  const originLabel = data.origin || DEFAULT_ORIGIN;
  const originW = Math.min(360, measureTextWidth(ctx, originLabel) + 28);
  fillRoundRect(ctx, leftMargin, 560, originW, 32, 16, palette.originBg, palette.originBorder, 1.2);
  setCanvasDirection(ctx, 'ltr');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.accent;
  ctx.fillText(fitTextSingleLine(ctx, originLabel, originW - 20), leftMargin + originW / 2, 576.5);

  return canvas;
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || '').split(',');
  if (parts.length < 2) throw new Error('Canvas PNG export unavailable');
  const mimeMatch = parts[0].match(/:([^;]+);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const bin = atob(parts[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function waitForCardFont() {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('700 24px Vazirmatn'),
        document.fonts.load('900 38px Vazirmatn')
      ]),
      new Promise(resolve => setTimeout(resolve, 450))
    ]);
  } catch {}
}

async function shareCardBlob(summary, theme = 'dark') {
  await waitForCardFont();

  let canvas = null;
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    canvas = document.createElement('canvas');
  } else if (typeof OffscreenCanvas !== 'undefined') {
    canvas = new OffscreenCanvas(CARD_WIDTH, CARD_HEIGHT);
  }
  if (!canvas) {
    throw new Error('Canvas is not available in this environment');
  }

  renderShareCard(canvas, summary, theme);

  if (typeof canvas.convertToBlob === 'function') {
    return await canvas.convertToBlob({ type: 'image/png' });
  }

  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise(resolve => {
      try {
        canvas.toBlob(result => resolve(result || null), 'image/png');
      } catch {
        resolve(null);
      }
    });
    if (blob) return blob;
  }

  if (typeof canvas.toDataURL === 'function') {
    return dataUrlToBlob(canvas.toDataURL('image/png'));
  }

  throw new Error('Canvas export to PNG Blob is not supported');
}

function shareCardLinks(summary, shareUrl = '') {
  const data = summary && typeof summary === 'object' && 'roleLabel' in summary
    ? summary
    : buildShareSummary();
  const origin = sanitizeOrigin(data.origin);
  const targetUrl = sanitizeShareUrl(shareUrl, origin);

  const metrics = [
    faNumber(data.matchedJobsCount) + ' فرصت فعال',
    faNumber(data.coveragePct) + '٪ پوشش مهارت‌های کلیدی'
  ];
  if (data.remotePct > 0) metrics.push(faNumber(data.remotePct) + '٪ دورکاری');
  if (data.medianSalaryLabel) metrics.push('میانهٔ حقوق ' + data.medianSalaryLabel);

  const nextNames = (data.nextSkills || []).slice(0, 2).map(s => s.name).filter(Boolean);
  const lines = [
    'تحلیل بازار کار «' + data.roleLabel + '» در کارچین:',
    metrics.join(' · ')
  ];
  if (nextNames.length) {
    lines.push('مهارت‌های پربازده بعدی: ' + nextNames.join('، '));
  }
  lines.push('رزومه‌ات را محلی و بدون ثبت‌نام در مرورگر بسنج #کارچین');

  let text = lines.join('\n');
  if (text.length > 248) {
    const compactLines = [
      'بازار کار «' + data.roleLabel + '» در کارچین:',
      metrics.slice(0, 3).join(' · '),
      '#کارچین'
    ];
    text = compactLines.join('\n');
  }

  return {
    x: 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(targetUrl),
    linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(targetUrl),
    telegram: 'https://t.me/share/url?url=' + encodeURIComponent(targetUrl) + '&text=' + encodeURIComponent(text),
    text
  };
}

export { buildShareSummary, renderShareCard, shareCardBlob, shareCardLinks }
