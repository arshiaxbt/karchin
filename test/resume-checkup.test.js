import test from 'node:test'
import assert from 'node:assert/strict'
import { roastResume, tailorBullets, renderRoastHtml } from '../web/roast.js'

const work = [
  'Data analyst',
  'Skills',
  'SQL, Python',
  'Projects',
  '2022/01 - 2023/12',
  '- Built a SQL report that removed manual review for the support team.',
  '- Created a dashboard for operators to find delayed deliveries across the supply network.',
  '- Published a shared guide for the dispatch team to document decisions during the weekly review.'
].join('\n')
const review = (text, skill, strictExact=false) => roastResume(text, {job:{requiredSkills:[skill]}, strictExact})

test('custom skills in learning and negative statements do not count as proof', () => {
  for (const phrase of ['FooDesk بلد نیستم','در حال یادگیری FooDesk','No experience with FooDesk','Currently learning FooDesk']) {
    for(const exact of [true,false]){
      const {jobMatch} = review(phrase, 'FooDesk', exact)
      assert.equal(jobMatch.directMatches.length,0,phrase)
      assert.ok(jobMatch.missingKeywords[0].note,phrase)
    }
  }
})

test('lack of a requirement cannot be covered by an adjacent technology', () => {
  const {jobMatch} = review('Skills\nVue, React بلد نیستم','React')
  assert.equal(jobMatch.directMatches.length + jobMatch.adjacentMatches.length,0)
  assert.ok(jobMatch.missingKeywords[0].note)
  const related = review('Skills\nVue','React')
  assert.equal(related.dimensions.jobAlignment.score,0)
})
test('real projects count like paid work, including outcomes without percentages', () => {
  const project = review(work, 'SQL')
  const paid = review(work.replace('Projects','Experience'), 'SQL')
  assert.ok(project.assessable)
  assert.equal(project.dimensions.impact.score,paid.dimensions.impact.score)
  assert.equal(project.dimensions.jobAlignment.score,100)
  assert.equal(project.jobMatch.directMatches[0].inExperience,true)
  assert.equal(project.quantifiedCount,0)
  assert.ok(project.metrics.outcomeCount>0)
  assert.ok(project.gentleNotices.some(x=>x.code==='missing_phone'))
  assert.ok(project.dimensions.impact.score>review(work.replace('Built','Planned to build'), 'SQL').dimensions.impact.score)
})
test('prefer applied bilingual evidence to a list and distinguish exact matching', () => {
  const cv = 'Skills\nPython\nProjects\n- با پایتون گزارش روزانه را برای تیم فروش خودکار کردم'
  assert.equal(review(cv,'Python').jobMatch.directMatches[0].inExperience,true)
  assert.equal(review(cv,'Python',true).jobMatch.directMatches[0].inExperience,false)
  const ml = review('Projects\n- Built a machine learning model for forecasting demand','Machine Learning')
  assert.ok(ml.jobMatch.directMatches[0].inExperience)
})
test('repeated bullets add no impact and backwards dates are flagged', () => {
  const report = roastResume(work.replace('2022/01','2024/01')+'\n'+work.split('\n')[5])
  assert.equal(report.metrics.duplicateCount,1)
  assert.equal(report.metrics.outcomeCount,1)
  assert.ok(report.quickWins.some(t=>t.id==='dates'))
  assert.ok(report.quickWins.some(t=>t.id==='duplicate'))
})
test('a job title alone cannot provide a reliable alignment score', () => {
  const report = roastResume(work,{job:{title:'Data Analyst'}})
  assert.equal(report.dimensions.jobAlignment.available,false)
})
test('short, corrupted or incomplete input must not display a quality number', () => {
  for (const cv of ['SQL developer', work+' ���', work+'\n'+'X'.repeat(5000), work+'\n'+' '.repeat(101000), work+'\n'+'a'.repeat(140000)]) {
    const report = roastResume(cv)
    assert.equal(report.assessable,false)
    const html = renderRoastHtml(report)
    assert.doesNotMatch(html,/کیفیت متن از/)
    assert.match(html,/بدون امتیاز/)
  }
})
test('review stays brief and escapes pasted content, without inventing evidence', () => {
  const job = {title:'<script>test</script>',requiredSkills:['FooDesk']}
  const report = roastResume(work,{job})
  assert.ok(report.quickWins.length>0&&report.quickWins.length<=3)
  const html = renderRoastHtml(report)
  assert.match(html,/&lt;script&gt;/)
  assert.doesNotMatch(html,/<script>|نقد ATS/)
  for(const item of tailorBullets(work,job).tailoredBullets){
    assert.ok(work.includes(item.sourceLine))
    assert.doesNotMatch(item.scaffold,/FooDesk/)
  }
})
