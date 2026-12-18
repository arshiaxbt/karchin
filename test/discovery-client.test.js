import test from 'node:test'
import assert from 'node:assert/strict'
import { jobs, rank, analyzeProfile, discoveryPlan } from '../web/matcher.js'
import { parseResumeProfile } from '../web/bilingual.js'
import { createDiscovery } from '../web/intake.js'
import { discoverySignals } from '../web/evidence.js'

const parse=raw=>parseResumeProfile(raw,{analyzeProfile})
const report={ok:true,role:'data analyst',basis:'inferred',evidence:['SQL'],signals:['dashboard']}

for(const text of [
  'سوابق شغلی\nساخت داشبورد فروش و پایش شاخص‌ها\nمهارت‌ها\nSQL\nPython بلد نیستم.\nدر حال یادگیری: Excel',
  'Work Experience\nBuilt sales dashboards\nSkills\nSQL\nNo experience with Python.\nLearning: Excel'
]){
  test('Discovery submits work cues and positive vocabulary only '+text.split('\n')[0],()=>{
    const raw='Example User, demo@example.invalid, +1 202 555 0148\n'+text+'\nEducation\nAccounting degree'
    const plan=discoveryPlan(parse(raw),'',discoverySignals)
    assert.ok(plan.body.signals.includes('dashboard'))
    assert.ok(plan.body.skills.includes('SQL'))
    assert.doesNotMatch(JSON.stringify(plan.body),/demo|user|555|Python|Excel|degree|account/i)
    assert.deepEqual(Object.keys(plan.body).sort(),['consent','role','signals','skills','target'])
    const result=plan.read(report)
    assert.equal(result.role,'data analyst')
    assert.match(result.description,/SQL/)
    assert.equal(plan.read({...report,evidence:['Python']}),null)
    assert.equal(plan.read({...report,role:'demo@example.invalid'}),null)
  })
}

test('A contradictory recommendation cannot override the candidate',()=>{
  const p=parse('Skills: SQL\nI do not want accounting jobs.')
  const accountant={...report,role:'accountant',signals:[]}
  const choice=discoveryPlan(p,'',discoverySignals)
  assert.equal(choice.read(accountant),null)
  const target=discoveryPlan(p,'data analyst',discoverySignals)
  assert.equal(target.read(accountant),null)
  assert.equal(target.read({...report,signals:[],role:target.body.target,basis:'target'}).role,target.body.target)
  assert.equal(discoveryPlan(p,'Private unnamed position',discoverySignals),null)
  const revised={...p,role:'',fieldEdits:['prole'],edited:true}
  assert.equal(discoveryPlan(revised,'',discoverySignals),null)
})

test('AI role can retrieve a missing title, without becoming skill evidence',()=>{
  const listing={title:'Data Analyst',company:'Sample',publicId:'ad1',city:'تهران',requirements:{},
    skills:[],requiredSkills:['SQL'],preferredSkills:[],alternativeSkillGroups:[],remote:true,workMode:'remote'}
  jobs.splice(0,jobs.length,listing,{...listing,publicId:'ad2',workMode:'onsite',remote:false})
  const cv='Built sales dashboards'
  assert.equal(rank(cv).length,0)
  const rows=rank(cv,'',{discoveryRole:'data analyst',remoteOnly:true})
  assert.equal(rows.length,1)
  assert.equal(rows[0].role.suggested,true)
  assert.deepEqual(rows[0].reqHit,[])
  assert.deepEqual(rows[0].reqGap,['SQL'])
  assert.deepEqual(rank(cv,'accountant',{discoveryRole:'data analyst',allowRelated:false}),[])
  assert.deepEqual(rank(cv+'\nNot interested in data analyst jobs.','',{discoveryRole:'data analyst'}),[])
})

test('Discovery requires a click, rejects a late response and falls back on quota failure',async t=>{
  const original={fetch:globalThis.fetch,document:globalThis.document}
  t.after(()=>{globalThis.fetch=original.fetch;if(original.document)globalThis.document=original.document;else delete globalThis.document})
  globalThis.document={documentElement:{dataset:{kcDiscover:'enabled'}}}
  const els={},$=id=>els[id]??={focus(){}}
  const msg=(id,value)=>{$(id).textContent=value}
  const outcomes=[],sent=[]
  let release
  globalThis.fetch=async (url,options)=>{
    sent.push([url,JSON.parse(options.body)])
    return new Promise(resolve=>{release=result=>resolve({ok:result.ok,json:async()=>result})})
  }
  const plan=discoveryPlan(parse('Built sales dashboards\nSkills: SQL'),'',
    discoverySignals)
  const ui=createDiscovery({$,msg,getPlan:()=>plan,ready:()=>true,done:r=>outcomes.push(r)})
  ui.preview()
  assert.equal(sent.length,0)
  const late=$('discoverOpt').onclick()
  assert.deepEqual(sent,[['/api/discover',plan.body]])
  ui.clear()
  release(report)
  await late
  assert.deepEqual(outcomes,[])
  ui.preview()
  const failed=$('discoverOpt').onclick()
  release({ok:false,reason:'limited'})
  await failed
  assert.equal(outcomes[0].failed,true)
  const ok=$('discoverOpt').onclick()
  release(report)
  await ok
  assert.equal(outcomes[1].role,'data analyst')
})
