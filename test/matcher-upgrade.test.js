import test from 'node:test'
import assert from 'node:assert/strict'
import { jobs, rank, analyzeProfile } from '../web/matcher.js'
import { sampleFeed } from '../scripts/fixtures.js'

// Exercise the shared ranker directly on raw feed fields.
// Generated roles only. Do not fetch, store or publish employer datasets.
const feed = sampleFeed().jobs
const analyst = feed.at(-1)
analyst.requiredSkills = ['SQL']
analyst.preferredSkills = ['Python']
analyst.requirements.minYears = 4
const variants = ['Learning & Development Lead','مدل‌های یادگیری ماشینی','برنامه‌نویس NET.','Full Stack Engineer','Full-Stack Engineer']
const extras = [...variants, ... ['تراشکار CNC','مدیر ارشد فناوری','Core System Engineer','Data Analyst Intern',
  'پزشک بیمارستان','پزشک عمومی','Backend Developer','کنترل کیفیت','کارگر نساجی',
  'مدافع توسعه‌دهندگان','Cloud Support Engineer','مونتاژکار']].map(title => ({title}))
jobs.push(...feed, ...extras)
const result = text => rank(text).find(row => row.j === analyst)

test('negative role preferences preserve positive accounting evidence', () => {
  for (const text of ['حسابدار هستم و برای کار در فروش تمایل ندارم','Accountant, not interested in sales']) {
    const rows = rank(text)
    assert.equal(rows[0]?.j.title,'حسابدار')
    assert.ok(rows.every(row => !row.j.title.includes('فروش')))
  }
  assert.equal(rank('کارشناس حسابداری با پنج سال سابقه. علاقه‌مند به یادگیری هستم.')[0]?.years,5)
})

test('current target supersedes history and respects hospital setting', () => {
  const rows = rank('پزشک عمومی، سابقه کار در بخش فروش دارو، فقط پزشک بیمارستان می‌خواهم')
  assert.equal(rows.length,1)
  assert.equal(rows[0].j.title,'پزشک بیمارستان')
  assert.equal(rank('حسابدار سابق، فقط مربی مهد کودک می‌خواهم').length,0)
})

test('technical aliases and exact titles work with optional fields absent', () => {
  for (const [q,title] of [['CNC machinist','تراشکار CNC'],['مدیر ارشد فناوری','مدیر ارشد فناوری'],
    ['Core System Engineer','Core System Engineer'],['Factory quality control','کنترل کیفیت'],
    ['ریسندگی','کارگر نساجی'],['developer relations','مدافع توسعه‌دهندگان'],
    ['پشتیبان ابری','Cloud Support Engineer'],['لحیم کاری و مونتاژ','مونتاژکار']]) {
    assert.equal(rank(q)[0]?.j.title,title)
  }
})

test('mandatory remote and internship constraints reject unknown and hybrid', () => {
  for(const q of ['تحلیلگر داده، فقط کار از راه دور','فقط دورکاری، تحلیلگر داده','Data analyst, remote only']) {
    assert.equal(rank(q).length,0)
  }
  assert.equal(rank('فقط کار از راه دور، مهندس DevOps')[0]?.j.title,'DevOps Engineer')
  assert.equal(rank('کارآموز تحلیل داده').length,1)
  assert.equal(rank('کارآموزی')[0]?.j.title,'Data Analyst Intern')
})

test('negation, future study and prior work are distinct evidence', () => {
  const confirmed = result('تحلیلگر داده، مسلط به SQL و Python')
  const denied = result('تحلیلگر داده، فاقد تسلط به SQL و Python')
  const study = result('تحلیلگر داده، قصد یادگیری SQL و Python را دارم')
  assert.equal(confirmed.reqHit[0],'SQL')
  assert.equal(confirmed.prefHit[0],'Python')
  assert.equal(denied.conflicts[0],'SQL')
  assert.equal(study.conflicts.length,0)
  assert.ok(confirmed.score > study.score && study.score > denied.score)
  for(const text of ['Data Analyst with SQL and currently learning Python','تحلیلگر داده، SQL بلدم و Python بلد نیستم']) {
    assert.equal(result(text).reqHit[0],'SQL')
    assert.equal(result(text).prefHit.length,0)
  }
  assert.equal(result('Data Analyst with no experience in SQL').reqHit.length,0)
  assert.equal(result('Data Analyst. Built dashboards using SQL').evidence[0].kind,'work')
  assert.ok(!analyzeProfile('Node.js').skills.includes('JavaScript'))
})

test('experience is relevant to the role and overlapping intervals count once', () => {
  assert.equal(result('هدف شغلی تحلیلگر داده. ۵ سال سابقه فروش').years,null)
  const dated = result('تحلیلگر داده ۱۳۹۸ تا ۱۴۰۱. تحلیلگر داده ۱۴۰۰ تا ۱۴۰۳.')
  assert.equal(dated.years,5)
  assert.ok(dated.approximateYears)
  const next = result('تحلیلگر داده ۱۳۹۹ تا ۱۴۰۲. ده سال سابقه فروش')
  assert.equal(next.years,3)
  assert.ok(next.short)
  assert.equal(analyzeProfile('سه سال سابقه حسابداری. ۱۰ سال سابقه برنامه‌نویسی. هدف شغلی فعلی توسعه بک‌اند است').years,10)
})

test('guest corrections can set or clear skills and override years', () => {
  const edited = rank('Data analyst, Python','Data analyst',{skills:['SQL'], years:6})[0]
  assert.equal(edited.reqHit[0],'SQL')
  assert.equal(edited.prefHit.length,0)
  assert.equal(edited.years,6)
  assert.equal(rank('Data analyst, SQL','Data analyst',{skills:[]})[0].reqHit.length,0)
  assert.equal(rank('Developer','Data analyst',{city:'کرج'}).length,0)
})

test('learning roles, trailing NET and hyphenation do not break literal title retrieval', () => {
  for (const title of variants) assert.equal(rank(title)[0]?.j.title,title)
})

test('a target requirement is distinct from evidence of an acquired skill', () => {
  const ad = { ...feed[1], title: 'کارشناس فروش', skills: ['SQL','CRM'], requiredSkills: ['SQL','CRM'] }
  jobs.push(ad)
  try {
    const row = rank('به دنبال کارشناس فروش با SQL، مسلط به CRM').find(r => r.j === ad)
    assert.ok(row)
    assert.deepEqual(row.reqHit, ['CRM'])
    assert.deepEqual(row.reqGap, ['SQL'])
  } finally { jobs.pop() }
})
