import test from 'node:test'
import assert from 'node:assert/strict'
import {readIntent} from '../web/coach.js'

test('Persian job goals, cancellations and corrections retain only confirmed skill claims', () => {
  const first=readIntent('دنبال تحلیلگر داده در تهران، فقط دورکاری، SQL بلدم و فروش نمی‌خواهم.').value
  assert.equal(first.role,'تحلیلگر داده')
  assert.equal(first.city,'تهران')
  assert.equal(first.mode,'remote')
  assert.equal(first.modemode,'must')
  assert.equal(first.exclude,'فروش')
  assert.deepEqual(first.skills,['SQL'])
  const next=readIntent('به‌جای تهران شیراز، سطح ارشد، ترجیحاً دورکاری، حداقل ۴۰ میلیون',first).value
  assert.equal(next.city,'شیراز')
  assert.equal(next.modemode,'prefer')
  assert.equal(next.level,'senior')
  assert.equal(next.role,first.role)
  assert.equal(next.wage,'40000000')
  assert.equal(next.wagemode,'must')
  assert.equal(first.city,'تهران')
  const revised=readIntent('دورکاری لازم نیست، شهر مهم نیست، SQL بلد نیستم، پاره‌وقت',next).value
  assert.equal(revised.mode,'')
  assert.equal(revised.city,'')
  assert.equal(revised.contract,'part-time')
  assert.deepEqual(revised.skills,[])
})
test('A skill in a desired job or still being learned is not evidence of ability', () => {
  const r=readIntent('به دنبال تحلیلگر داده با SQL در تهران، آگهی حتماً SQL داشته باشد، در حال یادگیری پایتون هستم، Power BI بلدم').value
  assert.equal(r.must,'SQL')
  assert.deepEqual(r.skills,['Power BI'])
  assert.equal(r.role,'تحلیلگر داده')
  const corrected=readIntent('هدفم کارشناس فروش تلفنی، CRM بلدم',r).value
  assert.equal(corrected.role,'کارشناس فروش تلفنی')
  assert.deepEqual(corrected.skills,['Power BI','CRM'])
})
test('English and Persian search preferences use consistent values', () => {
  const r=readIntent('I want a senior Data Analyst in Tehran, remote only. Skilled in Python.').value
  assert.equal(r.role,'Data Analyst')
  assert.equal(r.city,'تهران')
  assert.equal(r.level,'senior')
  assert.deepEqual(r.skills,['Python'])
  assert.equal(r.modemode,'must')
  const local=readIntent('كارشناس قراردادها، فقط كرمان، مهارت من AutoCAD',{}, {roles:['کارشناس قراردادها'],skills:['AutoCAD']}).value
  assert.equal(local.city,'کرمان')
  assert.equal(local.citymode,'must')
  assert.deepEqual(local.skills,['AutoCAD'])
  assert.equal(local.role,'کارشناس قراردادها')
})
test('Review does not convert LinkedIn slug, emails or unclaimed skills into a candidate profile', () => {
  const r=readIntent('https://www.linkedin.com/in/synthetic-sales/ qa@example.test').value
  assert.equal(r.role,'')
  assert.deepEqual(r.skills,[])
  assert.equal(JSON.stringify(r).includes('example.test'),false)
  assert.deepEqual(readIntent('React در حال یادگیری، آگهی حتماً Java داشته باشد').value.skills,[])
})