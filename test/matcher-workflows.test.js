import test from 'node:test'
import assert from 'node:assert/strict'
import { jobs, rank, analyzeProfile, clean, skillMatch, skillKey } from '../web/matcher.js'

// Synthetic regression fixtures. These examples target known defects, not a population estimate.
function withVacancies(rows, fn) {
  const prior = jobs.splice(0, jobs.length, ...rows)
  try { fn() } finally { jobs.splice(0, jobs.length, ...prior) }
}
const role = 'Data Analyst'
const match = (cv, prefs) => rank(cv, role, prefs)[0]

test('technical names keep their token boundaries; adjacent JS frameworks do not imply JavaScript', () => {
  for (const [text, excluded] of [
    ['جاوا اسکریپت', 'Java'], ['JavaScript', 'Java'], ['Node.js React.js', 'JS'],
    ['جاوا اسکریپت جاوا اسکریپت', 'Java'], ['C++', 'C'], ['C#', 'C'],
    ['Go to market', 'Go'], ['R&D', 'R'], ['PostgreSQL', 'SQL'], ['MySQL', 'SQL'],
    ['WordPress', 'Word'], ['Java Script', 'Java'], ['ورد پرس', 'Word']
  ]) assert.equal(skillMatch(clean(text), excluded), false, text)
  for (const [text, explicit] of [
    ['React.js, JS', 'JavaScript'], ['Postgres', 'PostgreSQL'], ['کُوبِرنِتِیز', 'K8s'],
    ['سی شارپ', 'C#'], ['سی پلاس پلاس', 'C++'], ['ASP.NET', 'ASP.NET'],
    ['مديريت ارتباط با مشتري', 'CRM'], ['پردازش با زبان آر', 'R'], ['پاور بی‌آی', 'Power BI']
  ]) assert.ok(skillMatch(clean(text), explicit), text)
  assert.equal(skillKey('یادگیری ماشین'), skillKey('ML'))
})

test('clauses split when the speaker changes intent, including Persian suffixes', () => {
  for (const [cv, proof, denied] of [
    ['به Node.js مسلط نیستم و React بلدم', 'React', 'Node.js'],
    ['فقط با اکسل کار کردم اما SQL کار نکرده‌ام', 'Excel', 'SQL'],
    ['پایتون را بلد نیستم و در SQL مهارت دارم', 'SQL', 'Python'],
    ['پایتون ندارم، تسلط به SQL', 'SQL', 'Python'],
    ['کار با CNC را بلدم ولی جوشکاری نکرده‌ام', 'CNC', 'جوشکاری'],
    ['I know SQL and have never used AWS', 'SQL', 'AWS'],
    ['I used PostgreSQL but not MySQL', 'PostgreSQL', 'MySQL'],
    ['I have SQL not Python', 'SQL', 'Python'],
    ['حسابداری بلدم، فروش تلفنی بلد نیستم', 'حسابداری', 'فروش تلفنی']
  ]) {
    const p = analyzeProfile(cv)
    assert.ok(p.skills.includes(proof), cv)
    assert.ok(p.negated.includes(denied), cv)
    assert.ok(!p.skills.includes(denied), cv)
  }
  assert.equal(analyzeProfile('Not only SQL but also Python').negated.length, 0)
})

test('study and target-only lists never add evidence; explicit new assertions still count', () => {
  for (const cv of ['دارم پایتون یاد می‌گیرم', 'I am exploring Python', 'می‌خواهم Python یاد بگیرم']) {
    const p = analyzeProfile(cv)
    assert.ok(p.learning.includes('Python'))
    assert.ok(!p.skills.includes('Python'))
  }
  for(const cv of [
    'هدف: Python Developer، مسلط به SQL',
    'I have SQL experience. Target role: Salesforce administrator, Python and Java',
    'هدف شغلی تحلیلگر داده با پایتون. مهارت‌ها: SQL'
  ]) {
    const p = analyzeProfile(cv)
    assert.ok(p.skills.includes('SQL'), cv)
    assert.ok(!p.skills.some(s=>['Salesforce','Python','Java'].includes(s)),cv)
  }
})

test('one hard requirement per equivalent label and per disjunction; no contextual bonus for another option', () => {
  const basic = { title:role, requiredSkills:['SQL'], alternativeSkillGroups:[['Python','R']], preferredSkills:['Power BI'] }
  const expanded = { ...basic, requiredSkills:['SQL','اس کیو ال','sql'],
    alternativeSkillGroups:[['Python','R','پایتون'],['زبان آر','پایتون']],
    preferredSkills:['پاور بی آی','Power BI','SQL','Python'], skills:['R','پایتون','Python','SQL'] }
  withVacancies([basic,expanded], () => {
    const rows=rank('SQL, Python, R, Power BI', role)
    assert.equal(rows.length, 2)
    assert.equal(rows[0].score, rows[1].score)
    for (const r of rows) {
      assert.deepEqual(r.reqHit,['SQL','Python'])
      assert.equal(r.prefHit.length,1)
      assert.equal(r.hit.length,3)
      assert.equal(r.alternatives.length,1)
      assert.deepEqual(r.alternatives[0].options,['Python','R'])
      assert.equal(r.alternatives[0].state,'met')
    }
  })
})

test('alternatives explain partial denial, uncertainty, learning, and full conflict independently', () => {
  withVacancies([{title:role,alternativeSkillGroups:[['Python','R']]}],()=>{
    const met=match('I used R but have no Python experience')
    assert.deepEqual(met.reqHit,['R'])
    assert.equal(met.alternatives[0].matched,'R')
    assert.deepEqual(met.alternatives[0].denied,['Python'])
    const unknown=match('No Python experience.')
    assert.equal(unknown.alternatives[0].state,'unknown')
    assert.deepEqual(unknown.conflicts,[])
    const learning=match('No Python. Currently learning R.')
    assert.equal(learning.alternatives[0].state,'learning')
    assert.deepEqual(learning.alternatives[0].learning,['R'])
    assert.deepEqual(learning.reqGap,['Python یا R'])
    const conflict=match('No experience with Python or R')
    assert.equal(conflict.alternatives[0].state,'conflict')
    assert.deepEqual(conflict.conflicts,['Python یا R'])
    assert.ok(met.score>learning.score && learning.score>conflict.score)
  })
})

test('aliases or the other half of an OR cannot generate a role out of one unrelated skill',()=>{
  withVacancies([
    {title:'Data Analyst',requiredSkills:['Excel','اکسل']},
    {title:'مدیر خرید',alternativeSkillGroups:[['Excel','Word'],['Word','اکسل']]},
    {title:'کارشناس مالی',alternativeSkillGroups:[['Excel','Word'],['Excel','SQL']]}
  ],()=>assert.deepEqual(rank('Excel'),[]))
})

test('bilingual occupation terms separate tax, finance, procurement, production, QC and technical languages',()=>{
  const pairs=[
    ["مشاور مالیاتی","Tax Specialist"],
    ["حسابدار","Accounts Receivable"],
    ["مسئول تدارکات","Procurement Specialist"],
    ["کارگر خط تولید","Production Operator"],
    ["جوشکار","Welder"],
    ["کنترل موجودی","Inventory Control Specialist"],
    ["کارشناس منابع انسانی","HR Specialist"],
    ["سرپرست تولید","Production Supervisor"],
    ["کارشناس فروش حضوری","Field Sales Representative"],
    ["Java Developer","برنامه نویس جاوا"],
    ["JavaScript Developer","برنامه‌نویس جاوا اسکریپت"],
    ["Python Engineer","توسعه‌دهنده پایتون"],
    ["مدیر کنترل کیفیت","Quality Inspector"],
    ["تکنسین تعمیرات صنعتی","Maintenance Technician"]
  ]
  withVacancies(pairs.map(([,title])=>({title})),()=>{
    for (const [query,title] of pairs) assert.equal(rank(query)[0]?.j.title,title,query)
    assert.equal(rank('Java Developer').some(r=>r.j.title==='برنامه‌نویس جاوا اسکریپت'),false)
    assert.equal(rank('برنامه‌نویس جاوا اسکریپت').some(r=>r.j.title==='برنامه نویس جاوا'),false)
  })
})

test('remote, city and compensation gates apply before any skill bonus',()=>{
  const common={title:role,city:'کرج',workMode:'remote',compensation:{currency:'IRT',period:'month',min:22_000_000},requiredSkills:['SQL']}
  withVacancies([common,{...common,city:'تهران'},{...common,workMode:'hybrid',remote:true},
    {...common,workMode:null},{...common,compensation:null},{...common,expired:true}],()=>{
    const rs=rank('SQL',role,{city:'کرج',remoteOnly:true,minSalary:20_000_000})
    assert.equal(rs.length,1)
    assert.equal(rs[0].j,common)
  })
})

test('quoted vacancy requirements and study plans never stand in for proficiency',()=>{
  for(const text of [
    'Requirements: Docker, AWS',
    'AWS required by client, Docker optional',
    'وظیفهٔ من پشتیبانی بود. در آگهی Docker و AWS خواسته شده.',
    'I have not yet worked with Docker',
    'Python را در حال یادگیری هستم',
    'در حال یادگیری Python و R هستم'
  ]){
    const summary=analyzeProfile(text)
    assert.ok(!summary.skills.some(k=>['Docker','AWS','Python','R'].includes(k)), text)
  }
  const p=analyzeProfile('Docker in production; planning to study AWS')
  assert.deepEqual(p.skills,['Docker'])
  assert.deepEqual(p.learning,['AWS'])
  assert.equal(analyzeProfile('تحلیلگر داده، فقط غیرحضوری').remoteOnly,true)
})

test('distinct product, industrial, planning and training occupations survive mixed-language queries',()=>{
  const examples=[
    ['Industrial designer','طراح صنعتی'],
    ['Product designer','طراح محصول'],
    ['Production planning','برنامه‌ریز تولید'],
    ['Production operator','کارگر خط تولید'],
    ['CRM manager','مدیر ارتباط با مشتریان'],
    ['Market researcher','کارشناس تحلیل بازار'],
    ['Learning and Development Specialist','کارشناس آموزش و توسعه']
  ]
  withVacancies(examples.map(([,title])=>({title})),()=>{
    for(const [query,title] of examples)assert.equal(rank(query)[0]?.j.title,title)
  })
})
