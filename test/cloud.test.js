import test from 'node:test'
import assert from 'node:assert/strict'
import site from '../dist/worker.js'
import {sampleFeed} from '../scripts/fixtures.js'
import {cloudFixture} from '../scripts/cloud-fixture.js'
import {mockIndex} from '../scripts/fixtures-index.js'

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
    const {profile,matches,analysis,matching,listings}=await res.json()
    assert.equal(analysis,'workers-ai')
    assert.equal(matching,'workers-ai')
    assert.ok(profile.evidence.every(v=>text.includes(v)))
    assert.equal(matches.length,1)
    const feed=await (await site.fetch(new Request(origin+'/api/jobs'),{FEED:{fetch:async()=>Response.json(sampleFeed())}})).json()
    assert.equal(matches[0].id,feed.jobs.find(j=>j.title===role).id)
    assert.equal(matches[0].score,83)
    assert.deepEqual(listings.map(j=>j.id),[matches[0].id])
    assert.equal(listings[0].title,role)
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
  assert.equal(calls.length,3)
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
  assert.equal(seen.length,2)
  for(const [url,body] of seen){
    assert.match(url,/generativelanguage.googleapis.com/)
    assert.doesNotMatch(body,/CV_PRIVATE_MARKER|شرکت نمونه|jobs.example.org/)
  }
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

function largeFeed(count,review){
  const feed=sampleFeed(),base=feed.jobs[1],env=cloudFixture()
  feed.jobs=Array.from({length:count},(_,i)=>({...base,company:'Company '+i,title:'Role '+i,url:base.url+'-'+i}))
  env.FEED={fetch:async()=>Response.json(feed)}
  env.AI.run=async(_,input)=>{
    const {cv,jobs,receipt}=JSON.parse(input.messages[1].content)
    if(cv)return {response:{role:'CRM',skills:['CRM'],summary:'خلاصه',tips:['ویرایش']}}
    return {response:{receipt,...await review(jobs)}}
  }
  return {env,feed}
}

test('entire feed reaches the model, including weak and repeated titles, without a return quota',async()=>{
  const seen=new Set()
  const {env,feed}=largeFeed(9630,jobs=>{
    for(const j of jobs)seen.add(j[2])
    return {matches:jobs.filter(j=>j[1]==='Repeated'||j[1]==='Role 9629')
      .map(j=>[j[0],81,1])}
  })
  for(const j of feed.jobs.slice(0,1000))j.title='Repeated'
  const result=await (await submit(env,{text:'CRM'})).json()
  assert.equal(result.coverage,9630)
  assert.equal(seen.size,9630)
  assert.equal(new Set(result.reviewedIds).size,9630)
  assert.equal(result.partial,false)
  assert.equal(result.matches.length,1001)
  assert.ok(result.listings.some(j=>j.title==='Role 9629'))
})

test('no supported job after both attempts stays empty, with remote-only eligibility enforced',async()=>{
  const env=cloudFixture(),batches=[]
  env.AI.run=async(_,input)=>{
    const {cv,jobs}=JSON.parse(input.messages[1].content)
    if(cv)return {response:{role:'Violinist',remoteOnly:true,summary:'موسیقی',skills:['violin'],tips:['اجراها']}}
    batches.push(jobs)
    return {response:{matches:[]}}
  }
  const r=await submit(env,{text:'Teaching violin. Remote only.'})
  const data=await r.json()
  assert.equal(r.status,200)
  assert.equal(data.coverage,2)
  assert.equal(batches.length,2)
  for(const jobs of batches)assert.deepEqual(jobs.map(j=>j.title),['کارشناس فروش تلفنی','DevOps Engineer'])
  assert.deepEqual(data.matches,[])
})

test('temporary feed failure retries only the feed, persistent failure never becomes an empty match',async()=>{
  for(const recover of [true,false]){
    let reads=0,reviews=0
    const env=cloudFixture(),run=env.AI.run
    env.FEED={fetch:async()=>++reads===2&&recover?Response.json(sampleFeed()):new Response(null,{status:503})}
    env.AI.run=async(...args)=>{
      if(JSON.parse(args[1].messages[1].content).cv)reviews++
      return run(...args)
    }
    const r=await submit(env)
    assert.equal(reads,2)
    assert.equal(reviews,1)
    assert.equal(r.status,recover?200:503)
    if(recover)assert.equal((await r.json()).matches.length,1)
    else assert.deepEqual(await r.json(),{error:'feed'})
  }
})

test('verified Persian skill citations can match the English spelling on a posting',async()=>{
  const env=cloudFixture(),feed=sampleFeed()
  feed.jobs[0].requiredSkills=['Excel']
  feed.jobs[0].evidenceVersion=3
  env.FEED={fetch:async()=>Response.json(feed)}
  env.AI.run=async(_,input)=>{
    const {cv,jobs}=JSON.parse(input.messages[1].content)
    if(cv)return {response:{role:'حسابدار',summary:'حسابداری',skills:['اکسل'],tips:['گزارش']}}
    return {response:{matches:[{i:0,title:jobs[0].title,score:85,why:'اکسل',hit:['Excel']}]}}
  }
  const r=await submit(env,{text:'حسابدار با مهارت اکسل'})
  const result=await r.json()
  assert.deepEqual(result.matches[0].hit,['اکسل'])
  assert.deepEqual(result.matches[0].reqHit,['Excel'])
  assert.deepEqual(result.matches[0].reqGap,[])
})

test('upload reuses the public list in memory and at the edge across isolates',async t=>{
  const original=globalThis.caches
  t.after(()=>{if(original)globalThis.caches=original;else delete globalThis.caches})
  const entries=new Map()
  globalThis.caches={default:{
    async put(key,res){entries.set(key.url,await res.json())},
    async match(key){if(entries.has(key.url))return Response.json(entries.get(key.url))}
  }}
  let reads=0
  const env={...cloudFixture(),FEED:{fetch:async()=>++reads===1?Response.json(sampleFeed()):new Response(null,{status:503})}}
  const pending=[]
  await site.fetch(new Request(origin+'/api/jobs?compact=1'),env,{waitUntil:p=>pending.push(p)})
  await Promise.all(pending)
  const warm=await submit(env)
  assert.equal(warm.headers.get('server-timing'),'jobs-memory')
  assert.equal((await warm.json()).matches.length,1)
  const jobs=[...entries.values()][0].jobs
  jobs[0].expiresAt=new Date(Date.now()-1000).toISOString()
  jobs[1].lastSeen=new Date(Date.now()-86401000).toISOString()
  const edge=await submit({...env,FEED:{...env.FEED}})
  assert.equal(edge.headers.get('server-timing'),'jobs-edge')
  const result=await edge.json()
  assert.equal(result.coverage,3)
  assert.equal(result.listings[0].title,'Data Analyst')
  assert.equal(reads,1)
  assert.equal(entries.size,1)
})

test('scheduled public snapshot survives a feed outage and expires independently of the listings',async t=>{
  const db=mockIndex(),env={...cloudFixture(),KC_INDEX:db,FEED:{fetch:async()=>Response.json(sampleFeed())}}
  t.after(()=>db.close())
  const run=env.AI.run
  env.AI.run=async(model,input)=>input.text?{data:input.text.map(()=>[1,...Array(1023).fill(0)])}:run(model,input)
  await site.scheduled({},env)
  env.FEED={fetch:async()=>new Response(null,{status:503})}
  const submitResult=await submit(env)
  assert.equal(submitResult.headers.get('server-timing'),'jobs-snapshot')
  assert.equal((await submitResult.json()).listings[0].title,'Data Analyst')
  const get=path=>site.fetch(new Request(origin+path),env)
  const backup=await get('/api/jobs?compact=1')
  assert.equal((await backup.json()).jobs.length,5)
  assert.equal((await get('/api/jobs')).status,503)
  const saved=await db.prepare('SELECT payload FROM kc_public_jobs_v1').all()
  assert.doesNotMatch(JSON.stringify(saved),/CV_PRIVATE_MARKER/)
  await db.prepare('UPDATE kc_public_jobs_v1 SET captured=0').run()
  assert.equal((await get('/api/jobs?compact=1')).status,503)
  assert.deepEqual(await (await submit(env)).json(),{error:'feed'})
})

test('a failed batch stays pending and retry sends only the outstanding live listings',async()=>{
  let failed=true
  const seen=[]
  const {env}=largeFeed(432,jobs=>{
    if(failed&&jobs[0][1]==='Role 1')throw Error('quota')
    seen.push(...jobs.map(j=>j[2]))
    return {matches:[[jobs[0][0],82,1]]}
  })
  const run=async resumeIds=>{
    const res=await submit(env,{text:'CRM',resumeIds},{Accept:'application/x-ndjson'})
    assert.match(res.headers.get('Cache-Control'),/no-store/)
    return (await res.text()).trim().split('\n').map(s=>JSON.parse(s))
  }
  const first=await run()
  assert.ok(first.at(-1).end.partial)
  assert.equal(first.at(-1).end.reviewed,288)
  const ids=first.flatMap(e=>e.ids||[])
  assert.equal(ids.length,288)
  failed=false
  const second=await run([...ids,'invalid',...ids])
  assert.equal(second[1].retained.length,288)
  assert.equal(second.at(-1).end.partial,false)
  assert.equal(second.flatMap(e=>e.ids||[]).length,144)
  assert.equal(new Set(seen).size,432)
  assert.equal(seen.length,432)
})

test('incomplete batch and incorrect job code are retried, no phantom recommendation or double count',async()=>{
  let calls=0
  const {env}=largeFeed(80,jobs=>{
    calls++
    if(calls===1)return {receipt:5,matches:[]}
    if(calls===2)return {matches:[[999999,99,1]]}
    return {matches:[]}
  })
  const {reviewed,matches,partial}=await (await submit(env,{text:'CRM'})).json()
  assert.equal(calls,5)
  assert.equal(reviewed,80)
  assert.equal(partial,false)
  assert.deepEqual(matches,[])
})

test('bilingual occupations require an actual excerpt before becoming search terms',async()=>{
  const env=cloudFixture()
  env.AI.run=async()=>({response:{occupations:[
    {fa:'کارشناس بیمه',en:'Insurance',quote:'فروش بیمه',keywords:['Insurance Sales']},
    {fa:'مدیر فروش',en:'Sales',quote:'مدیریت فروش'},
    {fa:'حسابدار',en:'Accountant',quote:'حسابداری',keywords:['حسابداری','Accounting']},
    null
  ],skills:[],summary:'دو نقش',tips:['شرح بیشتر']}})
  const res=await submit(env,{mode:'review',text:'تجربه مدیریت فروش و حسابداری'})
  const {profile}=await res.json()
  assert.equal(profile.role,'مدیر فروش')
  assert.deepEqual(profile.terms,['مدیر فروش','Sales','حسابدار','Accountant','حسابداری','Accounting'])
  assert.deepEqual(profile.evidence,['مدیریت فروش','حسابداری'])
})

test('a stalled model binding cannot hold up successful batches indefinitely',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {env}=largeFeed(432,jobs=>{
    if(jobs[0][1]==='Role 1')return new Promise(()=>{})
    return {matches:[[jobs[0][0],75,1]]}
  })
  const pending=submit(env,{text:'Accountant CRM'})
  await new Promise(resolve=>setImmediate(resolve))
  t.mock.timers.tick(30001)
  const data=await (await pending).json()
  assert.equal(data.partial,true)
  assert.equal(data.reviewed,288)
  assert.equal(data.matches.length,2)
})

test('fresh postings are embedded on demand, outages retain real coverage and no private text enters D1',async t=>{
  const db=mockIndex(),feed=sampleFeed(),env={...cloudFixture(),KC_INDEX:db,FEED:{fetch:async()=>Response.json(feed)}}
  t.after(()=>db.close())
  let quota=false,unavailable=false
  const run=env.AI.run
  env.AI.run=async(model,input)=>{
    if(!input.text){
      if(JSON.parse(input.messages[1].content).jobs&&unavailable)throw Error('offline')
      return run(model,input)
    }
    assert.ok(!input.text.join('').includes('CV_PRIVATE_MARKER'))
    if(quota&&input.text.some(s=>s.includes('Fresh title')))throw Error('quota')
    return {data:input.text.map(()=>[1,...Array(1023).fill(0)])}
  }
  await site.scheduled({},env)
  feed.jobs.push({...feed.jobs[1],title:'Fresh title',url:'https://jobs.example.org/new'})
  const complete=await (await submit(env)).json()
  assert.equal(complete.coverage,6)
  assert.equal(complete.compared,6)
  assert.equal(complete.semantic.order.length,6)
  quota=true
  unavailable=true
  const partial=await (await submit(env)).json()
  assert.equal(partial.partial,true)
  assert.equal(partial.compared,5)
  assert.equal(partial.coverage,6)
  assert.equal(partial.reviewed,0)
  assert.equal(partial.matches.length,0)
  assert.equal(partial.semantic.order.length,5)
  const {results}=await db.prepare('SELECT term FROM kc_bge_m3_v1').all()
  assert.doesNotMatch(JSON.stringify(results),/CV_PRIVATE_MARKER|Fresh title/)
})

test('model-specific free quota failover keeps original Persian PDF evidence',async t=>{
  const models=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.match(url,/^https:\/\/api\.groq\.com\//)
    models.push(JSON.parse(init.body).model)
    if(models.length===1)return new Response(null,{status:429})
    return answer({occupations:[{quote:'توسعه‌دهنده محصول',fa:'توسعه‌دهنده محصول',en:'Product Developer'},
      {quote:'مهندس داده',fa:'مهندس داده'}],summary:'خلاصه',skills:['نگارش فنی'],tips:['ویرایش']})
  })
  const r=await submit({...cloudFixture(),GROQ_API_KEY:'fake'},{mode:'review',text:'توسعهدهنده محصول با نگارش\nفنی'})
  const result=await r.json()
  assert.deepEqual(models,['openai/gpt-oss-120b','openai/gpt-oss-20b'])
  assert.deepEqual(result.profile.evidence,['توسعهدهنده محصول'])
  assert.deepEqual(result.profile.skills,['نگارش\nفنی'])
  assert.ok(!result.profile.terms.includes('مهندس داده'))
})

test('web scan rolls over to a fresh request with a verified profile and no second CV upload',async t=>{
  if(!crypto.subtle.timingSafeEqual){
    const {timingSafeEqual}=await import('node:crypto')
    Object.defineProperty(crypto.subtle,'timingSafeEqual',{value:timingSafeEqual,configurable:true})
    t.after(()=>delete crypto.subtle.timingSafeEqual)
  }
  const {env}=largeFeed(5200,()=>({matches:[]}))
  env.KC_SESSION_KEY='fixture-session-key'
  let profiles=0
  const run=env.AI.run
  env.AI.run=async(model,input)=>{
    if(JSON.parse(input.messages[1].content).cv)profiles++
    return run(model,input)
  }
  const accept={Accept:'application/x-ndjson'}
  const read=async r=>(await r.text()).trim().split('\n').map(l=>JSON.parse(l))
  const first=await read(await submit(env,{text:'CRM'},accept))
  assert.equal(first.at(-1).end.more,true)
  const {continuation}=first[0].meta
  const resumeIds=first.flatMap(e=>e.ids||[])
  const next={text:undefined,continuation,resumeIds}
  const bad={...continuation,profile:{...continuation.profile,role:'changed'}}
  assert.equal((await submit(env,{...next,continuation:bad},accept)).status,400)
  const last=await read(await submit(env,next,accept))
  assert.equal(last.at(-1).end.more,false)
  assert.equal(last.at(-1).end.partial,false)
  assert.equal(profiles,1)
  const ids=[...resumeIds,...last.flatMap(e=>e.ids||[])]
  assert.equal(ids.length,5200)
  assert.equal(new Set(ids).size,5200)
})
