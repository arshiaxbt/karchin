// Browser-only resume parsing. Never resolve document URLs, follow relationships,
// execute embedded content, or send the selected file outside this browser.
const resumeReader = (() => {
  const maxBytes = 10 * 1024 * 1024;
  const maxChars = 200000;
  const messages = {
    empty: 'فایل خالی است؛ متن رزومه را وارد کن.',
    unsupported: 'فقط PDF، DOCX، TXT، MD، CSV یا ZIP.',
    damaged: 'ساختار فایل خراب است؛ نسخهٔ تازه بده.',
    encrypted: 'PDF رمز دارد؛ رمز را وارد کن.',
    password_wrong: 'رمز PDF درست نبود؛ دوباره امتحان کن.',
    archive_locked: 'فایل رمز دارد؛ نسخهٔ بدون رمز بده.',
    archive: 'آرشیو ZIP معتبر نیست یا سابقه ندارد.',
    csv: 'ستون‌های سابقه یا مهارت در CSV نیست.',
    html: 'این فایل صفحهٔ وب است، نه رزومه.',
    offline: 'ابزار PDF بارگیری نشد؛ دوباره تلاش کن.',
    too_large: 'حجم فایل بیش از ۱۰ مگابایت است.',
    too_long: 'متن یا ساختار فایل بیش‌ازحد بزرگ است.',
    pages: 'حداکثر ۴۰ صفحه پشتیبانی می‌شود.',
    encoding: 'فایل متنی با UTF-8 خوانده نشد.',
    scanned: 'متن انتخاب‌پذیر ندارد؛ احتمالاً تصویری است.',
    ocr_unavailable: 'تشخیص متن روی این دستگاه نیست.',
    ocr_failed: 'تشخیص متن کافی نبود؛ متن را بچسبان.',
    browser: 'مرورگر این فشرده‌سازی را پشتیبانی نمی‌کند.',
    cancelled: 'خواندن فایل متوقف شد.'
  };
  const fail = (code, canOCR = false) => {
    throw Object.assign(new Error(messages[code]), { code, canOCR });
  };
  const check = signal => { if (signal?.aborted) fail('cancelled'); };
  const arabic = /[\u0621-\u064a\u066e-\u06d3\ufb50-\ufdff\ufe70-\ufefc]/u;
  const normalize = text => text.normalize('NFKC').replace(/[يكى]/g, x => x === 'ك' ? 'ک' : 'ی')
    .replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n').trim();

  function decode(bytes, code = 'encoding') {
    let encoding = 'utf-8';
    if (bytes[0] === 255 && bytes[1] === 254) encoding = 'utf-16le';
    if (bytes[0] === 254 && bytes[1] === 255) encoding = 'utf-16be';
    try { return new TextDecoder(encoding, { fatal: true }).decode(bytes); }
    catch { fail(code); }
  }

  function checksum(bytes) {
    let crc = -1;
    for (const byte of bytes) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (~crc) >>> 0;
  }

  // Only accept the two career-related LinkedIn schemas. Never concatenate the
  // archive, parse arbitrary profile fields or import connections/messages.
  function fields(source) {
    if (source.length > 1500000 || source.includes('\0')) fail('csv');
    let headerQuoted = false, tabs = 0, semis = 0, commas = 0;
    for (let i = 0; i < source.length; i++) {
      const ch = source[i];
      if (ch === '"') {
        if (headerQuoted && source[i + 1] === '"') i++;
        else headerQuoted = !headerQuoted;
      } else if (!headerQuoted) {
        if (ch === '\n' || ch === '\r') break;
        if (ch === '\t') tabs++;
        else if (ch === ';') semis++;
        else if (ch === ',') commas++;
      }
    }
    const sep = tabs > 0 && tabs >= semis && tabs >= commas ? '\t' : semis > commas ? ';' : ',';
    let row = [], cell = '', quoted = false;
    const records = [];
    for (let i = 0; i <= source.length; i++) {
      const ch = source[i] ?? '\n';
      if (ch === '"') {
        if (quoted && source[i + 1] === '"') { cell += '"'; i++; }
        else if (quoted || !cell.trim()) quoted = !quoted;
        else cell += ch;
      } else if (!quoted && (ch === sep || ch === '\n' || ch === '\r')) {
        row.push(cell.trim());
        cell = '';
        if (row.length > 64) fail('csv');
        if (ch !== sep) {
          if (row.some(Boolean)) records.push(row);
          row = [];
          if (records.length > 2501) fail('too_long');
        }
      } else cell += ch;
      if (cell.length > 80000) fail('too_long');
    }
    if (quoted || !records.length) fail('csv');
    return records;
  }

  function importHistory(files, warnings) {
    // Never import profile/contact data as CV content. Known owner URL fields
    // are used transiently only to reject a conflicting local association.
    const positions = [], skillSet = new Set(), ownerLinks = new Set();
    for (const [fileName, source] of files) {
      const [header, ...rows] = fields(source);
      const keys = header.map(k => k.trim().toLowerCase());
      const column = names => keys.findIndex(k => names.includes(k));
      const profileURL = column(['public profile url','linkedin profile url','profile url','public profile link','linkedin url','profile vanity url']);
      if (profileURL >= 0) {
        for (const row of rows) {
          const v = row[profileURL]?.trim();
          if (v) ownerLinks.add(v.slice(0, 1501));
          if (ownerLinks.size > 1) break;
        }
      }
      if (/^profile\.csv$/i.test(fileName)) continue;
      const title = column(['title', 'job title', 'position', 'عنوان شغلی']);
      const company = column(['company name', 'company', 'نام شرکت']);
      const start = column(['started on', 'start date', 'تاریخ شروع']);
      const end = column(['finished on', 'end date', 'تاریخ پایان']);
      const skill = column(['skill name', 'skill', 'مهارت']);
      const positionSheet = title >= 0 && company >= 0 && start >= 0;
      const nameOnly = /^skills\.csv$/i.test(fileName) && keys.length === 1 && keys[0] === 'name';
      if (!positionSheet && skill < 0 && !nameOnly) fail('csv');
      for (const row of rows) {
        const value = i => normalize(row[i] || '').replace(/\s+/g, ' ');
        if (positionSheet) {
          if (!value(title)) continue;
          const job = { title: value(title), company: value(company), start: value(start), end: value(end) };
          if (Object.values(job).some(s => s.length > 512)) fail('csv');
          positions.push(job);
        } else {
          const item = value(nameOnly ? 0 : skill);
          if (item.length > 256) fail('csv');
          if (item) skillSet.add(item);
        }
      }
    }
    const skills = [...skillSet];
    if (!positions.length && !skills.length) fail('csv');
    const lines = positions.map(job => [job.title, job.company,
      [job.start, job.end].filter(Boolean).join(' - ')].filter(Boolean).join(' | '));
    if (skills.length) lines.push('مهارت‌ها\n' + skills.join('، '));
    if (!positions.length) warnings.push('فقط مهارت‌ها پیدا شد؛ سمت‌ها را اضافه کن.');
    else if (positions.some(j => !j.start || !j.end))
      warnings.push('بعضی تاریخ‌ها ناقص‌اند؛ بازبینی کن.');
    return { text: lines.join('\n'), linkedin: { positions, skills }, ...(ownerLinks.size ? { ownerLinks: [...ownerLinks] } : {}) };
  }

  // Inspect central-directory metadata first. Only inflate known files, in
  // memory, with an independent output bound and CRC verification.
  async function unpack(bytes, signal, warnings) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = p => view.getUint16(p, true);
    const u32 = p => view.getUint32(p, true);
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
      // Password-protected OOXML is stored in an OLE wrapper, as are old .doc files.
      const marker = 'E\0n\0c\0r\0y\0p\0t\0e\0d\0P\0a\0c\0k\0a\0g\0e';
      if (new TextDecoder('latin1').decode(bytes).includes(marker)) fail('archive_locked');
      fail('unsupported');
    }
    let end = bytes.length - 22;
    const limit = Math.max(0, end - 65535);
    while (end >= limit && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
    if (end < limit || u16(end + 4) || u16(end + 6)) fail('damaged');
    const count = u16(end + 10);
    if (count > 3000) fail('too_long');
    let p = u32(end + 16);
    const directory = p;
    if (p + u32(end + 12) !== end) fail('damaged');
    const entries = new Map();
    const entryName = (offset, len) => new TextDecoder().decode(bytes.subarray(offset, offset + len));
    if (u16(end + 8) !== count) fail('archive');
    for (let i = 0; i < count; i++) {
      check(signal);
      if (p + 46 > end || u32(p) !== 0x02014b50) fail('damaged');
      const next = p + 46 + u16(p + 28) + u16(p + 30) + u16(p + 32);
      if (next > end) fail('damaged');
      const raw = entryName(p + 46, u16(p + 28));
      if (/[\0\\]|^\/|^[a-z]:|(?:^|\/)\.\.?(?:\/|$)/i.test(raw)) fail('archive');
      const docxXml = /^word\/(?:document|(?:header|footer)[^/]*)\.xml$/i.test(raw);
      const key = docxXml ? raw.toLowerCase() : raw.split('/').pop().toLowerCase();
      if (!raw.startsWith('__MACOSX/') && (docxXml || ['skills.csv', 'positions.csv', 'profile.csv'].includes(key))) {
        if (entries.has(key)) fail('archive');
        entries.set(key, { p, raw });
      }
      p = next;
    }
    if (p !== end || !entries.size) fail('archive');
    async function extract({ p, raw }, cap) {
      const method = u16(p + 10), size = u32(p + 24), compressed = u32(p + 20);
      const local = u32(p + 42);
      if (size > cap) fail('too_long');
      if (local + 30 > bytes.length || local + 30 > directory) fail('damaged');
      if (u16(p + 8) & 1 || u16(local + 6) & 1) fail('archive_locked');
      if (u32(local) !== 0x04034b50 || u16(local + 8) !== method ||
          local + 30 + u16(local + 26) > directory ||
          entryName(local + 30, u16(local + 26)) !== raw) fail('damaged');
      const start = local + 30 + u16(local + 26) + u16(local + 28);
      if (start + compressed > directory || ![0, 8].includes(method)) fail('damaged');
      let data = bytes.subarray(start, start + compressed);
      if (method === 8) {
        let inflate;
        try { inflate = new DecompressionStream('deflate-raw'); }
        catch { fail('browser'); }
        const reader = new Blob([data]).stream().pipeThrough(inflate).getReader();
        data = new Uint8Array(size);
        let offset = 0;
        try {
          while (true) {
            check(signal);
            const { value, done } = await reader.read();
            if (done) break;
            if (value.length > size - offset) fail('damaged');
            data.set(value, offset);
            offset += value.length;
          }
        } finally { await reader.cancel().catch(() => {}); }
        if (offset !== size) fail('damaged');
      }
      if (data.length !== size || checksum(data) !== u32(p + 16)) fail('damaged');
      return data;
    }
    if (entries.has('word/document.xml')) {
      let totalLength = 0;
      const parseWordXml = async (entry, rootTag) => {
        const xml = decode(await extract(entry, 6000000), 'damaged');
        if (/<!DOCTYPE|<!ENTITY/i.test(xml)) fail('damaged');
        const doc = new DOMParser().parseFromString(xml, 'application/xml');
        if (doc.querySelector('parsererror') || doc.documentElement.localName !== rootTag) fail('damaged');
        const ns = doc.documentElement.namespaceURI;
        const parts = [];
        const walker = doc.createTreeWalker(doc.documentElement, 1);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (node.namespaceURI !== ns) continue;
          if (node.localName === 't' && node.childElementCount) fail('damaged');
          const value = node.localName === 't' ? node.textContent :
            node.localName === 'tab' ? ' ' : ['br', 'cr', 'p'].includes(node.localName) ? '\n' : '';
          if ((totalLength += value.length) > maxChars + 1) fail('too_long');
          if (value) parts.push(value);
        }
        return { doc, text: parts.join('') };
      };
      const headers = [...entries.keys()].filter(k => /^word\/header[^/]*\.xml$/i.test(k)).sort().slice(0, 20);
      const footers = [...entries.keys()].filter(k => /^word\/footer[^/]*\.xml$/i.test(k)).sort().slice(0, 20);
      const chunks = [];
      for (const hKey of headers) {
        const { text: ht } = await parseWordXml(entries.get(hKey), 'hdr');
        if (ht.trim()) chunks.push(ht.trim());
      }
      const main = await parseWordXml(entries.get('word/document.xml'), 'document');
      if (main.text.trim()) chunks.push(main.text);
      for (const fKey of footers) {
        const { text: ft } = await parseWordXml(entries.get(fKey), 'ftr');
        if (ft.trim()) chunks.push(ft.trim());
      }
      const text = chunks.join('\n');
      if (!text.trim() && main.doc.getElementsByTagNameNS('*', 'drawing').length) fail('scanned');
      return { text, format: 'docx' };
    }
    if (!entries.has('skills.csv') && !entries.has('positions.csv')) fail('archive');
    const files = [];
    for (const [key, info] of entries) files.push([key, decode(await extract(info, 1500000), 'csv')]);
    return { ...importHistory(files, warnings), format: 'zip' };
  }

  // PDF.js already applies bidi ordering *within* each item. Order the items,
  // not their characters, preserving English phrases and dates in LTR runs.
  function renderRow(items) {
    if (!items.length) return '';
    const runs = [];
    for (const item of items) {
      const rtl = arabic.test(item.text) || (item.dir === 'rtl' && !/^\p{Nd}+$/u.test(item.text));
      let run = runs[runs.length - 1];
      if (!run || run.rtl !== rtl) {
        run = { rtl, items: [] };
        runs.push(run);
      }
      run.items.push(item);
    }
    // In mixed text the outer runs on both sides of embedded English usually
    // agree. For a label and a value, favor Arabic if either edge has it.
    // A right-hand bullet and a left-hand Latin product name or number
    // can mask the paragraph direction. Inspect the first letter after it.
    const bullet = /^[•●▪◦‣]$/u.test(items.at(-1).text);
    const lead = bullet && items.findLast(part => /\p{L}/u.test(part.text));
    if (runs[0].rtl || runs.at(-1).rtl || (lead && arabic.test(lead.text))) runs.reverse();
    return runs.map(({ rtl, items: group }) => {
      if (rtl) group.reverse();
      let text = '', previous;
      for (const item of group) {
        if (previous) {
          const gap = rtl ? previous.left - item.right : item.left - previous.right;
          const spaced = rtl ? previous.leading || item.trailing : previous.trailing || item.leading;
          if (spaced || gap > Math.min(previous.em, item.em) * .17) text += ' ';
          // Some PDF producers discard ZWNJ. A disconnected final HEH or final
          // می next to an initial joining form is a common Persian boundary.
          else if ((/\ufeea$/.test(previous.text) || /(?:^|[\s])[\ufee3\u0645]\ufef2$/.test(previous.text)) && /^[\ufb50-\ufdff\ufe70-\ufefc]/.test(item.text)) text += '\u200c';
        }
        text += item.text;
        previous = item;
      }
      return text;
    }).join(' ');
  }

  function layout(items, viewport) {
    const glyphs = [];
    let chars = 0;
    for (const item of items) {
      if (!item.str?.trim()) continue;
      if ((chars += item.str.length) > maxChars || glyphs.length > 50000) fail('too_long');
      const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
      const em = Math.max(1, Math.abs(item.height || item.transform[3] || 10));
      glyphs.push({ text: item.str.trim(), dir: item.dir, left: x,
        right: x + Math.abs(item.width || 0), y, em,
        leading: /^\s/.test(item.str), trailing: /\s$/.test(item.str) });
    }
    glyphs.sort((a, b) => a.y - b.y || a.left - b.left);
    const rows = [];
    for (const glyph of glyphs) {
      let row = rows[rows.length - 1];
      if (!row || glyph.y - row.y > Math.max(1.5, Math.min(glyph.em, row.em) * .32)) {
        row = { y: glyph.y, em: glyph.em, parts: [] };
        rows.push(row);
      }
      row.parts.push(glyph);
    }
    // Detect recurring whitespace gutters using vertical clearance rather than
    // midpoint medians so asymmetric sidebars (like LinkedIn PDFs) stay intact.
    const mid = viewport.width / 2;
    const intervals = [];
    for (const row of rows) {
      row.parts.sort((a, b) => a.left - b.left);
      for (let i = 1; i < row.parts.length; i++) {
        const x = row.parts[i - 1].right, end = row.parts[i].left;
        if (end - x > Math.max(row.em * 1.8, viewport.width * .045) && x < mid * 1.6 && end > mid * .35) {
          intervals.push({ x, end, mid: (x + end) / 2 });
        }
      }
    }
    let cut = null;
    if (intervals.length >= 2) {
      let bestScore = -Infinity, bestCenter = -Infinity;
      for (const iv of intervals) {
        for (const c of [iv.end - 1, iv.mid]) {
          let hits = 0, cross = 0;
          for (const span of intervals) if (span.x < c && span.end > c) hits++;
          for (const row of rows) if (row.parts.some(t => t.left < c && t.right > c)) cross++;
          const score = hits - cross * 2;
          const distCenter = -Math.abs(c - mid);
          if (hits >= 2 && (score > bestScore || (score === bestScore && distCenter > bestCenter))) {
            bestScore = score;
            bestCenter = distCenter;
            cut = c;
          }
        }
      }
      if (bestScore < 1) cut = null;
    }
    const output = [], left = [], right = [];
    let columns = false;
    function flush() {
      if (left.length && right.length) columns = true;
      const rtl = right.some(t => arabic.test(t));
      const linkedinSidebar = !rtl &&
        left.some(t => /^(?:contact|top skills)$/i.test(t.trim())) &&
        right.some(t => /^(?:summary|experience|education|headline)$/i.test(t.trim()));
      for (const list of ((rtl || linkedinSidebar) ? [right, left] : [left, right])) {
        for (const text of list) output.push(text);
        list.length = 0;
      }
    }
    for (const { parts } of rows) {
      const split = cut !== null ? parts.findIndex(t => t.left >= cut) : -1;
      if (cut === null || (split > 0 && parts[split].left - parts[split - 1].right < Math.min(parts[split - 1].em, parts[split].em) * 1.1) ||
          parts.some(t => t.left < cut && t.right > cut)) {
        flush();
        output.push(renderRow(parts));
      } else if (split === -1) left.push(renderRow(parts));
      else if (!split) right.push(renderRow(parts));
      else {
        left.push(renderRow(parts.slice(0, split)));
        right.push(renderRow(parts.slice(split)));
      }
    }
    flush();
    return { text: normalize(output.join('\n')), columns };
  }

  async function recognize(page, detector, signal) {
    const view = page.getViewport({ scale: 1 });
    const scale = Math.min(2, 2300 / Math.max(view.width, view.height));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    try {
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      check(signal);
      const words = await detector.detect(canvas);
      return words.map(word => word.rawValue || '').join('\n');
    } catch { check(signal); fail('ocr_failed'); }
    finally { canvas.width = canvas.height = 0; }
  }

  async function pdfText(bytes, options, progress, warnings) {
    if (!new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF-')) fail('damaged');
    const { signal } = options;
    const canOCR = typeof globalThis.TextDetector === 'function';
    let pdf;
    progress('در حال آماده‌سازی خواندن PDF…');
    try {
      pdf = await import('/assets/pdf.min.mjs');
      pdf.GlobalWorkerOptions.workerSrc = '/assets/pdf.worker.min.mjs';
    } catch { fail('offline'); }
    check(signal);
    const task = pdf.getDocument({ data: bytes, password: options.password || undefined, isEvalSupported: false, enableXfa: false,
      disableFontFace: true, useWorkerFetch: false, maxImageSize: 16000000,
      verbosity: 0, stopAtErrors: false });
    const stop = () => { task.destroy().catch(() => {}); };
    signal?.addEventListener('abort', stop, { once: true });
    try {
      const doc = await task.promise;
      if (doc.numPages > 40) fail('pages');
      const pages = [];
      let missing = 0, blank = 0, scans = 0, columns = false, detector, length = 0;
      for (let n = 1; n <= doc.numPages; n++) {
        check(signal);
        progress('خواندن صفحهٔ ' + n.toLocaleString('fa-IR') + ' از ' + doc.numPages.toLocaleString('fa-IR'));
        let page;
        try {
          page = await doc.getPage(n);
          const content = await page.getTextContent({ disableNormalization: true });
          const result = layout(content.items, page.getViewport({ scale: 1 }));
          columns ||= result.columns;
          let text = result.text;
          if (!/\p{L}/u.test(text)) {
            const ops = await page.getOperatorList();
            if (!ops.fnArray.length) blank++;
            else {
              scans++;
              if (options.ocr === true) {
                if (!canOCR) fail('ocr_unavailable');
                if (!detector) {
                  try { detector = new globalThis.TextDetector(); }
                  catch { fail('ocr_unavailable'); }
                }
                progress('تشخیص متن تصویر، صفحهٔ ' + n.toLocaleString('fa-IR'));
                text = await recognize(page, detector, signal);
              }
            }
          }
          if ((length += text.length) > maxChars) fail('too_long');
          pages.push(text);
        } catch (e) {
          check(signal);
          if (Object.hasOwn(messages, e?.code) || e?.name === 'PasswordException') throw e;
          missing++;
        } finally { page?.cleanup(); }
      }
      const text = pages.join('\n\n');
      if (!/\p{L}/u.test(text)) {
        if (scans && options.ocr === true) fail('ocr_failed');
        if (scans) fail('scanned', canOCR);
        if (missing) fail('damaged');
        fail('empty');
      }
      if (missing) warnings.push('برخی صفحه‌ها خوانده نشدند.');
      if (scans) warnings.push(detector ? 'متن تصویر را بازبینی کن.' : 'بخشی از PDF تصویری است.');
      if (blank) warnings.push('چند صفحه خالی بود.');
      if (columns) warnings.push('چیدمان چندستونی است؛ ترتیب را بازبینی کن.');
      return { text, pages: doc.numPages, canOCR: !!scans && !detector && canOCR };
    } catch (e) {
      check(signal);
      if (Object.hasOwn(messages, e?.code)) throw e;
      if (e?.name === 'PasswordException') fail(options.password ? 'password_wrong' : 'encrypted');
      if (/worker|loading module|dynamic import|fetch/i.test(e?.message || '')) fail('offline');
      fail('damaged');
    } finally {
      signal?.removeEventListener('abort', stop);
      await task.destroy().catch(() => {});
    }
  }

  // A broken PDF ToUnicode map can emit NULs and control glyphs among
  // recoverable words. This is a font mapping problem, not the TXT encoding.
  function recoverPDF(raw, warnings) {
    const controls = /[\u0000-\u0008\u000b\u000e-\u001f\u007f-\u009f]/g;
    const cleaned = raw.replace(controls, ch => ch === '\0' ? '' : ' ');
    if (cleaned !== raw) warnings.push('برخی نویسه‌های PDF ناخوانا بودند؛ بازبینی کن.');
    // Some RTL producers position the combining hamza before a final heh
    // and add a stray quote. Rejoin only this detached glyph sequence.
    let text = normalize(cleaned).replace(/([\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]) +\u0654ه"?/g,'$1ه');
    if (!/\p{L}/u.test(text)) fail('damaged');
    // LinkedIn "Save to PDF" puts Top Skills in a sidebar after Education;
    // normalize standalone headings so skill extraction never skips them.
    if (/^Top Skills$/im.test(text) && /^(?:Contact|Experience|Summary)$/im.test(text)) {
      text = text
        .replace(/^Page\s+\d+\s+of\s+\d+$/gim, '')
        .replace(/^Top Skills$/gim, 'Skills')
        .replace(/^Honors-Awards$/gim, 'Awards')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }
    return text;
  }

  async function read(file, options = {}) {
    if (!file) return { text: '', format: '', warnings: [], confidence: 'high' };
    const hint = /\.([a-z0-9]+)$/i.exec((file.name || '').trim())?.[1].toLowerCase();
    if (!file.size) fail('empty');
    if (file.size > maxBytes) fail('too_large');
    const progress = text => { check(options.signal); options.onProgress?.(text); };
    const warnings = [];
    try {
      progress('در حال خواندن فایل…');
      const bytes = new Uint8Array(await file.arrayBuffer());
      check(options.signal);
      const prefix = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
      const webPage = /^\s*(?:<!doctype\s+html|<html\b|<head\b|<body\b|<script\b)/i;
      const isPDF = prefix.includes('%PDF-');
      let result;
      // A MIME type and filename supplied by a phone's share sheet are only
      // hints. Never try to decode a PDF or a ZIP as plain UTF-8.
      if (/^PK(?:\x03\x04|\x05\x06)|^\xd0\xcf\x11\xe0/.test(prefix)) {
        result = await unpack(bytes, options.signal, warnings);
      } else if (webPage.test(prefix)) fail('html');
      else if (isPDF) {
        result = { ...await pdfText(bytes, options, progress, warnings), format: 'pdf' };
      } else {
        if (hint === 'docx' || hint === 'zip') fail('damaged');
        if (bytes.length > (hint === 'csv' ? 1500000 : maxChars * 4 + 4))
          fail(hint === 'pdf' ? 'damaged' : 'too_long');
        const binaryHint = hint === 'pdf' || file.type === 'application/pdf';
        const csv = hint === 'csv' || file.type === 'text/csv';
        const isMd = hint === 'md' || hint === 'markdown' || file.type === 'text/markdown';
        const plain = isMd || hint === 'txt' || file.type === 'text/plain';
        if (!csv && !binaryHint && !plain && hint) fail('unsupported');
        const raw = decode(bytes, binaryHint ? 'damaged' : csv ? 'csv' : plain ? 'encoding' : 'unsupported');
        if (webPage.test(raw)) fail('html');
        if (/[\u0000-\u0008\u000b\u000e-\u001f]/.test(raw))
          fail(binaryHint ? 'damaged' : csv ? 'csv' : plain ? 'encoding' : 'unsupported');
        if (csv) {
          result = { ...importHistory([[file.name || '', raw]], warnings), format: 'csv' };
        } else {
          if (binaryHint && (!/\p{L}{2,}\s+\p{L}{2,}/u.test(raw) || raw.trim().length < 12)) fail('damaged');
          if (binaryHint) warnings.push('فایل متن ساده بود، نه PDF.');
          result = { text: raw, format: isMd ? 'md' : 'txt' };
        }
      }
      check(options.signal);
      const { format } = result;
      if (result.text.length > maxChars + 100) fail('too_long');
      const text = format === 'pdf' ? recoverPDF(result.text, warnings) : normalize(result.text);
      if (!text) fail('empty');
      if (text.length > maxChars) fail('too_long');
      const letters = text.match(/\p{L}/gu)?.length || 0;
      const pieces = text.split(/\s+/);
      const fragments = pieces.filter(word => word.length === 1 && arabic.test(word)).length;
      if (letters < 24 || pieces.length < 5)
        warnings.push('متن کوتاه است؛ سمت و مهارت را بازبینی کن.');
      if ((fragments >= 4 && fragments > pieces.length / 4) || /[\ufffd\ue000-\uf8ff]/.test(text))
        warnings.push('برخی حروف جدا یا ناخوانا هستند.');
      return { ...result, text, format, warnings, confidence: warnings.length ? 'low' : 'high' };
    } catch (e) {
      check(options.signal);
      if (Object.hasOwn(messages, e?.code)) throw e;
      fail('damaged');
    }
  }
  return { read, layout, recoverPDF };
})();

async function readResume(file, options = {}) {
  return resumeReader.read(file, options);
}

export { readResume, resumeReader }
