import test from 'node:test'
import assert from 'node:assert/strict'
import { reviewResume, reviewNote, createReview } from '../web/review.js'
import * as matcher from '../web/matcher.js'

const review = (text, job, extra={}) => reviewResume({ ...matcher, text, job, ...extra })
const ad = { title:'Data Analyst', external:true, requiredSkills:['SQL','Tableau'],
  description:'SQL reporting, Tableau and Power BI. Excel is optional.' }

test('a pasted listing keeps explicit requirements separate from inferred vocabulary',()=>{
  const report = review('تجربه کاری\nبا SQL زمان گزارش را ۲۰ درصد کاهش دادم.', ad)
  const [sql, tableau] = report.rows
  assert.equal(sql.status,'evidence')
  assert.equal(sql.line,2)
  assert.match(sql.quote,/کاهش دادم/)
  assert.match(sql.ad,/SQL reporting/)
  assert.equal(tableau.status,'missing')
  const excel = report.rows.find(r=>r.name==='Excel')
  assert.equal(excel.kind,'context')
  const noRequirements = review('تحلیلگر داده',{...ad,requiredSkills:[]})
  assert.ok(noRequirements.rows.every(r=>r.kind==='context'))
  assert.match(noRequirements.summary,/مشخص نشده/)
  assert.doesNotMatch(reviewNote(report),/ATS|درصد|[۰-۹0-9][٪%]/)
})

test('English goals, study, negative phrases, skill lists and actual actions are different',()=>{
  const text = 'I have no experience in Java. Currently learning Python. Looking for a SQL role.\nBuilt and deployed a JavaScript app for a large company.\nTableau'
  const {rows} = review(text,{requiredSkills:['Java','JavaScript','SQL','Python','Tableau']})
  assert.deepEqual(rows.map(r=>r.status),['negated','evidence','target','learning','mentioned'])
  const noSubstring = review('Built a JavaScript frontend and shipped a product.',{requiredSkills:['Java','JavaScript']})
  assert.deepEqual(noSubstring.rows.map(r=>r.status),['missing','evidence'])
})

test('Persian denials and alias evidence retain their sources, alternatives count once',()=>{
  const cv = 'با پایتون گزارش روزانه را تهیه کردم.\nتجربه SQL ندارم.\nدر حال یادگیری تبلو هستم.'
  const job = {alternativeSkillGroups:[['Java','Python']],preferredSkills:['SQL','Tableau']}
  const {rows} = review(cv,job)
  assert.equal(rows.length,3)
  assert.equal(rows[0].skill,'Python')
  assert.equal(rows[0].kind,'alternative')
  assert.match(rows[0].name,/Java یا Python/)
  assert.equal(rows[0].status,'evidence')
  assert.deepEqual(rows.slice(1).map(r=>r.status),['negated','learning'])
  const overlap = review(cv,{requiredSkills:['Python'],alternativeSkillGroups:[['Java','Python']]})
  assert.match(overlap.rows[1].name,/Java یا Python/)
})

test('short, conflicting, damaged or partial input never certifies missing qualifications',()=>{
  const tiny = review('مهندس داده',ad,{profile:{skills:['SQL'], edited:true}})
  assert.equal(tiny.rows[0].status,'unknown')
  assert.ok(tiny.warnings.length)
  const conflicting = review('Built a SQL dashboard for operations.\nNo experience with SQL.',ad)
  assert.equal(conflicting.rows[0].status,'unknown')
  assert.equal(conflicting.rows[0].conflict,1)
  for(const text of ['Broken PDF � and a few scattered words here', 'field '.repeat(15000)]) {
    const report = review(text,ad)
    assert.equal(report.rows[0].status,'unknown')
    assert.ok(report.warnings.length)
  }
  const pending = review('Built projects with a small engineering team.',ad,{profile:{extraction:{text:'pending'}}})
  assert.equal(pending.rows[0].status,'unknown')
  assert.match(pending.warnings[0],/فایل/)
})

test('one review cannot leak another, and exported notes omit CV quotations and contacts',()=>{
  const text = 'Built SQL reports for syntheticQA with qa@example.invalid and +98 911 000 0000'
  const a = review(text,ad)
  const b = review('Managed an operations team with no technical responsibilities.',ad)
  assert.doesNotMatch(a.rows[0].quote,/@|911/)
  assert.match(a.rows[0].quote,/syntheticQA/)
  const output = reviewNote(a,'یادداشت ساختگی برای تمرین')
  assert.match(output,/یادداشت ساختگی/)
  assert.doesNotMatch(output,/syntheticQA|911|example.invalid/)
  assert.equal(b.rows[0].status,'missing')
  assert.doesNotMatch(JSON.stringify(b),/syntheticQA|یادداشت ساختگی/)
})

test('a detached review clears its draft and has no active export action',()=>{
  const nodes = []
  const doc = {createElement(){const node={ownerDocument:doc,dataset:{},append(){},remove(){},replaceChildren(){}}
    nodes.push(node); return node}}
  const panel = createReview({...matcher, text:'Data Engineer', job:ad, container:doc.createElement()})
  const note = nodes.find(n=>n.className==='kc-review-note')
  const exportButton = nodes.find(n=>n.className?.includes('kc-review-export'))
  note.value='unsaved synthetic draft'
  panel.destroy()
  assert.equal(note.value,'')
  assert.equal(exportButton.onclick,null)
})

test('unstructured duties are writing prompts, never inferred requirements or export content',()=>{
  const text = 'پرستار بیمارستان با سابقه خدمت در بخش اورژانس'
  const {rows,prompt} = review(text,{title:'پرستار',description:'مراقبت از بیمار در بخش مراقبت‌های ویژه.'})
  assert.match(prompt,/مراقبت از بیمار/)
  assert.ok(rows.every(r=>r.kind==='context'))
  const report = review(text,{description:'پیگیری سفارش مشتریان و پاسخگویی به تماس تلفنی.'})
  assert.doesNotMatch(reviewNote(report),/پیگیری سفارش مشتریان/)
})
