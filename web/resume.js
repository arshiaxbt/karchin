// Browser-only resume parsing. Never resolve document URLs, follow relationships,
// execute embedded content, or send the selected file outside this browser.
const resumeReader = (() => {
  const maxBytes = 10 * 1024 * 1024;
  const maxChars = 200000;
  const messages = {
    empty: 'فایل خالی است. نسخه‌ای با متن انتخاب کن یا متن رزومه را بچسبان.',
    unsupported: 'یکی از فایل‌های PDF، DOCX یا TXT را انتخاب کن.',
    damaged: 'ساختار فایل خوانده نشد. یک نسخهٔ تازه ذخیره کن یا متن را بچسبان.',
    encrypted: 'فایل رمز دارد. نسخهٔ بدون رمز را انتخاب کن یا متن را بچسبان.',
    offline: 'ابزار خواندن PDF بارگیری نشد. اتصال را بررسی کن و دوباره تلاش کن یا متن را بچسبان.',
    too_large: 'حجم فایل باید حداکثر ۱۰ مگابایت باشد. فایل کوچک‌تری انتخاب کن.',
    too_long: 'متن یا ساختار فایل بیش از حد بزرگ است. بخش‌های اصلی را در فایل کوتاه‌تری ذخیره کن.',
    pages: 'حداکثر ۴۰ صفحه از رزومه را در فایل جداگانه ذخیره کن.',
    encoding: 'کدگذاری متن خوانده نشد. فایل را با UTF-8 ذخیره کن یا متن را بچسبان.',
    scanned: 'متن قابل انتخابی پیدا نشد. اگر فایل تصویری است، متن را از نسخهٔ اصلی بچسبان.',
    ocr_unavailable: 'تشخیص متن روی این دستگاه در دسترس نیست. متن را از نسخهٔ اصلی بچسبان.',
    ocr_failed: 'تشخیص متن تصویر کافی نبود. متن رزومه را وارد کن یا نسخهٔ متنی بده.',
    browser: 'مرورگر این نوع فشرده‌سازی را پشتیبانی نمی‌کند. فایل را به TXT تبدیل کن یا متن را بچسبان.',
    cancelled: 'خواندن فایل متوقف شد.'
  };
  const fail = (code, canOCR = false) => {
    throw Object.assign(new Error(messages[code]), { code, canOCR });
  };
  const check = signal => { if (signal?.aborted) fail('cancelled'); };
  const arabic = /[\u0621-\u064a\u066e-\u06d3\ufb50-\ufdff\ufe70-\ufefc]/u;
  const normalize = text => text.normalize('NFKC').replace(/[يك]/g, x => x === 'ي' ? 'ی' : 'ک')
    .replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n').trim();

  function decode(bytes) {
    let encoding = 'utf-8';
    if (bytes[0] === 255 && bytes[1] === 254) encoding = 'utf-16le';
    if (bytes[0] === 254 && bytes[1] === 255) encoding = 'utf-16be';
    try { return new TextDecoder(encoding, { fatal: true }).decode(bytes); }
    catch { fail('encoding'); }
  }

  function checksum(bytes) {
    let crc = -1;
    for (const byte of bytes) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (~crc) >>> 0;
  }

  // Only the main Word story is read. Never unpack the archive as files.
  async function docx(bytes, signal) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = p => view.getUint16(p, true);
    const u32 = p => view.getUint32(p, true);
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
      // Password-protected OOXML is stored in an OLE wrapper, as are old .doc files.
      const marker = 'E\0n\0c\0r\0y\0p\0t\0e\0d\0P\0a\0c\0k\0a\0g\0e';
      if (new TextDecoder('latin1').decode(bytes).includes(marker)) fail('encrypted');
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
    const name = 'word/document.xml';
    const isMain = (offset, length) => length === name.length &&
      name === new TextDecoder().decode(bytes.subarray(offset, offset + length));
    for (let i = 0; i < count; i++) {
      if (p + 46 > end || u32(p) !== 0x02014b50) fail('damaged');
      const next = p + 46 + u16(p + 28) + u16(p + 30) + u16(p + 32);
      if (next > end) fail('damaged');
      if (!isMain(p + 46, u16(p + 28))) { p = next; continue; }
      const method = u16(p + 10), size = u32(p + 24), compressed = u32(p + 20);
      const local = u32(p + 42);
      if (size > 6000000) fail('too_long');
      if (u16(p + 8) & 1 || u16(local + 6) & 1) fail('encrypted');
      if (u32(local) !== 0x04034b50 || u16(local + 8) !== method ||
          !isMain(local + 30, u16(local + 26))) fail('damaged');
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
      const xml = decode(data);
      if (/<!DOCTYPE|<!ENTITY/i.test(xml)) fail('damaged');
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'document') fail('damaged');
      const ns = doc.documentElement.namespaceURI;
      const parts = [];
      let length = 0;
      const walker = doc.createTreeWalker(doc.documentElement, 1);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.namespaceURI !== ns) continue;
        if (node.localName === 't' && node.childElementCount) fail('damaged');
        const value = node.localName === 't' ? node.textContent :
          node.localName === 'tab' ? ' ' : ['br', 'cr', 'p'].includes(node.localName) ? '\n' : '';
        if ((length += value.length) > maxChars + 1) fail('too_long');
        if (value) parts.push(value);
      }
      const text = parts.join('');
      if (!text.trim() && doc.getElementsByTagNameNS('*', 'drawing').length) fail('scanned');
      return text;
    }
    fail('damaged');
  }

  // PDF.js already applies bidi ordering *within* each item. Order the items,
  // not their characters, preserving English phrases and dates in LTR runs.
  function renderRow(items) {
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
    if (runs[0].rtl || runs[runs.length - 1].rtl) runs.reverse();
    return runs.map(({ rtl, items: group }) => {
      if (rtl) group.reverse();
      let text = '', previous;
      for (const item of group) {
        if (previous) {
          const gap = rtl ? previous.left - item.right : item.left - previous.right;
          const spaced = rtl ? previous.leading || item.trailing : previous.trailing || item.leading;
          if (spaced || gap > Math.min(previous.em, item.em) * .17) text += ' ';
          // Some PDF producers discard ZWNJ. A disconnected final HEH next
          // to an initial joining form is a common Persian compound boundary.
          else if (/\ufeea$/.test(previous.text) && /^[\ufb50-\ufdff\ufe70-\ufefc]/.test(item.text)) text += '\u200c';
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
    // Detect recurring whitespace gutters. Whole-width headings break
    // column regions, so a header is read before either column.
    const mid = viewport.width / 2;
    const gaps = [];
    for (const row of rows) {
      row.parts.sort((a, b) => a.left - b.left);
      let best = 0;
      for (let i = 1; i < row.parts.length; i++) {
        const x = row.parts[i - 1].right, end = row.parts[i].left;
        if (end - x > Math.max(best, row.em * 2, viewport.width * .05) && x < mid * 1.6 && end > mid * .4) {
          best = end - x;
          row.gap = (x + end) / 2;
        }
      }
      if (row.gap) gaps.push(row.gap);
    }
    const cut = gaps.length >= 2 ? gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)] : null;
    const output = [], left = [], right = [];
    let columns = false;
    function flush() {
      if (left.length && right.length) columns = true;
      const rtl = right.some(t => arabic.test(t));
      for (const list of (rtl ? [right, left] : [left, right])) {
        for (const text of list) output.push(text);
        list.length = 0;
      }
    }
    for (const { parts } of rows) {
      const split = cut ? parts.findIndex(t => t.left >= cut) : -1;
      if (!cut || (split > 0 && parts[split].left - parts[split - 1].right < parts[split].em * 1.8) ||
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
    progress('در حال آماده‌سازی ابزار خواندن PDF…');
    try {
      pdf = await import('/assets/pdf.min.mjs');
      pdf.GlobalWorkerOptions.workerSrc = '/assets/pdf.worker.min.mjs';
    } catch { fail('offline'); }
    check(signal);
    const task = pdf.getDocument({ data: bytes, isEvalSupported: false, enableXfa: false,
      disableFontFace: true, useWorkerFetch: false, maxImageSize: 16000000,
      verbosity: 0, stopAtErrors: true });
    const stop = () => { task.destroy().catch(() => {}); };
    signal?.addEventListener('abort', stop, { once: true });
    try {
      const doc = await task.promise;
      if (doc.numPages > 40) fail('pages');
      const pages = [];
      let blank = 0, scans = 0, columns = false, detector, length = 0;
      for (let n = 1; n <= doc.numPages; n++) {
        check(signal);
        progress('خواندن صفحهٔ ' + n.toLocaleString('fa-IR') + ' از ' + doc.numPages.toLocaleString('fa-IR'));
        const page = await doc.getPage(n);
        try {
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
                progress('تشخیص متن تصویر در همین دستگاه، صفحهٔ ' + n.toLocaleString('fa-IR'));
                text = await recognize(page, detector, signal);
              }
            }
          }
          if ((length += text.length) > maxChars) fail('too_long');
          pages.push(text);
        } finally { page.cleanup(); }
      }
      const text = pages.join('\n\n');
      if (!/\p{L}/u.test(text)) {
        if (scans && options.ocr === true) fail('ocr_failed');
        if (scans) fail('scanned', canOCR);
        fail('empty');
      }
      if (scans) warnings.push(detector ? 'متن تصویر را با اصل رزومه مقایسه کن.' :
        'بخشی از فایل متن قابل انتخاب ندارد. متن صفحه‌های تصویری را وارد کن.');
      if (blank) warnings.push('یک یا چند صفحه خالی بود. کامل بودن متن را بررسی کن.');
      if (columns) warnings.push('چند ستون تشخیص داده شد. ترتیب بخش‌ها و تاریخ‌ها را بررسی کن.');
      return { text, pages: doc.numPages, canOCR: !!scans && !detector && canOCR };
    } catch (e) {
      check(signal);
      if (Object.hasOwn(messages, e?.code)) throw e;
      if (e?.name === 'PasswordException') fail('encrypted');
      if (/worker|loading module|dynamic import|fetch/i.test(e?.message || '')) fail('offline');
      fail('damaged');
    } finally {
      signal?.removeEventListener('abort', stop);
      await task.destroy().catch(() => {});
    }
  }

  async function read(file, options = {}) {
    if (!file) return { text: '', format: '', warnings: [], confidence: 'high' };
    const format = /\.(txt|docx|pdf)$/i.exec(file.name)?.[1].toLowerCase();
    if (!format) fail('unsupported');
    if (!file.size) fail('empty');
    if (file.size > maxBytes) fail('too_large');
    const progress = text => { check(options.signal); options.onProgress?.(text); };
    const warnings = [];
    try {
      progress('در حال خواندن رزومه روی این دستگاه…');
      if (format === 'txt' && file.size > maxChars * 4 + 4) fail('too_long');
      const bytes = new Uint8Array(await file.arrayBuffer());
      check(options.signal);
      let result;
      if (format === 'pdf') result = await pdfText(bytes, options, progress, warnings);
      else if (format === 'docx') result = { text: await docx(bytes, options.signal) };
      else result = { text: decode(bytes) };
      check(options.signal);
      if (result.text.length > maxChars + 100) fail('too_long');
      const text = normalize(result.text);
      if (!text) fail('empty');
      if (text.length > maxChars) fail('too_long');
      if (/[\u0000-\u0008\u000b\u000e-\u001f]/.test(text)) fail('encoding');
      const letters = text.match(/\p{L}/gu)?.length || 0;
      const pieces = text.split(/\s+/);
      const fragments = pieces.filter(word => word.length === 1 && arabic.test(word)).length;
      if (letters < 24 || pieces.length < 5)
        warnings.push('متن کوتاه است. عنوان شغل، مهارت‌ها و سابقه را بازبینی کن.');
      if ((fragments >= 4 && fragments > pieces.length / 4) || /[\ufffd\ue000-\uf8ff]/.test(text))
        warnings.push('بعضی حروف جدا یا ناخوانا هستند. متن را اصلاح کن یا از نسخهٔ اصلی بچسبان.');
      return { ...result, text, format, warnings, confidence: warnings.length ? 'low' : 'high' };
    } catch (e) {
      check(options.signal);
      if (Object.hasOwn(messages, e?.code)) throw e;
      fail('damaged');
    }
  }
  return { read, layout };
})();

async function readResume(file, options = {}) {
  return resumeReader.read(file, options);
}

export { readResume, resumeReader }
