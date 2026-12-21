import test from 'node:test'
import assert from 'node:assert/strict'
import { readResume, resumeReader } from '../web/resume.js'

const phrase = 'مهندس داده و برنامه‌نویس پایتون در تهران'
const viewport = { width: 600, convertToViewportPoint: (x, y) => [x, 900 - y] }

function line(words, y, x = 10) {
  return words.map(str => {
    const width = str.length * 6
    const piece = { str, transform: [12, 0, 0, 12, x, y], width, height: 12 }
    x += width
    return piece
  })
}

test('PDF.js Chromium visual glyph fragments are reordered, but intact RTL chunks are not reversed', () => {
  // Reproduced by printing an RTL h2 in Chromium, then getTextContent.
  const visual = ['ان', 'ﺮ', 'ﻬ', 'ﺗ', ' ', 'در', ' ', 'ن', 'ﻮ', 'ﺘ', 'ﯾ', 'ﺎ', 'ﭘ', ' ',
    'ﺲ', 'ﯾ', 'ﻮ', 'ﻧ', 'ﻪ', 'ﻣ', 'ﺎ', 'ﻧ', 'ﺮ', 'ﺑ', ' ', 'و', ' ', 'داده', ' ', 'س', 'ﺪ', 'ﻨ', 'ﻬ', 'ﻣ']
  const items = [...line(['Data Engineer SQL Python'], 760), ...line(visual, 780)]
  assert.equal(resumeReader.layout(items, viewport).text, phrase + '\nData Engineer SQL Python')
  assert.equal(resumeReader.layout(line([phrase], 760), viewport).text, phrase)
})

test('English acronyms, Persian dates and neighboring Arabic words retain logical order', () => {
  const items = line(['۱۴۰۲', '/', '۰۳', '/', '۲۱', ' ', 'از', ' ', 'تهران', ' ', 'در', ' ',
    'Python', ' ', 'و', ' ', 'SQL', ' ', 'کارشناس'], 710)
  assert.equal(resumeReader.layout(items, viewport).text, 'کارشناس SQL و Python در تهران از ۱۴۰۲/۰۳/۲۱')
})

test('a repeated wide gutter separates columns instead of interleaving two jobs', () => {
  const items = [...line(['London'], 700), ...line(['کرمان'], 700, 500),
    ...line(['Berlin'], 680), ...line(['شیراز'], 680, 500)]
  const result = resumeReader.layout(items, viewport)
  assert.equal(result.text, 'کرمان\nشیراز\nLondon\nBerlin')
  assert.equal(result.columns, true)
})

test('independent file reads never append previous input and warn on sparse text', async () => {
  const accounting = await readResume(new File(['کارشناس ارشد حسابداری در تهران با تجربهٔ مالی'], 'first.txt'))
  const second = await readResume(new File(['Android Kotlin'], 'second.TXT'))
  assert.equal(accounting.confidence, 'high')
  assert.equal(second.text, 'Android Kotlin')
  assert.equal(second.confidence, 'low')
  assert.equal(second.warnings.length > 0, true)
  const bilingual = await readResume(new File(['\uFEFF' + phrase + '\r\nPython SQL'], 'third.txt'))
  assert.equal(bilingual.text, phrase + '\nPython SQL')
  assert.equal((await readResume(null)).text, '')
})

test('bad inputs, limits and cancellation return distinct codes without reading large files', async () => {
  const cases = [
    [new File([' '], 'a.txt'), 'empty'],
    [new File(['bad'], 'b.pdf'), 'damaged'],
    [new File(['bad'], 'c.docx'), 'damaged'],
    [new File(['bad'], 'd.xls'), 'unsupported'],
    [new File([new Uint8Array([255, 0, 0])], 'e.txt'), 'encoding'],
    [new File(['a'.repeat(200001)], 'f.txt'), 'too_long'],
    [{ name: 'g.pdf', size: 10485761 }, 'too_large']
  ]
  for (const [file, code] of cases) await assert.rejects(readResume(file), { code })
  await assert.rejects(readResume(new File(['hello'], 'h.txt'), { signal: AbortSignal.abort() }), { code: 'cancelled' })
})

test('stray PDF control glyphs are recoverable and never diagnosed as a TXT encoding error', () => {
  const warnings = []
  const raw = 'مهندس دا\0ده و برنامه‌نویس پایتون در تهران\u0003SQL'
  assert.equal(resumeReader.recoverPDF(raw, warnings), phrase + ' SQL')
  assert.equal(warnings.length, 1)
  assert.doesNotMatch(warnings[0], /UTF/)
})

test('mislabeled downloads, HTML error pages and invalid PDF bytes have distinct recovery', async () => {
  const txt = await readResume(new File([phrase], 'my-cv.pdf', { type: 'application/pdf' }))
  assert.equal(txt.text, phrase)
  assert.equal(txt.format, 'txt')
  assert.equal(txt.confidence, 'low')
  assert.equal((await readResume(new File([phrase], 'بدون پسوند'))).text, phrase)
  await assert.rejects(readResume(new File(['<!DOCTYPE html><html>Login</html>'], 'download.pdf')), { code: 'html' })
  await assert.rejects(readResume(new File([new Uint8Array([255, 0, 255])], 'bad.pdf')), { code: 'damaged' })
  await assert.rejects(readResume(new File(['invalid'], 'bad.docx')), { code: 'damaged' })
})

test('personal export import keeps dates, escaped values and titles without freeform private content', async () => {
  const csv = '\uFEFFCompany Name,Title,Description,Location,Started On,Finished On\r\n' +
    '"Example, Ltd","Data ""Platform"" Engineer","Private note\r\ncontinued",Tehran,Jan 2020,Feb 2024\r\n'
  const result = await readResume(new File([csv], 'Positions.csv'))
  assert.equal(result.format, 'csv')
  assert.deepEqual(result.linkedin.positions, [
    { title: 'Data "Platform" Engineer', company: 'Example, Ltd', start: 'Jan 2020', end: 'Feb 2024' }
  ])
  assert.doesNotMatch(result.text, /Private note|continued/)
  const skills = await readResume(new File(['Name\r\nSQL\r\nPython\r\nSQL'], 'Skills.csv'))
  assert.deepEqual(skills.linkedin.skills, ['SQL', 'Python'])
  assert.equal(skills.confidence, 'low')
  for (const other of ['Name\nDo not import', 'Email,Connection\nPrivate,test', 'Skill Name\n"unclosed']) {
    await assert.rejects(readResume(new File([other], 'Connections.csv')), { code: 'csv' })
  }
})

test('PDF recovery rejoins detached Persian heh without altering genuine quotation marks',()=>{
  assert.equal(resumeReader.recoverPDF('توسع ٔه محصول و ساخت نمون ٔه" اولی ٔه" وب با "SQL"',[]),'توسعه محصول و ساخت نمونه اولیه وب با "SQL"')
})

test('right-hand Persian bullets keep quantities in order even with a Latin name at the left edge',()=>{
  const parts=line(['Studio',' ','مجموعه در',' ','۸',' ','و جذب',' ','۲۵',' ','ارتباط با',' ','•'],740)
  assert.equal(resumeReader.layout(parts,viewport).text,'• ارتباط با ۲۵ و جذب ۸ مجموعه در Studio')
})
