import assert from 'node:assert/strict'
import test from 'node:test'
import { employerNewsLink, employerNewsJob } from '../workers/employer-board.js'

const row={id:11, source:'test', url:'https://public.example/'}
const stamp='2026-12-18T12:00:00Z'
const href=row.url+'news.php?p=191'
const fixture='<h2>استخدام کارشناس برق در شرکت آبان باران</h2>تاریخ انتشار:۱۹ آذر ۱۴۰۵ بروزرسانی:۲۰ آذر ۱۴۰۵ ارسال درخواست استخدام شرکت آبان باران متقاضیان مراجعه نمایند. موقعیت , کرج حقوق توافقی تاریخ انقضاء : 19 دی 1405'
const deps={
  directCard:(_,title,company,city,url,posted)=>({title,company,city,url,posted}),
  hash:s=>s.split('=')[1],
  roleText:s=>(s||'').trim()
}
const parse=(html, url=href, ts=stamp)=>employerNewsJob(row,html,url,ts,deps)

test('Only one positive numeric posting key is accepted on the approved news route',()=>{
  assert.equal(employerNewsLink(row, 'news.php?p=191'), href)
  assert.equal(employerNewsLink({...row,id:10},href),'')
  for (const invalid of ['p=', 'p=0', 'p=-1', 'p=1&token=secret', 'p=1&p=9', 'p=09','p=%31','p=1#heading','P=9']) {
    assert.equal(employerNewsLink(row,'/news.php?'+invalid),'')
  }
  for(const url of ['//evil.example/news.php?p=9','/other.php?p=9','/a/../news.php?p=9','https://user:pass@public.example/news.php?p=9']) {
    assert.equal(employerNewsLink(row,url),'')
  }
})
test('Persian deadlines are inclusive through Tehran midnight and job identifiers include the numeric posting key',()=>{
  const job=parse(fixture)
  assert.deepEqual(job,{title:'کارشناس برق',company:'شرکت آبان باران',city:'کرج',url:href,
    posted:'2026-12-09T20:30:00.000Z',expires:'2027-01-09T20:30:00.000Z',id:'test:191'})
  assert.notEqual(job.id,parse(fixture,href+'1').id)
  assert.ok(parse(fixture,href,'2027-01-09T20:29:59Z'))
  assert.throws(()=>parse(fixture,href,job.expires),/invalid_or_expired/)
  assert.throws(()=>parse(fixture,href,'2026-12-09T20:29:59Z'),/invalid_or_expired/)
  assert.throws(()=>parse(fixture.replace('19 دی','31 دی')),/invalid_or_expired/)
})
test('Reject news, exams, unnamed employers, missing actions and mixed posts',()=>{
  for (const html of [fixture.repeat(2),fixture.replace('تاریخ انتشار','قدیمی'),
    fixture.replace('مراجعه نمایند',''),fixture.replace('ارسال درخواست استخدام',''),
    fixture.replace('کارشناس برق','آزمون استخدامی'),fixture.replaceAll('آبان باران','معتبر'),
    fixture.replace('موقعیت , کرج',''),fixture.replace('شرکت آبان باران متقاضیان','نامعلوم')]) {
    assert.equal(parse(html),undefined)
  }
})

test('The city can follow a named employer only when the application article confirms that employer',()=>{
  const text=fixture.replace('در شرکت آبان باران','برای شرکت آبان باران در کرج')
  assert.equal(parse(text).company,'شرکت آبان باران')
  assert.equal(parse(text.replace('در کرج','در تهران')),undefined)
  assert.equal(parse(text.replace('آبان باران متقاضیان','آبان دیگر متقاضیان')),undefined)
})

test('Site headings and recommendations below the article cannot override the job heading',()=>{
  const shell='<h2 class="sitetitle">استخدام امروز</h2>'+fixture+'<h2>استخدام کارشناس در شرکت دیگری</h2>'
  assert.equal(parse(shell).title,'کارشناس برق')
})

test('The employer may follow a control, never an unrelated organization, another role or a contact block',()=>{
  const text=fixture.replace('استخدام شرکت آبان باران متقاضیان',
    'استخدام <span>ذخیره آگهی</span> شرکت آبان باران با هدف تکمیل کادر خود از متقاضیان')
  assert.equal(parse(text).company,'شرکت آبان باران')
  assert.equal(parse(text.replace('ذخیره آگهی','دریافت اعلان').replace('با هدف','جهت')).title,'کارشناس برق')
  for(const label of ['اطلاعات تماس','شرکت دیگری جهت جذب نیرو','آگهی های مشابه','متقاضیان', 'الف'.repeat(500)]) {
    assert.equal(parse(text.replace('ذخیره آگهی',label)),undefined)
  }
  for(const other of ['شرکت آبان باران شرق','شرکت مثال','نشرکت آبان باران']) {
    assert.equal(parse(text.replace('شرکت آبان باران با هدف',other+' با هدف')),undefined)
  }
  assert.equal(parse(text.replace('با هدف تکمیل کادر خود','با تشکر از')),undefined)
})
