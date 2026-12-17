import test from 'node:test'
import assert from 'node:assert/strict'
import { parseResumeProfile } from '../web/bilingual.js'
import { analyzeProfile, rank, jobs, absorb } from '../web/matcher.js'

const parse = raw => parseResumeProfile(raw, { analyzeProfile, now: '2025-01-10T00:00:00Z' })
const fa = dates => 'تحلیلگر داده\nسوابق شغلی\nتحلیلگر داده | '+dates+'\nمهارت‌ها\nSQL، Python، Power BI\nتحصیلات\n۱۳۹۴ تا ۱۳۹۸'
const en = dates => 'Data Analyst\nWork Experience\nData Analyst | '+dates+'\nSkills\nSQL, Python, Power BI\nEducation\n2016-01 – 2020-01'

test('Persian and English FoundRole cases retain the same evidence across calendar and digit variants', () => {
  for (const [source, title] of [
    [fa('2022-01 - 2024-01'), 'تحلیلگر داده'],
    [fa('۱۴۰۰/۱۰ تا ۱۴۰۲/۱۰'), 'تحلیلگر داده'],
    [fa('دی ۱۴۰۰ تا دی ۱۴۰۲'), 'تحلیلگر داده'],
    [fa('ژانویه ٢٠٢٢ تا ژانویه ٢٠٢٤'), 'تحلیلگر داده'],
    [en('January 2022 – January 2024'), 'Data Analyst'],
    [en('Jan. 2022 through Jan. 2024'), 'Data Analyst'],
    [en('2022-01-01 to 2024-01-01'), 'Data Analyst'],
    [en('01/2022 to 01/2024'), 'Data Analyst']
  ]) {
    const p = parse(source)
    assert.equal(p.role,title)
    assert.equal(p.months,24)
    assert.equal(p.years,2)
    assert.equal(p.approximateYears,false)
    assert.equal(p.dates.length,1)
    assert.equal(p.primaryLanguage,title==='Data Analyst'?'en':'fa')
    assert.deepEqual(p.skills.sort(),['Power BI','Python','SQL'])
    assert.ok(p.sections.education && p.sections.skills && p.sections.experience)
  }
})

test('exclusive end month, overlaps, current dates, gaps and work scope', () => {
  assert.equal(parse(en('Jan 2022 – Present')).months,36)
  assert.equal(parse(fa('دی ۱۴۰۰ تا اکنون')).months,36)
  assert.equal(parse(en('2020-03 – 2023-02\n2021/03 – 2024/01')).months,46)
  assert.equal(parse(fa('دی ۱۴۰۰ تا دی ۱۴۰۲\n2022-01 - 2024-01')).months,24)
  assert.equal(parse(en('2018/01 - 2019/01\n2021/01 - 2022/01')).months,24)
  const p = parse('Data Analyst\nWork History\n2018/01 - 2020/01\nAccountant\n2020/01 - 2023/01')
  assert.equal(p.roleYears,2)
  assert.equal(p.totalYears,5)
  assert.equal(parse(en('2020 - 2022')).approximateYears,true)
  for(const dates of ['2022-13 - 2024-01','2024/01 – 2022/01','2023 – 1402','2035/01 – 2036/05']){
    assert.equal(parse(en(dates)).years,null)
  }
})

test('recognize editable inline sections and exclude academic dates and non-work projects', () => {
  const p = parse('عنوان شغلی: کارشناس تحلیل داده\nخلاصه: نمونه\nمهارت‌ها: SQL\nسوابق تحصیلی: ۱۳۹۵ تا ۱۳۹۹\nپروژه‌ها: Python 2021/01 - 2023/01\nزبان‌ها: فارسی')
  assert.equal(p.sections.header,'کارشناس تحلیل داده')
  assert.equal(p.sections.summary,'نمونه')
  assert.equal(p.sections.skills,'SQL')
  assert.equal(p.sections.languages,'فارسی')
  assert.equal(p.months,null)
  assert.deepEqual(p.dates,[])
  assert.equal(parse('Data Analyst\nEducation\n2016-01 - 2020-01').years,null)
  assert.equal(parse('تحلیلگر داده\nتحصیلات: ۱۳۹۵ تا ۱۳۹۹').years,null)
  assert.equal(parse('').years,null)
})

test('negations, learning and desired roles do not become claimed skills or prior experience', () => {
  for (const source of [
    'Data Analyst\nWork Experience\n2022-01 - 2024-01\nNo experience with Java\nCurrently learning Python\nSkills: SQL\nCareer Objective: Backend Developer with Go, Rust',
    'تحلیلگر داده\nسوابق کاری\nدی ۱۴۰۰ تا دی ۱۴۰۲\nJava بلد نیستم\nدر حال یادگیری Python\nمهارت‌ها: SQL\nهدف شغلی: مهندس داده با Go، Rust'
  ]) {
    const p = parse(source)
    assert.deepEqual(p.skills,['SQL'])
    assert.ok(p.negated.includes('Java'))
    assert.ok(p.learning.includes('Python'))
    assert.equal(p.years,null)
    assert.equal(p.totalYears,2)
  }
})

test('a cleared field stays cleared and an edited search is independent of the earlier profile', () => {
  const original=jobs.slice()
  const data = [
    {id:'kc_0123456789abcdef',title:'Data Analyst',city:'تهران',requiredSkills:['SQL']},
    {title:'Accountant',city:'تهران',requiredSkills:['Excel']},
    {title:'Accountant',city:'کرج',requiredSkills:['Excel']}
  ]
  const rows=absorb({jobs:data.map((x,i)=>({...x,company:'Synthetic',url:'https://example.org/jobs/'+i}))})
  assert.equal(rows[0].publicId,data[0].id)
  try {
    jobs.splice(0,jobs.length,...rows)
    const raw='Data Analyst in Tehran with 5 years experience in SQL\nSeeking Data Analyst'
    const cleared={evidenceRole:'',skills:[],evidenceCity:''}
    assert.deepEqual(rank(raw,'',cleared),[])
    const edits={...cleared,evidenceRole:'Accountant',skills:['Excel']}
    const result=rank(raw,'',edits)
    assert.equal(result.length,2)
    assert.deepEqual(result,rank('Other profile in Karaj with Java','',edits))
    assert.ok(result.every(x=>!x.location && x.hit.includes('Excel') && !x.hit.includes('SQL')))
    assert.equal(rank(raw,'',{...edits,evidenceCity:'Tehran'})[0].location,true)
    assert.equal(rank(raw,'',{...edits,city:'کرج'})[0].j.city,'کرج')
    const forced=rank(raw,'Data Analyst',cleared)
    assert.equal(forced[0].j.title,'Data Analyst')
    assert.deepEqual(forced[0].reqGap,['SQL'])
  } finally {
    jobs.splice(0,jobs.length,...original)
  }
})

test('flattened PDF headings, degree lines and desired roles are not work dates', () => {
  const cases=[
    ['Data Analyst\nWork History\nData Analyst Nov 2019 - Dec 2021\nEducation 2014/01 - 2018/01',25],
    ['Data Analyst\nWork Experience\nData Analyst | January 2022 – January 2024\nCertifications 2020/01 - 2021/01',24],
    ['تحلیلگر داده\nکارشناسی ۱۳۹۰ تا ۱۳۹۴\nتحلیلگر داده ۱۴۰۰ تا ۱۴۰۲',24],
    ['تحلیلگر داده\nکارشناسی ارشد حسابداری ۱۳۹۰ تا ۱۳۹۴\n۱۴۰۰ تا ۱۴۰۲',24],
    ['Data Analyst\nBSc in Economics 2016/01 - 2020/01\n2021/01 - 2022/01',12],
    ['Interested in Data Analyst 2010 - 2015',null]
  ]
  for (const [source,months] of cases) {
    const result=parse(source)
    assert.equal(result.months,months)
    assert.equal(result.intervals.length,months===null?0:1)
  }
})
