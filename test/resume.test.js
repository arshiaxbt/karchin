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
