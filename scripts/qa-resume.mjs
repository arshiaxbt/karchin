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
    id:'fixture-'+index,lastSeen, title, city, company: 'شرکت نمونه ' + index, url: 'https://jobs.example.org/qa/' + index
  })) }
}

export async function checkResume(browser, origin) {
  assert.equal(origin, 'http://127.0.0.1:8787')
  const context = await browser.newContext({ locale: 'fa-IR', serviceWorkers: 'block' })
  const blocked = [], errors = [], assets = new Set(), liPublicCalls = []
  const feed = fixture()
  let denyPDF = false
  try {
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url())
      if(url.href===origin+'/api/cloud'&&req.method()==='POST'){
        const {text,consent}=req.postDataJSON()
        assert.equal(consent,'cloud-v1')
        const profile={role:text.includes('مهندس داده')?'مهندس داده':'QA',skills:[],city:text.includes('تهران')?'تهران':'',summary:'QA',tips:[],evidence:[]}
        const matches=feed.jobs.filter((j,i)=>i<3?text.includes('مهندس داده'):i===3?text.includes('حسابدار'):text.includes('Kotlin')).map(j=>({
          id:j.id,score:85,why:'QA',role:{direct:true},hit:[],reqHit:/\bSQL\b/i.test(text)?j.requiredSkills||[]:[],reqGap:/\bSQL\b/i.test(text)?[]:j.requiredSkills||[],prefHit:[],prefGap:[]}))
        return route.fulfill({json:{matches,profile}})
      }
      const inspected = req.url() + ' ' + (req.postData() || '') + ' ' + JSON.stringify(req.headers())
      if (/QA6719|LocalFixture6719|IgnoredPrivateValue/i.test(inspected)) {
        blocked.push('Private fixture marker leaked')
        return route.abort()
      }
      if (/linkedin\.com/i.test(url.hostname)) {
        blocked.push('External LinkedIn request attempted: ' + url.origin)
        return route.abort()
      }
      if (url.origin === origin && url.pathname === '/api/linkedin-public') {
        blocked.push('Unsupported /api/linkedin-public route called')
        return route.abort()
      }
      if (req.method() !== 'GET' || req.postData()) {
        blocked.push('Non-GET or unexpected request: ' + req.method() + ' ' + url.pathname)
        return route.abort()
      }
      if (!/^https?:$/.test(url.protocol)) return route.continue()
      if (url.origin === origin) {
        if (url.pathname === '/api/jobs' && (!url.search || url.search === '?compact=1')) {
          return route.fulfill({ json: feed })
        }
        if (!url.search && /^\/assets\/pdf(?:\.worker)?\.min\.mjs$/.test(url.pathname)) {
          if (denyPDF) return route.abort()
          assets.add(url.pathname)
          return route.continue()
        }
        if (!url.search && ['/', '/favicon.ico', '/assets/vazirmatn.woff2', '/assets/vazirmatn-license.txt'].includes(url.pathname)) return route.continue()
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
      await page.waitForFunction(() => document.querySelector('#kc-city').options.length > 1)
      for (const removed of [
        'filepanel', 'review', 'reviewwrap', 'extractionnote', 'extractioninfo',
        'fixsource', 'check', 'wipe', 'sync', 'feedstate', 'info',
        'link', 'linkwrap', 'localcard', 'linkfile', 'lrole', 'remember', 'forget', 'merge'
      ]) {
        assert.equal(await el(removed).count(), 0, '#kc-' + removed + ' must be absent in v4')
      }
    }
    async function clearAll() {
      if (await el('file-pill-rm').isVisible()) await click('file-pill-rm')
      if (await el('tab-text').getAttribute('aria-expanded') !== 'true') await click('tab-text')
      await el('text').fill('')
      await click('tab-text')
    }
    async function upload(f, error) {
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
        assert.ok(await el('file-pill-meta').isVisible(), 'File pill meta must be visible after upload: ' + f.name)
        assert.ok((await el('file-pill-meta').innerText()).trim().length > 0)
        assert.ok(await el('drop').isHidden(), 'Dropzone must hide behind file pill: ' + f.name)
        assert.equal((await el('file-pill-name').innerText()).trim(), f.name)
        assert.ok(await el('preview').isHidden(), '#kc-preview must stay hidden on all uploads: ' + f.name)
        assert.equal(await el('filepanel').count(), 0, '#kc-filepanel must stay absent in v4')
        assert.equal(await el('reviewwrap').count(), 0, '#kc-reviewwrap must stay absent in v4')
      }
      return preview
    }
    async function paste(text) {
      if (!await el('text').isVisible()) await click('tab-text')
      await el('text').fill(text)
    }
    async function result(label) {
      await click('go')
      await el('heading').waitFor()
      const titles = await el('list').locator('article h3').allTextContents()
      const role=await el('summary').innerText()
      const city=(await el('inferred-city-txt').innerText()).includes('تهران')?'تهران':''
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
    // page with SQL, so the same visible text lacks SQL until supplied.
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
    const partialRtl = await upload(partial)
    assert.match(partialRtl, /مهندس داده/)
    assert.deepEqual(await result('partly scanned PDF'), expected)
    await upload(file('download.pdf', '<!doctype html><html>Login</html>'), /وب/)
    assert.equal(await upload(file('plain.pdf', fa)), fa)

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

    // V5 Sanctioned LinkedIn URL validation, spoofing rejection, exclusive single-state fallback & ZIP privacy stripping
    await clearAll()
    await click('li-toggle')
    await el('li-url').fill('https://www.linkedin.com.evil.example/in/karchin-qa-accountant')
    await el('li-invalid').waitFor({ state: 'visible' })
    assert.ok(await el('li-fallback').isHidden(), 'Invalid URL must not show fallback banner simultaneously')
    assert.equal(await el('openprofile').getAttribute('href'), null)

    await el('li-url').fill('https://www.linkedin.com/in/karchin-qa-fictitious-00000000')
    await el('li-fallback').waitFor({ state: 'visible' })
    assert.ok(await el('li-invalid').isHidden(), 'Valid URL must hide invalid warning (exclusive states)')
    assert.equal(await el('openprofile').getAttribute('href'), 'https://www.linkedin.com/in/karchin-qa-fictitious-00000000/')
    assert.equal(await el('openprofile').getAttribute('target'), '_blank')
    assert.match(await el('li-fallback-msg').innerText(), /لینکدین|PDF/)
    assert.ok(await el('li-upload-pdf').isVisible())
    assert.ok(await el('go').isHidden())
    assert.ok(await el('results').isHidden())

    // Regional subdomain without scheme -> canonical URL in #kc-openprofile + zero /api/linkedin-public calls
    await el('li-url').fill('ir.linkedin.com/in/karchin-qa-android?trk=public#test')
    await el('li-fallback').waitFor({ state: 'visible' })
    assert.equal(await el('openprofile').getAttribute('href'), 'https://www.linkedin.com/in/karchin-qa-android/')
    await el('li-url').fill('')
    assert.ok(await el('li-fallback').isHidden())
    assert.equal(liPublicCalls.length, 0)
    assert.equal(await page.evaluate(() => /karchin-qa-|linkedin\.com/i.test(
      JSON.stringify([localStorage, sessionStorage]))), false)

    // LinkedIn ZIP archive upload strips Messages/Connections while keeping Positions & Skills
    await clearAll()
    const positions = 'Company Name,Title,Description,Started On,Finished On\r\n"Demo, Inc.",Data Engineer,IgnoredPrivateValue,Jan 2020,Feb 2024'
    const history = zip({ 'Export/Positions.csv': positions, 'Export/Skills.csv': 'Name\nSQL\nPython',
      'Export/Messages.csv': 'Message\nIgnoredPrivateValue', 'Connections.csv': 'Name\nIgnoredPrivateValue' })
    const imported = await upload({ ...file('personal.zip', history), mimeType: 'application/zip' })
    for (const piece of ['Demo, Inc.', 'Data Engineer', 'Jan 2020', 'Feb 2024', 'SQL', 'Python']) {
      assert.ok(imported.includes(piece), 'Missing field ' + piece)
    }
    assert.doesNotMatch(imported, /IgnoredPrivateValue/)
    console.log('V5 sanctioned LinkedIn URL validation, exclusive fallback and ZIP privacy stripping passed')

    await clearAll()
    await upload(file('invalid.zip', zip({ '../Positions.csv': positions })), /ZIP|آرشیو/)
    await upload(file('other.zip', zip({ 'Messages.csv': positions })), /ZIP|آرشیو/)
    await upload(file('bomb-limit.zip', zip({ 'Positions.csv': 'X'.repeat(1500001) })), /بزرگ/)

    // V5 P0.B: File + pasted text coexist predictably, and removing text source leaves only file matches
    await clearAll()
    await paste(firstCV)
    await upload(android)
    assert.ok(await el('file-pill').isVisible() && await el('text-pill').isVisible())
    const coexisting = await result('file + text coexistence')
    assert.ok(coexisting.titles.some(t => /Android/i.test(t)) && coexisting.titles.includes('حسابدار'))
    await click('text-pill-rm')
    assert.ok(await el('text-pill').isHidden())
    assert.deepEqual(await result('after removing text source'), clean)

    await clearAll()
    assert.equal(await upload(file('short.txt', 'SQL')), 'SQL')
    await upload(file('damaged.pdf', '%PDF-1.4\nbroken'), /ساختار|خراب/)
    await upload(file('damaged.docx', 'invalid'), /ساختار|خراب/)
    await upload(file('empty.txt', ''), /خالی/)
    await upload(file('large.txt', Buffer.alloc(10485761)), /مگابایت/)
    await upload(scan, /تصویر|متن/)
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

    // Bilingual partly scanned PDF vs readable missing SQL (honest required-skill evidence without raw preview panel)
    feed.jobs.forEach(j => { j.requiredSkills = ['SQL'] })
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
    assert.match(await inspectFirst(), /الزامی بی‌شاهد.*SQL/)
    await click('edit')
    await paste(partialText + '\nSQL')
    assert.match(await inspectFirst(), /الزامی با شاهد.*SQL/)
    await click('edit')
    await clearAll()
    await upload(noSQL)
    assert.ok(await el('file-pill').isVisible())
    assert.ok(await el('preview').isHidden())
    assert.match(await inspectFirst(), /الزامی بی‌شاهد.*SQL/)
    console.log('Bilingual partly scanned PDF vs readable missing SQL checks passed')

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
