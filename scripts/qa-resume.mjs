// Invoked by scripts/browser-check.js against the loopback preview only.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateRawSync } from 'node:zlib'

const fa = 'مهندس داده و برنامه‌نویس پایتون در تهران'
const en = 'Data Engineer QA6719 Python SQL ETL PostgreSQL Airflow'
const mixed = fa + '\n' + en
const firstCV = 'حسابدار با سه سال تجربه حسابداری و تسلط بر Excel در تهران'
const secondCV = 'Android developer using Kotlin Jetpack Compose in Tehran'
const file = (name, buffer) => ({
  name, buffer: Buffer.from(buffer),
  mimeType: name.endsWith('.pdf') ? 'application/pdf'
    : name.endsWith('.docx') ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : name.endsWith('.md') ? 'text/markdown'
    : 'text/plain'
})

// Minimal OOXML package with real deflated entries, CRCs and central directory.
// This avoids a runtime download or an opaque binary fixture in the repository.
function wordDocument() {
  const entries = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:bidi/></w:pPr><w:r><w:rPr><w:rtl/></w:rPr><w:t>' + fa + '</w:t></w:r></w:p><w:p><w:r><w:t>' + en + '</w:t></w:r></w:p></w:body></w:document>'
  }
  return zip(entries)
}

function zip(entries) {
  const local = [], directory = []
  let offset = 0
  for (const [path, text] of Object.entries(entries)) {
    const name = Buffer.from(path), raw = Buffer.from(text), data = deflateRawSync(raw)
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50)
    header.writeUInt16LE(20, 4)
    header.writeUInt16LE(8, 8)
    header.writeUInt16LE(33, 12)
    header.writeUInt32LE(crc32(raw), 14)
    header.writeUInt32LE(data.length, 18)
    header.writeUInt32LE(raw.length, 22)
    header.writeUInt16LE(name.length, 26)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50)
    entry.writeUInt16LE(20, 4)
    header.copy(entry, 6, 4)
    entry.writeUInt32LE(offset, 42)
    directory.push(entry, name)
    local.push(header, name, data)
    offset += header.length + name.length + data.length
  }
  const end = Buffer.alloc(22), index = Buffer.concat(directory)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(directory.length / 2, 8)
  end.writeUInt16LE(directory.length / 2, 10)
  end.writeUInt32LE(index.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, index, end])
}

// qpdf is a CI prerequisite. Only this test's generated PDF touches temp storage.
const syntheticPassword = 'LocalFixture6719'
function lockPDF(pdf) {
  const dir = mkdtempSync(join(tmpdir(), 'kc-fixture-'))
  try {
    const input = join(dir, 'open.pdf'), output = join(dir, 'locked.pdf')
    writeFileSync(input, pdf)
    execFileSync('qpdf', ['--encrypt', syntheticPassword, 'OwnerFixture6719', '256', '--', input, output],
      { timeout: 15000 })
    return readFileSync(output)
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
}

function fixture() {
  const lastSeen = new Date().toISOString()
  return { jobs: [
    ['مهندس داده', 'تهران'], ['Data Engineer', 'شیراز'],
    ['Senior Data Engineer', 'تهران'], ['حسابدار', 'تهران'],
    ['Android Developer', 'تهران'], ['Kotlin Android Engineer', 'اصفهان']
  ].map(([title, city], index) => ({
    lastSeen, title, city, company: 'شرکت نمونه ' + index, url: 'https://jobs.example.org/qa/' + index
  })) }
}

export async function checkResume(browser, origin) {
  assert.equal(origin, 'http://127.0.0.1:8787')
  const context = await browser.newContext({ locale: 'fa-IR', serviceWorkers: 'block' })
  const blocked = [], errors = [], assets = new Set()
  const feed = fixture()
  let denyPDF = false
  try {
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url())
      if (req.method() !== 'GET' || req.postData() || /QA6719|LocalFixture6719|IgnoredPrivateValue|linkedin\.com|karchin-qa-/i.test(req.url() + JSON.stringify(req.headers()))) {
        blocked.push('Non-GET or unexpected content')
        return route.abort()
      }
      if (!/^https?:$/.test(url.protocol)) return route.continue()
      if (url.origin === origin && !url.search) {
        if (url.pathname === '/api/jobs') return route.fulfill({ json: feed })
        if (/^\/assets\/pdf(?:\.worker)?\.min\.mjs$/.test(url.pathname)) {
          if (denyPDF) return route.abort()
          assets.add(url.pathname)
          return route.continue()
        }
        if (['/', '/favicon.ico'].includes(url.pathname)) return route.continue()
      }
      if (!['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname) ||
          req.url().includes('QA6719')) blocked.push('Unexpected URL: ' + url.origin)
      return route.abort()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', e => errors.push(e.message))
    const el = id => page.locator('#kc-' + id)
    const click = id => el(id).click()
    async function start() {
      await page.goto(origin)
      await page.waitForFunction(() => document.querySelector('#kc-info').textContent.includes('آگهی'))
    }
    async function clearAll() {
      if (await el('file-pill-rm').isVisible()) await click('file-pill-rm')
      if (await el('tab-text').getAttribute('aria-selected') !== 'true') await click('tab-text')
      if (await el('link').isVisible()) await el('link').fill('')
      await el('text').fill('')
      if (await el('file-pill-rm').isVisible()) await click('file-pill-rm')
    }
    async function upload(f, error) {
      if (await el('tab-file').getAttribute('aria-selected') !== 'true') await click('tab-file')
      await el('file').setInputFiles(f)
      await page.waitForFunction(() => !document.querySelector('#kc-go').disabled &&
        (document.querySelector('#kc-preview').value || document.querySelector('#kc-error').textContent),
        null, { timeout: 55000 })
      const message = await el('error').textContent()
      const preview = await el('preview').evaluate(node => node.value)
      if (error) {
        assert.match(message, error, f.name + ' recovery message: ' + message)
        assert.equal(preview, '')
        assert.ok(await el('drop').isVisible(), 'Missing upload reset after error: ' + f.name)
        assert.ok(await el('tab-text').isVisible(), 'Missing manual text tab fallback: ' + f.name)
      } else {
        assert.equal(message, '', f.name + ' failed to parse: ' + message)
        assert.ok(preview.trim())
        assert.ok(await el('file-pill').isVisible(), 'File pill must be visible after upload: ' + f.name)
        assert.ok(await el('drop').isHidden(), 'Dropzone must hide behind file pill: ' + f.name)
        assert.equal((await el('file-pill-name').innerText()).trim(), f.name)
        if (await el('reviewwrap').isVisible()) {
          assert.ok(await el('preview').isVisible(), 'Low-confidence upload must expand preview for review: ' + f.name)
        } else {
          assert.ok(await el('preview').isHidden(), 'High-confidence upload must keep #kc-preview hidden: ' + f.name)
          assert.ok(await el('filepanel').isHidden(), 'High-confidence upload must keep #kc-filepanel hidden: ' + f.name)
        }
      }
      return preview
    }
    async function paste(text) {
      if (!await el('text').isVisible()) await click('tab-text')
      await el('text').fill(text)
    }
    async function result(label) {
      if (await el('review').isVisible()) await el('review').check()
      await click('go')
      await el('heading').waitFor()
      const titles = await el('list').locator('article h3').allTextContents()
      const role = await el('prole').evaluate(node => node.value)
      const city = await el('pcity').evaluate(node => node.value)
      console.log('Resume fixture', label, { role, city, titles })
      assert.ok(titles.length, 'No matches for ' + label)
      await click('edit')
      return { role, city, titles }
    }

    const print = await context.newPage()
    async function printed(body) {
      await print.setContent('<meta charset="utf-8"><style>body{font-family:"DejaVu Sans","Noto Sans Arabic",sans-serif}</style>' + body)
      return print.pdf({ format: 'A4' })
    }
    const heading = '<h2 dir="rtl">' + fa + '</h2>'
    const rtlPDF = file('persian.pdf', await printed(heading))
    const mixedPDF = file('bilingual.pdf', await printed(heading + '<p dir="ltr">' + en + '</p>'))
    // A readable bilingual first page. The second version adds an image-only
    // page with SQL, so the same visible text demands a different diagnosis.
    const visibleCV = heading + '<p dir="ltr">' + en.replace(' SQL ', ' ') + '</p>'
    const noSQL = file('clean-no-sql.pdf', await printed(visibleCV))
    // Raster only, without an accessible text layer.
    await print.setContent('<canvas width="600" height="120"></canvas>')
    await print.evaluate(() => {
      const ctx = document.querySelector('canvas').getContext('2d')
      ctx.font = '24px sans-serif'
      ctx.fillText('Data engineer, Python and SQL', 20, 50)
    })
    const scan = file('scan.pdf', await print.pdf())
    await print.evaluate(source => {
      const section = document.createElement('div')
      section.style.breakAfter = 'page'
      section.dir = 'rtl'
      section.textContent = source
      document.body.prepend(section)
    }, fa)
    const partial = file('partial.pdf', await print.pdf())
    await print.evaluate(html => {
      document.querySelector('div').innerHTML = html
    }, visibleCV)
    const partialMixed = file('partial-bilingual.pdf', await print.pdf())
    await print.close()

    await start()
    await paste(fa)
    const expected = await result('Persian pasted')
    assert.ok(expected.role && expected.titles.length >= 2, 'Fixture needs a recognized role and comparable ordering')
    assert.equal(expected.city, 'تهران')
    await clearAll()
    const rtl = await upload(rtlPDF)
    assert.match(rtl, /مهندس داده/)
    assert.match(rtl, /تهران/)
    assert.deepEqual(await result('Persian PDF'), expected)

    // Share sheets and download managers may mislabel a byte-identical PDF.
    for (const f of [file('cv.pdf.txt', rtlPDF.buffer),
      { ...file('download', rtlPDF.buffer), mimeType: 'application/octet-stream' },
      { ...file('CV.PDF (1)', rtlPDF.buffer), mimeType: '' }]) {
      assert.equal(await upload(f), rtl)
      assert.deepEqual(await result(f.name), expected)
    }
    await upload(partial)
    assert.ok(await el('review').isVisible(), 'Missing review for partly scanned PDF')
    assert.match(await el('check').innerText(), /تصویر|صفحه/)
    await upload(file('download.pdf', '<!doctype html><html>Login</html>'), /وب/)
    assert.equal(await upload(file('plain.pdf', fa)), fa)
    assert.ok(await el('review').isVisible(), 'Plain text mislabeled as PDF needs review')

    const locked = file('password.pdf', lockPDF(rtlPDF.buffer))
    await el('file').setInputFiles(locked)
    await el('pdfpass').waitFor()
    assert.equal(await el('pdfpass').getAttribute('type'), 'password')
    await el('pdfpass').fill('incorrect-fixture')
    await click('unlock')
    await page.waitForFunction(() => document.querySelector('#kc-error').textContent.includes('درست نبود'))
    await el('pdfpass').fill(syntheticPassword)
    await click('unlock')
    await page.waitForFunction(() => !document.querySelector('#kc-go').disabled &&
      document.querySelector('#kc-preview').value.includes('مهندس داده'))
    assert.equal(await el('pdfpass').inputValue(), '')
    assert.equal(await el('preview').evaluate(node => node.value), rtl)
    assert.ok(await el('file-pill').isVisible())
    assert.ok(await el('preview').isHidden())
    assert.deepEqual(await result('encrypted PDF after retry'), expected)

    await clearAll()
    await paste(mixed)
    const bilingual = await result('mixed pasted')
    assert.equal(bilingual.city, 'تهران')
    await clearAll()
    for (const example of [mixedPDF, file('mixed.docx', wordDocument()), file('mixed.txt', mixed), file('mixed.md', mixed)]) {
      const text = await upload(example)
      assert.ok(text.includes('مهندس داده') && text.includes('تهران') && text.includes(en))
      assert.ok(text.indexOf('تهران') < text.indexOf(en))
      if (!example.name.endsWith('.pdf')) assert.equal(text, mixed)
      assert.deepEqual(await result(example.name), bilingual)
    }
    assert.ok(assets.has('/assets/pdf.min.mjs') && assets.has('/assets/pdf.worker.min.mjs'))

    await clearAll()
    const android = file('android.txt', secondCV)
    await upload(android)
    const clean = await result('B only')
    assert.match(clean.titles[0], /Android/i)
    await clearAll()
    await upload(file('accounting.txt', firstCV))
    assert.match((await result('A')).titles[0], /حسابدار/)
    assert.equal(await upload(android), secondCV)
    assert.deepEqual(await result('A replaced by B'), clean)

    // LinkedIn local opt-in, export mismatch, canonical repeat, privacy, expiry and deletion
    const memoryKey = 'karchin-profile-1'
    const remembered = () => page.evaluate(k => localStorage.getItem(k), memoryKey)
    const address = 'https://www.linkedin.com/in/karchin-qa-accountant/'
    const linkInput = async (url = address) => {
      if (await el('tab-text').getAttribute('aria-selected') !== 'true') await click('tab-text')
      if (!await el('link').isVisible()) {
        await el('text').fill(address)
        await el('link').waitFor({ state: 'visible' })
      }
      await el('link').fill(url)
    }
    const openDraft = async () => {
      if (!await el('lrole').isVisible()) await el('localcard').locator('summary').click()
    }
    const saveReviewed = async () => {
      await el('own').check()
      await click('remember')
      await page.waitForFunction(() => document.querySelector('#kc-memorymsg').textContent.includes('خلاصه ذخیره شد'))
    }

    await clearAll()
    await paste('https://www.linkedin.com/in/karchin-qa-fictitious-00000000')
    assert.ok(await el('linkwrap').isVisible())
    await click('go')
    assert.match(await el('error').textContent(), /سوابق|عنوان|لینک|نشانی/)
    const positions = 'Company Name,Title,Description,Started On,Finished On\r\n"Demo, Inc.",Data Engineer,IgnoredPrivateValue,Jan 2020,Feb 2024'
    const history = zip({ 'Export/Positions.csv': positions, 'Export/Skills.csv': 'Name\nSQL\nPython',
      'Export/Messages.csv': 'Message\nIgnoredPrivateValue', 'Connections.csv': 'Name\nIgnoredPrivateValue' })
    await el('linkfile').setInputFiles({ ...file('personal.zip', history), mimeType: 'application/zip' })
    await page.waitForFunction(() => document.querySelector('#kc-text').value.includes('Python'))
    const imported = await el('text').inputValue()
    for (const piece of ['Demo, Inc.', 'Data Engineer', 'Jan 2020', 'Feb 2024', 'SQL', 'Python']) {
      assert.ok(imported.includes(piece), 'Missing field ' + piece)
    }
    assert.doesNotMatch(imported, /IgnoredPrivateValue/)

    await clearAll()
    await linkInput('https://www.linkedin.com.evil.example/in/karchin-qa-accountant')
    assert.equal(await el('openprofile').getAttribute('href'), null)
    await linkInput()
    await openDraft()
    assert.equal(await remembered(), null)
    const profileZip = zip({
      'Profile.csv': 'First Name,Public Profile URL\nIgnoredPrivateValue,https://linkedin.com/in/karchin-qa-another',
      'Positions.csv': positions,
      'Skills.csv': 'Name\nPython\nSQL'
    })
    await el('linkfile').setInputFiles({ ...file('owner.zip', profileZip), mimeType: 'application/zip' })
    await page.waitForFunction(() => document.querySelector('#kc-text').value.includes('Python'))
    assert.doesNotMatch(await el('text').inputValue(), /IgnoredPrivateValue|karchin-qa-another/)
    assert.match(await el('linkproof').innerText(), /متفاوت|مبهم/)
    assert.ok(await el('remember').isDisabled())
    assert.equal(await remembered(), null)
    await clearAll()
    await linkInput()
    await openDraft()
    await el('lrole').fill('Android developer')
    await click('tryrole')
    await el('heading').waitFor()
    assert.match(await el('list').locator('h3').first().innerText(), /Android/)
    assert.equal(await remembered(), null)
    await click('edit')
    await clearAll()
    await upload(android)
    await linkInput()
    await openDraft()
    await click('prefill')
    assert.match(await el('lrole').inputValue(), /اندروید|Android/i)
    assert.match(await el('lskills').inputValue(), /Kotlin/i)
    assert.equal(await el('own').isChecked(), false)
    await click('remember')
    assert.equal(await remembered(), null)
    await el('lrole').fill('QA6719@example.org')
    await el('own').check()
    await click('remember')
    assert.equal(await remembered(), null)
    await el('lrole').fill('Android developer')
    await el('lyears').fill('۳')
    assert.equal(await el('own').isChecked(), false)
    await saveReviewed()
    const stored = await remembered()
    assert.doesNotMatch(stored, /Android|Kotlin|linkedin\.com|karchin-qa-accountant|QA6719/)
    assert.deepEqual(Object.keys(JSON.parse(stored)).sort(), ['blob','expires','iv','salt'])
    const age = JSON.parse(stored).expires - Date.now()
    assert.ok(age > 29 * 86400000 && age <= 30 * 86400000)
    await start()
    await linkInput('https://linkedin.com/in/karchin-qa-another')
    await click('go')
    await page.waitForFunction(() => document.querySelector('#kc-memorymsg').textContent.includes('بازیابی خلاصه ممکن نشد'))
    assert.equal(await el('lrole').evaluate(node => node.value), '')
    assert.ok(await el('results').isHidden())
    await linkInput('ir.linkedin.com/in/karchin-qa-accountant?trk=QA6719#test')
    await click('go')
    await el('heading').waitFor()
    assert.match(await el('list').locator('h3').first().innerText(), /Android/)
    assert.match(await el('linkmatch').innerText(), /خلاصه/)
    assert.equal(await el('text').evaluate(node => node.value), '')
    assert.equal(await el('preview').evaluate(node => node.value), '')
    await click('edit')
    assert.equal(await el('lyears').evaluate(node => node.value), '3')
    await clearAll()
    await paste('linkedin.com/in/karchin-qa-accountant')
    await click('go')
    await el('heading').waitFor()
    assert.match(await el('list').locator('h3').first().innerText(), /Android/)
    await click('edit')
    await openDraft()
    await click('forget')
    assert.equal((await el('forget').textContent()).trim(), 'تأیید حذف')
    await click('forget')
    assert.equal(await remembered(), null)
    await page.evaluate(({ k, value }) => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(value), expires: Date.now()-1000 })), { k:memoryKey, value:stored })
    await start()
    assert.equal(await remembered(), null)
    await page.evaluate(({ k, value }) => localStorage.setItem(k, value), { k:memoryKey, value:stored })
    await start()
    await click('wipe')
    assert.equal((await el('wipe').textContent()).trim(), 'برای تأیید دوباره بزن')
    await click('wipe')
    assert.equal(await remembered(), null)
    console.log('LinkedIn local opt-in, export mismatch, canonical repeat, privacy, expiry and inline deletion passed')

    await clearAll()
    await upload(file('invalid.zip', zip({ '../Positions.csv': positions })), /ZIP|آرشیو/)
    await upload(file('other.zip', zip({ 'Messages.csv': positions })), /ZIP|آرشیو/)
    await upload(file('bomb-limit.zip', zip({ 'Positions.csv': 'X'.repeat(1500001) })), /بزرگ/)
    await clearAll()
    await paste(firstCV)
    await upload(android)
    assert.ok(await el('merge').isVisible())
    assert.equal(await el('merge').isChecked(), false)
    assert.deepEqual(await result('file without merge consent'), clean)

    await clearAll()
    await upload(file('short.txt', 'SQL'))
    assert.ok(await el('review').isVisible())
    await click('go')
    assert.match(await el('error').textContent(), /تأیید/)
    await upload(file('damaged.pdf', '%PDF-1.4\nbroken'), /ساختار|خراب/)
    await upload(file('damaged.docx', 'invalid'), /ساختار|خراب/)
    await upload(file('empty.txt', ''), /خالی/)
    await upload(file('large.txt', Buffer.alloc(10485761)), /مگابایت/)
    await upload(scan, /تصویر|متن قابل انتخاب/)
    await paste(fa)
    assert.deepEqual(await result('manual after failed upload'), expected)

    // An explicit city filter must survive a failed read and retry.
    await click('go')
    await click('openfilter')
    await el('city').selectOption({ label: 'شیراز' })
    await el('citymode').selectOption('must')
    await click('apply')
    const beforeRetry = await el('list').locator('article h3').allTextContents()
    assert.ok(beforeRetry.length && beforeRetry.length < expected.titles.length)
    await click('edit')
    await upload(file('invalid.pdf', '%PDF-1.5\ntruncated'), /ساختار|خراب/)
    await upload(rtlPDF)
    assert.deepEqual((await result('retry with explicit city')).titles, beforeRetry)
    assert.equal(await el('city').inputValue(), 'شیراز')
    assert.equal(await page.evaluate(() => /QA6719|LocalFixture6719|IgnoredPrivateValue/.test(
      JSON.stringify([localStorage, sessionStorage]))), false)

    // Separate extraction uncertainty from the absence of a required skill.
    feed.jobs.forEach(j => {j.requiredSkills = ['SQL']})
    await start()
    const top = el('list').locator('article').first()
    const inspectFirst = async () => {
      await click('go')
      await top.waitFor()
      const details = top.locator('details').first()
      if (!await details.evaluate(d => d.open)) await details.locator('summary').click()
      return details.innerText()
    }
    const partialText = await upload(partialMixed)
    assert.match(partialText, /مهندس داده/)
    assert.match(partialText, /Data Engineer/)
    assert.doesNotMatch(partialText, /\bSQL\b/i)
    await el('review').check()
    assert.match(await inspectFirst(), /الزامی بی‌شاهد.*SQL/)
    assert.ok(await el('extractionnote').isVisible())
    assert.match(await el('extractioninfo').innerText(), /تصویر|صفحه/)
    await click('fixsource')
    await el('preview').waitFor({ state: 'visible' })
    assert.ok(await el('preview').evaluate(e => document.activeElement === e))
    await el('preview').fill(partialText + '\nSQL')
    assert.equal(await el('review').isChecked(), false)
    await el('review').check()
    assert.match(await inspectFirst(), /الزامی با شاهد.*SQL/)
    assert.ok(await el('extractionnote').isHidden())
    await click('edit')
    await upload(partialMixed)
    await el('review').check()
    await inspectFirst()
    assert.ok(await el('extractionnote').isVisible())
    await click('fixsource')
    await upload(noSQL)
    assert.ok(await el('review').isHidden())
    assert.ok(await el('file-pill').isVisible())
    assert.ok(await el('preview').isHidden())
    assert.match(await inspectFirst(), /الزامی بی‌شاهد.*SQL/)
    assert.ok(await el('extractionnote').isHidden())
    assert.equal(await el('extractioninfo').innerText(), '')
    console.log('Bilingual partly scanned PDF vs readable missing SQL, correction and reset checks passed')

    // Reload clears the JS module registry. An offline dependency is not a bad CV.
    denyPDF = true
    await start()
    await upload(rtlPDF, /بارگیری|اتصال/)
    assert.deepEqual(blocked, [])
    assert.deepEqual(errors, [])
    console.log('Passed local resume comparison, replacement, privacy and recovery checks')
  } finally {
    await context.close()
  }
}
