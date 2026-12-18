import test from 'node:test'
import assert from 'node:assert/strict'
import site from '../dist/worker.js'
import { discoverySignals, discoveryActivities } from '../web/evidence.js'

const origin='https://example.org'
const data={consent:true,target:'',role:'',skills:['SQL','Power BI'],signals:['dashboard']}
const vec=(x,y)=>[x,y,...Array(1022).fill(0)]

function setup(winner='data analyst') {
  const calls=[],keys=[]
  const env={
    KC_AI_FREE:'bge-m3-v1',
    KC_AI_LIMIT:{async limit({key}){keys.push(key);return {success:true}}},
    FEED:{async fetch(){throw Error('not a job lookup')}},
    KC_INDEX:{prepare(){throw Error('no D1 on discovery')}},
    AI:{async run(model,{text}){
      assert.equal(model,'@cf/baai/bge-m3')
      assert.ok(Array.isArray(text)&&text.length>=2&&text.length<=9)
      calls.push(text)
      return {data:text.map((s,i)=>i===0||s.split(',')[0]===winner?vec(1,0):vec(0,1))}
    }},
    get OWNER_DB(){throw Error('must not inspect the owner')}
  }
  async function send(input=data,headers={}) {
    const req=new Request(origin+'/api/discover',{method:'POST',
      headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...headers},
      body:JSON.stringify(input)})
    const res=await site.fetch(req,env)
    assert.match(res.headers.get('Cache-Control'),/no-store/)
    return {status:res.status,...await res.json()}
  }
  return {calls,keys,env,send}
}

test('discovery compares professional activities from English and Persian text without job titles',async()=>{
  for (const [role,fa,en] of [
    ['data analyst','ساخت داشبورد فروش و پایش شاخص‌ها','Built sales dashboards'],
    ['accountant','ثبت اسناد مالی و مغایرت گیری بانکی','Posted journal entries and reconciled bank accounts'],
    ['nurse','پایش علائم حیاتی بیماران','Monitored patient vital signs'],
    ['storekeeper','کنترل موجودی انبار','Tracked inventory'],
    ['teacher','تهیه طرح درس','Prepared lesson plans'],
    ['frontend developer','پیاده‌سازی صفحات وب','Built responsive web interfaces'],
    ['welder','جوشکاری قطعات فلزی','Welded steel parts']
  ]) {
    const {calls,send}=setup(role)
    for (const text of [fa,en]) {
      const signals=discoverySignals('demo@example.org +98-00000000\n'+text).map(x=>x.id)
      assert.ok(signals.length>0,role)
      const res=await send({...data,skills:[],signals})
      assert.equal(res.status,200,role)
      assert.equal(res.basis,'inferred')
      assert.equal(res.role,role)
      assert.deepEqual(res.signals,signals)
      assert.deepEqual(res.evidence,[])
    }
    assert.deepEqual(calls[0],calls[1])
    assert.doesNotMatch(JSON.stringify(calls),/@|00000000/)
  }
  assert.equal(new Set(discoveryActivities.map(x=>x.id)).size,51)
  assert.equal(new Set(discoveryActivities.map(x=>x.role)).size,49)
})

test('AI scores decide between plausible roles without adding skills or overriding explicit goals',async()=>{
  for (const role of ['data analyst','accountant']) {
    const {send,calls}=setup(role)
    const result=await send({...data,signals:['dashboard','books']})
    assert.equal(result.role,role)
    assert.deepEqual(result.evidence,role==='accountant'?[]:data.skills)
    assert.deepEqual(result.signals,[role==='accountant'?'books':'dashboard'])
    assert.equal(calls.length,1)
  }
  const {send}=setup('accountant')
  const target=await send({...data,target:'Data Analyst',role:'accountant',signals:['books']})
  assert.equal(target.role,'Data Analyst')
  assert.equal(target.basis,'target')
  assert.deepEqual(target.signals,[])
  const observed=await send({...data,role:'حسابدار',signals:[]})
  assert.equal(observed.role,'حسابدار')
  assert.equal(observed.basis,'observed')
})

test('negations, aspiration, unconfirmed tasks, low similarity and generic skills cannot invent a role',async()=>{
  for (const text of ['هیچ وقت داشبورد نساخته‌ام','ساخت داشبورد را بلد نیستم','قصد یادگیری ثبت اسناد مالی دارم',
    'می‌خواهم ساخت داشبورد را یاد بگیرم','در حال یادگیری پایش علائم حیاتی هستم',
    'Never built dashboards','I am learning how to build dashboards','I have not posted journal entries',
    'No experience. I want to learn how to reconcile bank accounts']) {
    assert.deepEqual(discoverySignals(text),[],text)
  }
  const {calls,send}=setup('unsupported')
  for (const skills of [[],['SQL'],['Excel','Office']]) {
    assert.equal((await send({...data,skills,signals:[]})).status,422)
  }
  assert.equal(calls.length,0)
  assert.deepEqual(await send(),{status:422,ok:false,reason:'insufficient'})
  assert.equal(calls.length,1)
})

test('only opt-in, exact reviewed vocabulary and same-origin requests reach inference',async()=>{
  const {calls,keys,send,env}=setup()
  for (const bad of [{consent:false},{cv:'test'},{role:'arbitrary string'},{target:'test@demo.com'},
    {skills:['SQL','SQL']},{skills:['999']},{skills:[{}]},{signals:['contact']},
    {signals:['books','books']},{signals:discoveryActivities.slice(0,9).map(x=>x.id)}]){
    assert.equal((await send({...data,...bad})).status,400)
  }
  assert.equal((await send(data,{Origin:'https://other.invalid'})).status,403)
  assert.equal((await send({...data,raw:'X'.repeat(17000)})).status,413)
  assert.equal(calls.length+keys.length,0)
  env.KC_AI_LIMIT.limit=async()=>({success:false})
  assert.equal((await send()).status,429)
  assert.equal(calls.length,0)
  env.KC_AI_LIMIT.limit=async()=>({success:true})
  env.AI.run=async()=>({data:[[1]]})
  assert.equal((await send()).status,503)
  env.AI.run=async()=>{throw Error('3036 PRIVATE')}
  assert.deepEqual(await send(),{status:429,ok:false,reason:'limited'})
  delete env.KC_AI_FREE
  assert.equal((await send()).status,503)
})
