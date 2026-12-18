import test from 'node:test'
import assert from 'node:assert/strict'
import { jobs, rank } from '../web/matcher.js'
import { createSemantic } from '../web/intake.js'

function listing(i, extra={}) {
  return {
    publicId:'ad'+i, title:'Data Analyst', company:'Sample '+i, city:'تهران',
    remote:true, workMode:'remote', checkedAt:'2026-01-01', requirements:{},
    skills:[], requiredSkills:[], preferredSkills:[], alternativeSkillGroups:[], ...extra
  }
}

for (const cv of ['تحلیلگر داده\nSQL, Power BI','Data Analyst\nSQL, Power BI']) {
  test('A result below eighth place can win and a new title can be discovered for '+cv.split('\n')[0],()=>{
    jobs.length=0
    for(let i=0;i<12;i++) jobs.push(listing(i))
    jobs.push(listing(12,{title:'Business Insights Specialist'}))
    const initial=rank(cv)
    assert.equal(initial.length,12)
    assert.equal(initial[11].j.publicId,'ad11')
    const semanticScores=new Map([['ad11',.97],['ad12',.84]])
    const rows=rank(cv,'',{semanticScores})
    assert.equal(rows[0].j.publicId,'ad11')
    assert.deepEqual(rows.filter(r=>!r.semantic).map(r=>r.j),initial.slice(0,11).map(r=>r.j))
    const related=rows.find(r=>r.j.publicId==='ad12')
    assert.ok(related.role.discovered)
    assert.equal(related.role.direct,false)
    assert.deepEqual(related.evidence,[])
    assert.equal(rank(cv,'Data Analyst',{semanticScores,allowRelated:false}).length,12)
    assert.equal(rank(cv,'',{semanticScores:new Map([['ad12',.64]])}).length,12)
  })
}

test('High similarity does not bypass hard conditions or a denied skill',()=>{
  const alt={title:'Commercial Insights Specialist'}
  const pay={currency:'IRT',min:25000000,period:'month'}
  jobs.splice(0,jobs.length,
    listing(1,{...alt,compensation:pay}),
    listing(2,{...alt,compensation:pay,remote:false,workMode:'onsite'}),
    listing(3,{...alt,compensation:pay,city:'یزد'}),
    listing(4,{...alt,compensation:pay,expired:true}),
    listing(5,{...alt,compensation:pay,closed:true}),
    listing(6,alt),
    listing(7,{...alt,compensation:pay,requiredSkills:['Python']})
  )
  const cv='تحلیلگر داده\nSQL و Power BI بلدم. Python بلد نیستم.'
  const prefs={minSalary:20000000,remoteOnly:true,city:'تهران'}
  const semanticScores=new Map(jobs.map(j=>[j.publicId,.97]))
  assert.deepEqual(rank(cv,'',prefs),[])
  const found=rank(cv,'',{...prefs,semanticScores})
  assert.deepEqual(found.map(r=>r.j.publicId),['ad1'])
})

test('All-scope consent works with zero lexical results and partial coverage, rejecting stale and invalid responses',async t=>{
  const elements=Object.fromEntries(['semantic','semanticOpt','semanticReset','semanticTerms','semanticStatus'].map(id=>[id,{focus(){}}]))
  const $=key=>elements[key], msg=(key,value)=>{$(key).textContent=value}
  const doc={documentElement:{dataset:{kcSemantic:'enabled'}}}
  const restore={document:globalThis.document,fetch:globalThis.fetch}
  t.after(()=>{globalThis.fetch=restore.fetch;if(restore.document)globalThis.document=restore.document;else delete globalThis.document})
  globalThis.document=doc
  const emitted=[]
  let output
  globalThis.fetch=async (url,options)=>{
    emitted.push(JSON.parse(options.body))
    return {ok:true,json:async()=>output}
  }
  const semantic=createSemantic({$,msg,fa:String,clean:s=>s,roleIndex:[],canonicalSkillIndex:[['SQL','SQL']],paint(){}})
  const profile={skills:['SQL','not-sent@example.org'],role:'personal details'}
  const ads=[listing(1),listing(2)]
  const prepare=()=>semantic.prepare(ads,profile,'')
  assert.equal(prepare(),null)
  assert.equal($('semantic').hidden,false)
  assert.equal(emitted.length,0)
  $('semantic').open=true
  output={ok:true,total:2,indexed:1,pending:1,scores:[{id:'ad2',similarity:.91}]}
  await $('semanticOpt').onclick()
  assert.deepEqual(emitted,[{consent:true,role:'',skills:['SQL'],scope:'all'}])
  assert.deepEqual([...prepare()],[['ad2',.91]])
  assert.match($('semanticStatus').textContent,/1 از 2/)
  assert.match($('semanticStatus').textContent,/آماده‌سازی/)
  $('semanticReset').onclick()
  assert.equal(prepare(),null)
  for(const scores of [[{id:'gone',similarity:.96}],[{id:'ad1',similarity:1.1}],[{id:'ad1',similarity:.89},{id:'ad1',similarity:.98}]]){
    output={ok:true,total:2,indexed:scores.length,pending:2-scores.length,scores}
    await $('semanticOpt').onclick()
    assert.equal(prepare(),null)
    assert.match($('semanticStatus').textContent,/ترتیب عادی حفظ شد/)
  }
})
