import test from 'node:test'
import assert from 'node:assert/strict'
import site from '../dist/worker.js'
import {sampleFeed} from '../scripts/fixtures.js'
import {cloudFixture} from '../scripts/cloud-fixture.js'

const origin='https://cloud.example.org'
function submit(env,body={},headers={}){
  return site.fetch(new Request(origin+'/api/cloud',{
    method:'POST',headers:{origin,'Content-Type':'application/json',...headers},
    body:JSON.stringify({mode:'match',consent:'cloud-v1',text:'Data Analyst SQL CV_PRIVATE_MARKER',...body})
  }),{FEED:{fetch:async()=>Response.json(sampleFeed())},...env})
}
const answer=content=>Response.json({choices:[{message:{content:JSON.stringify(content)}}]})

test('AI gateway checks consent, origin, type, size and rate limits before inference',async()=>{
  let calls=0
  const env={...cloudFixture(),AI:{run:()=>{calls++}}}
  assert.equal((await submit(env,{consent:true})).status,400)
  assert.equal((await submit(env,{},{origin:'https://other.invalid'})).status,403)
  assert.equal((await submit(env,{},{'content-type':'text/plain'})).status,415)
  assert.equal((await submit(env,{text:'x'.repeat(32001)})).status,413)
  assert.equal((await submit({...env,KC_AI_LIMIT:{limit:async()=>({success:false})}})).status,429)
  assert.equal(calls,0)
})

test('Persian and English submissions get only active IDs and quoted evidence, without caching',async()=>{
  for(const [text,role] of [['کارشناس فروش با CRM','کارشناس فروش تلفنی'],['Data Analyst SQL','Data Analyst']]){
    const res=await submit(cloudFixture(),{text})
    assert.equal(res.status,200)
    assert.match(res.headers.get('cache-control'),/no-store/)
    const {profile,matches,analysis,matching}=await res.json()
    assert.equal(analysis,'workers-ai')
    assert.equal(matching,'workers-ai')
    assert.ok(profile.evidence.every(v=>text.includes(v)))
    assert.equal(matches.length,1)
    const feed=await (await site.fetch(new Request(origin+'/api/jobs'),{FEED:{fetch:async()=>Response.json(sampleFeed())}})).json()
    assert.equal(matches[0].id,feed.jobs.find(j=>j.title===role).id)
    assert.equal(matches[0].score,83)
  }
})

test('429, invalid generation and failed inference fall through to strictly free OpenRouter',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const data=JSON.parse(init.body)
    calls.push(url)
    assert.equal(init.redirect,'manual')
    if(url.includes('groq.com'))return new Response(null,{status:429})
    assert.equal(data.model,'openrouter/free')
    assert.deepEqual(data.provider.max_price,{prompt:0,completion:0,request:0})
    return answer({role:'Analyst',summary:'شرح',skills:['SQL','invented'],evidence:['invented','SQL'],tips:['ویرایش']})
  })
  const env={...cloudFixture(),GROQ_API_KEY:'fake',GEMINI_API_KEY:'fake',OPENROUTER_API_KEY:'fake',
    AI:{run:async()=>({response:'invalid JSON'})}}
  const r=await submit(env,{mode:'review'})
  assert.equal(r.status,200)
  const data=await r.json()
  assert.equal(data.analysis,'openrouter')
  assert.deepEqual(data.profile.skills,['SQL'])
  assert.deepEqual(data.profile.evidence,['SQL'])
  assert.equal(calls.length,2)
})

test('Gemini receives dictionary-only terms after matching outage and never sees CV or posting content',async t=>{
  const seen=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    seen.push([url,init.body])
    return Response.json({candidates:[{content:{parts:[{text:'{"matches":[]}' }]}}]})
  })
  const env=cloudFixture(),run=env.AI.run
  env.GEMINI_API_KEY='fake'
  env.AI.run=async(...args)=>{
    if(JSON.parse(args[1].messages[1].content).jobs)throw Error('quota')
    return run(...args)
  }
  const r=await submit(env)
  assert.equal(r.status,200)
  assert.equal((await r.json()).matching,'gemini')
  assert.equal(seen.length,1)
  assert.match(seen[0][0],/generativelanguage.googleapis.com/)
  assert.doesNotMatch(seen[0][1],/CV_PRIVATE_MARKER|شرکت نمونه|jobs.example.org/)
})

test('all provider failures and hallucinated vacancy IDs return no fallback',async()=>{
  const env=cloudFixture(),run=env.AI.run
  env.AI.run=async(...args)=>JSON.parse(args[1].messages[1].content).jobs?
    {response:{matches:[{i:900,score:99,why:'fabricated'}]}}:run(...args)
  for(const provider of [env,{...env,AI:null}]){
    const res=await submit(provider)
    assert.equal(res.status,503)
    assert.deepEqual(await res.json(),{error:'unavailable'})
  }
})

test('mixed-case provider citations preserve the candidate spelling and reject unsupported skills',async()=>{
  const env=cloudFixture(),run=env.AI.run
  env.AI.run=async(...args)=>{
    const value=await run(...args)
    if(value.response.matches)value.response.matches[0].hit=['sql','Power BI','PHP']
    return value
  }
  const r=await submit(env)
  assert.equal(r.status,200)
  assert.deepEqual((await r.json()).matches[0].hit,['SQL'])
})

test('a valid index with another vacancy title cannot produce a recommendation',async()=>{
  const env=cloudFixture(),run=env.AI.run
  env.AI.run=async(...args)=>{
    const value=await run(...args)
    if(value.response.matches)value.response.matches[0].title='Other vacancy'
    return value
  }
  assert.equal((await submit(env)).status,503)
})
