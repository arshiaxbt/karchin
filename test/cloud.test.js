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

test('a late title survives generic mentions and an empty search gets a second opinion without re-reading the CV',async()=>{
  const feed=sampleFeed(),example=feed.jobs[1]
  feed.jobs=Array.from({length:65},(_,i)=>({...example,title:'پشتیبانی محصول '+i,description:'فروش تلفنی CRM',url:example.url+'-'+i}))
  feed.jobs.push({...example,title:'کارشناس فروش تلفنی'})
  const env=cloudFixture(),batches=[]
  let reviews=0
  env.FEED={fetch:async()=>Response.json(feed)}
  env.AI.run=async(_,input)=>{
    const {cv,jobs}=JSON.parse(input.messages[1].content)
    if(cv){
      reviews++
      return {response:{role:'کارشناس فروش تلفنی',terms:['فروش تلفنی','پشتیبانی محصول'],summary:'فروش',skills:['CRM'],tips:['شرح پروژه']}}
    }
    batches.push(jobs)
    if(batches.length<=3)return {response:{matches:[]}}
    const j=jobs.find(j=>j.title==='کارشناس فروش تلفنی')
    return {response:{matches:[{i:j.i,title:j.title,score:71,why:'فروش تلفنی',hit:['CRM']}]}}
  }
  const r=await submit(env,{text:'کارشناس فروش تلفنی با CRM'})
  const data=await r.json()
  assert.equal(r.status,200)
  assert.equal(reviews,1)
  assert.equal(batches.length,4)
  assert.equal(batches[0][0].title,'کارشناس فروش تلفنی')
  assert.ok(batches[1].some(j=>!batches[0].some(prev=>prev.title===j.title)))
  assert.equal(data.matches.length,1)
  assert.equal(data.matches[0].score,71)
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

test('multi-role CV reaches later batches despite early hits, merges scores and tolerates a failed batch',async()=>{
  for(const outage of [false,true]){
    const feed=sampleFeed(),base=feed.jobs[1],env=cloudFixture()
    feed.jobs=Array.from({length:85},(_,i)=>({...base,title:i===84?'توسعه کسب و کار':'طراح محصول '+i,url:base.url+'-'+i}))
    env.FEED={fetch:async()=>Response.json(feed)}
    const seen=new Set()
    let reviews=0
    env.AI.run=async(_,input)=>{
      const {cv,jobs}=JSON.parse(input.messages[1].content)
      if(cv){
        reviews++
        return {response:{role:'طراح محصول',terms:['طراح محصول',...Array(9).fill(0).map((_,i)=>'Title '+i),'توسعه کسب‌وکار'],skills:['CRM'],summary:'طراحی',tips:['ویرایش']}}
      }
      for(const j of jobs)seen.add(j.title)
      if(outage&&jobs[0].title.endsWith('19'))throw Error('quota')
      return {response:{matches:jobs.slice(0,10).map(j=>({i:j.i,title:j.title,score:j.title.endsWith('39')?97:76,why:'سابقهٔ مرتبط',hit:[]}))}}
    }
    const res=await submit(env,{text:'طراح محصول، توسعه کسب‌وکار با CRM'})
    const {matches,listings,reviewed,reviewedIds,partial}=await res.json()
    assert.equal(new Set(reviewedIds).size,reviewed)
    assert.ok(matches.every(m=>reviewedIds.includes(m.id)))
    assert.equal(partial,outage)
    assert.equal(res.status,200)
    assert.equal(reviews,1)
    assert.equal(seen.size,60)
    assert.ok(seen.has('توسعه کسب و کار'))
    assert.equal(reviewed,outage?40:60)
    assert.equal(matches.length,outage?20:30)
    assert.equal(matches[0].score,97)
    assert.equal(new Set(listings.map(j=>j.id)).size,matches.length)
  }
})

test('title searches rotate boards, preserve AI roles and avoid substring hits for short skills',async()=>{
  const feed=sampleFeed(),base=feed.jobs[1],env=cloudFixture()
  feed.sources.push({...feed.sources[0],source:'second',hostname:'careers.example.org',indexUrl:'https://careers.example.org/'})
  feed.jobs=Array.from({length:75},(_,i)=>({...base,title:'Accountant '+i,url:base.url+'-'+i}))
  feed.jobs.push({...base,title:'Accountant (hybrid)',source:'second',url:'https://careers.example.org/1'})
  feed.jobs.push({...base,title:'Paid media',url:base.url+'-media'})
  env.FEED={fetch:async()=>Response.json(feed)}
  const batches=[]
  env.AI.run=async(_,input)=>{
    const {cv,jobs,candidate}=JSON.parse(input.messages[1].content)
    if(cv)return {response:{role:'',terms:['Accountant'],skills:['AI'],summary:'حسابدار',tips:['ویرایش']}}
    batches.push({jobs,candidate})
    return {response:{matches:[{i:0,title:jobs[0].title,score:75,why:'حسابدار'}]}}
  }
  const res=await submit(env,{text:'Accountant with AI skills'})
  assert.equal(res.status,200)
  assert.equal(batches[0].candidate.role,'Accountant')
  assert.deepEqual(batches[0].candidate.searchTerms,['Accountant'])
  assert.ok(batches[0].jobs.some(j=>j.title==='Accountant (hybrid)'))
  assert.ok(!batches.some(b=>b.jobs.some(j=>j.title==='Paid media')))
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
  const feed=sampleFeed(),base=feed.jobs[1],env=cloudFixture()
  feed.jobs=Array.from({length:60},(_,i)=>({...base,title:'Accountant '+i,url:base.url+'-'+i}))
  env.FEED={fetch:async()=>Response.json(feed)}
  env.AI.run=async(_,input)=>{
    const {cv,jobs}=JSON.parse(input.messages[1].content)
    if(cv)return {response:{role:'Accountant',skills:['CRM'],summary:'حسابدار',tips:['ویرایش']}}
    if(jobs[0].title.endsWith('20'))return new Promise(()=>{})
    return {response:{matches:[{i:0,title:jobs[0].title,score:75,why:'حسابدار'}]}}
  }
  const pending=submit(env,{text:'Accountant CRM'})
  await new Promise(resolve=>setImmediate(resolve))
  t.mock.timers.tick(10001)
  const data=await (await pending).json()
  assert.equal(data.partial,true)
  assert.equal(data.reviewed,40)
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

test('distinct openings get detailed reviews before repeated titles and remaining slots are filled',async()=>{
  const feed=sampleFeed(),base=feed.jobs[1],env=cloudFixture()
  feed.jobs=Array.from({length:80},(_,i)=>({...base,company:'Company '+i,
    title:i===57?'Accountant (cloud)':'Accountant',url:base.url+'-'+i}))
  env.FEED={fetch:async()=>Response.json(feed)}
  const seen=[]
  env.AI.run=async(_,input)=>{
    const {cv,jobs}=JSON.parse(input.messages[1].content)
    if(cv)return {response:{role:'Accountant',skills:['CRM'],summary:'حسابدار',tips:['ویرایش']}}
    seen.push(...jobs.map(j=>j.title))
    return {response:{matches:[]}}
  }
  const data=await (await submit(env,{text:'Accountant CRM'})).json()
  assert.equal(new Set(data.reviewedIds).size,60)
  assert.ok(seen.slice(0,20).includes('Accountant (cloud)'))
})
