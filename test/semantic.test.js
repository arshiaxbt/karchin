import test from 'node:test'
import assert from 'node:assert/strict'
import { mockIndex } from '../scripts/fixtures-index.js'
import site from '../dist/worker.js'
import { sampleFeed } from '../scripts/fixtures.js'

const origin = 'https://example.org'
const vector = (a,b) => [a,b,...Array(1022).fill(0)]

async function fixture() {
  const feed = sampleFeed()
  const inference = [], reads = [], limits = []
  const env = {
    KC_AI_FREE: 'bge-m3-v1',
    KC_AI_LIMIT: { async limit({key}) { limits.push(key); return {success:true} } },
    AI: { async run(model, payload) {
      inference.push({model,payload})
      // Synthetic vectors test cosine math and data flow, not model quality.
      return {data:[vector(1,0), vector(3,4), vector(2,0)]}
    } },
    FEED: { async fetch(url, options) {
      reads.push({url,options})
      return Response.json(feed)
    } },
    get OWNER_DB() { throw new Error('Public ranking must not read owner state') }
  }
  const response = await site.fetch(new Request(origin + '/api/jobs'),env)
  const {jobs} = await response.json()
  const ids = ['حسابدار','Data Analyst'].map(title => jobs.find(job => job.title === title)?.id)
  assert.ok(ids.every(id => /^kc_[0-9a-f]{16}$/.test(id)))
  reads.length = 0
  const body = {consent:true,role:'تحلیلگر داده',skills:['SQL','Power BI'],ids}
  async function send(input=body, extra={}) {
    const req = new Request(origin + '/api/semantic', {
      method:'POST', headers:{Origin:origin, 'Content-Type':'application/json',
        'CF-Connecting-IP':'192.0.2.111', ...extra}, body:JSON.stringify(input)
    })
    const res = await site.fetch(req,env)
    assert.match(res.headers.get('Cache-Control'),/no-store/)
    return {status:res.status,...await res.json()}
  }
  return {env,feed,send,body,inference,reads,limits}
}

test('Persian and English requests use one bilingual shortlist batch each and expose only cosine scores',async () => {
  const {send,body,inference,reads,limits,feed} = await fixture()
  feed.jobs.at(-1).description = 'Private text outside the skill dictionary'
  feed.jobs.at(-1).skills.push('Arbitrary personal details')
  for (const role of ['تحلیلگر داده','Data Analyst']) {
    const result = await send({...body,role})
    assert.deepEqual(result,{status:200,ok:true,scores:[
      {id:body.ids[0],similarity:0.6}, {id:body.ids[1],similarity:1}
    ]})
    assert.deepEqual(inference.at(-1), {
      model:'@cf/baai/bge-m3',
      payload:{text:[role.toLowerCase()+', SQL, Power BI','حسابدار, Excel','data analyst, SQL, Power BI']}
    })
  }
  assert.equal(inference.length,2)
  assert.equal(reads.length,2)
  assert.ok(reads.every(r=>r.url==='https://internal/jobs' && !r.options?.body))
  assert.equal(limits.length,2)
  assert.ok(limits.every(k=>!k.includes('192.0.2.111')))
})

test('no binding, free-only switch or limiter means no inference',async () => {
  for (const name of ['KC_AI_FREE','AI','KC_AI_LIMIT','FEED']) {
    const f = await fixture()
    delete f.env[name]
    assert.equal((await f.send()).status,503)
    assert.equal(f.inference.length,0)
    assert.equal(f.reads.length,0)
  }
})

test('a same-origin opt-in and exact finite vocabulary are mandatory before any feed or model call',async () => {
  const f = await fixture(), {body} = f
  for (const override of [
    {consent:false},{consent:1},{consent:undefined},{cv:'SQL'}, {url:'https://example.org'},
    {role:'data analyst test@example.org'}, {role:'تجربه من تحلیلگر داده است'},
    {role:'',skills:[]}, {skills:['SQL','SQL']}, {skills:['SQL 5551234567']},
    {skills:['https://example.org']}, {skills:[{}]}, {ids:[body.ids[0]]},
    {ids:[...body.ids,body.ids[1]]}, {ids:['unknown',body.ids[1]]},
    {ids:Array.from({length:9},(_,i)=>'kc_'+String(i).padStart(16,'0'))}
  ]) {
    const result = await f.send({...body,...override})
    assert.deepEqual(result,{status:400,ok:false,reason:'invalid'})
  }
  assert.equal((await f.send(body,{Origin:'https://elsewhere.example'})).status,403)
  assert.equal((await f.send(body,{'Sec-Fetch-Site':'cross-site'})).status,403)
  assert.equal((await f.send(body,{'Content-Type':'text/plain'})).status,400)
  assert.equal((await f.send({...body,role:'x'.repeat(17000)})).status,413)
  assert.equal(f.reads.length + f.inference.length + f.limits.length,0)
})

test('stale or unknown public identifiers cannot be embedded',async () => {
  const f = await fixture()
  const result = await f.send({...f.body,ids:['kc_0000000000000000',f.body.ids[0]]})
  assert.equal(result.status,409)
  f.feed.jobs[0].closed = true
  assert.equal((await f.send()).status,409)
  assert.equal(f.inference.length,0)
})

test('rate limit, upstream failure and malformed vectors preserve the fallback without disclosing errors',async () => {
  const f = await fixture()
  f.env.KC_AI_LIMIT.limit = async () => ({success:false})
  assert.equal((await f.send()).status,429)
  assert.equal(f.inference.length + f.reads.length,0)
  f.env.KC_AI_LIMIT.limit = async () => ({success:true})
  f.env.AI.run = async () => { throw new Error('3036 PRIVATE_PROVIDER_MESSAGE') }
  assert.deepEqual(await f.send(),{status:429,ok:false,reason:'limited'})
  for (const bad of [null, [], [[1],[1],[1]], [vector(0,0),vector(1,0),vector(2,0)], [vector(1,0),vector(NaN,1),vector(2,0)]]) {
    f.env.AI.run = async () => ({data:bad})
    assert.deepEqual(await f.send(),{status:503,ok:false,reason:'unavailable'})
  }
  f.env.FEED.fetch = async () => new Response(null,{status:503})
  f.env.AI.run = async () => { f.inference.push('unexpected') }
  assert.equal((await f.send()).status,503)
  assert.equal(f.inference.length,0)
})

const corpus = {consent:true,role:'تحلیلگر داده',skills:['SQL','Power BI'],scope:'all'}

async function searchFixture(t) {
  const f = await fixture()
  f.env.KC_INDEX = mockIndex()
  t.after(() => f.env.KC_INDEX.close())
  f.env.AI.run = async (model,{text}) => {
    assert.equal(model,'@cf/baai/bge-m3')
    assert.ok(Array.isArray(text) && text.length <= 24)
    f.inference.push(text)
    return {data:text.map(s=>/data analyst|تحلیلگر داده/i.test(s) ? vector(1,0) : vector(0,1))}
  }
  f.status = async () => {
    const res = await site.fetch(new Request(origin+'/api/semantic/status'),f.env)
    return res.json()
  }
  f.tick = () => site.scheduled({},f.env)
  return f
}

test('the 600th public posting can win from either language with one candidate embedding', async t => {
  const {env,feed,send,inference,status,tick} = await searchFixture(t)
  const data = feed.jobs.pop()
  const base = feed.jobs[0]
  feed.jobs = Array.from({length:599},(_,i)=>({...base,company:'Example '+i,
    title:'Analyst support '+i,url:'https://jobs.example.org/desk/'+i}))
  feed.jobs.push(data)
  // Repeated ticks are bounded and resumable across the 512-key read boundary.
  let progress
  for (let i=0;i<10;i++) {
    await tick()
    progress = await status()
    if (!progress.pending) break
    if (!i) assert.deepEqual(progress,{ok:true,total:600,indexed:72,pending:528})
  }
  assert.deepEqual(progress,{ok:true,total:600,indexed:600,pending:0})
  assert.equal(inference.flat().length,600)
  const {results}=await env.KC_INDEX.prepare('SELECT page FROM kc_bge_pack_v1 ORDER BY page').all()
  assert.equal(results.length,4)
  const jobs = (await (await site.fetch(new Request(origin+'/api/jobs'),env)).json()).jobs
  const winner = jobs.at(-1).id
  for (const role of ['تحلیلگر داده','Data Analyst']) {
    const start=performance.now()
    const result = await send({...corpus,role})
    console.log('Full semantic 600 jobs '+role+' (test harness including JSON, feed, D1 and validation) ms:',(performance.now()-start).toFixed(2))
    assert.equal(result.status,200)
    assert.equal(result.total,600)
    assert.equal(result.scores.length,600)
    assert.equal(result.pending,0)
    assert.equal(new Set(result.scores.map(s=>s.id)).size,600)
    assert.deepEqual(result.scores.filter(s=>s.similarity>0.5),[{id:winner,similarity:1}])
    assert.deepEqual(inference.at(-1),['data analyst, SQL, Power BI'])
    assert.ok(!JSON.stringify(result).includes('Analyst'))
  }
  await tick()
  assert.equal(inference.flat().length,602)
})

test('reuse identical terms, exclude stale IDs, and selectively refresh changed posting skills', async t => {
  const {feed,send,inference,status,tick} = await searchFixture(t)
  feed.jobs.push({...feed.jobs[0],url:'https://jobs.example.org/copy',company:'Other'})
  feed.jobs[2].title = 'Developer fake@example.org 09123456789'
  feed.jobs[2].skills.push('invalid@sample.example')
  await tick()
  assert.equal(inference.flat().length,5)
  assert.doesNotMatch(JSON.stringify(inference),/@|09123456789|Other/)
  assert.deepEqual(await status(),{ok:true,total:6,indexed:6,pending:0})
  feed.jobs[0].closed=true
  feed.jobs[1].expiresAt=new Date(Date.now()-10000).toISOString()
  feed.jobs[2].skills=['SQL']
  const result = await send(corpus)
  assert.equal(result.total,4)
  assert.equal(result.indexed,3)
  assert.equal(result.pending,1)
  await tick()
  assert.deepEqual(inference.at(-1),['Developer, SQL'])
  assert.deepEqual(await status(),{ok:true,total:4,indexed:4,pending:0})
})

test('indexing failure preserves earlier batches and retry processes only missing terms', async t=>{
  const {feed,env,inference,send,tick,status} = await searchFixture(t)
  const seed = feed.jobs[0]
  feed.jobs = Array.from({length:30},(_,i)=>({...seed,title:'دستیار '+i,url:seed.url+'/'+i}))
  const good = env.AI.run
  env.AI.run = (...args) => {
    if (inference.length===1) throw Error('3036')
    return good(...args)
  }
  await assert.rejects(tick,/incomplete/)
  assert.deepEqual(await status(),{ok:true,total:30,indexed:24,pending:6})
  assert.equal((await send(corpus)).status,429)
  env.AI.run = good
  await tick()
  assert.equal(inference.at(-1).length,6)
  assert.equal((await send(corpus)).indexed,30)
})

test('corpus privacy gate rejects raw text, extra IDs or missing opt-in before inference', async t=>{
  const {send,body,reads,inference,limits,env} = await searchFixture(t)
  for(const override of [{scope:'partial'},{ids:body.ids},{consent:false},{cv:'sample'},{role:'test@example.com'},{skills:['555-555-5555']}]) {
    assert.equal((await send({...corpus,...override})).status,400)
  }
  const db = env.KC_INDEX
  env.KC_INDEX = undefined
  assert.equal((await send(corpus)).status,503)
  env.KC_INDEX = db
  assert.equal(reads.length+inference.length+limits.length,0)
})

test('Divar stays excluded unless server supplies both partner markers, sole source and canonical URL',async()=>{
  const {feed,env} = await fixture()
  feed.sources = [{source:'r7',company:'Publisher',hostname:'divar.ir'}]
  const job = {...feed.jobs[0],source:'r7',url:'https://divar.ir/v/Example_9',
    basis:'partner-feed',sourceEvidence:{match:'partner-feed'}}
  async function count(overrides) {
    feed.jobs=[{...job,...overrides}]
    const res=await site.fetch(new Request(origin+'/api/jobs'),env)
    return (await res.json()).jobs.length
  }
  assert.equal(await count({}),1)
  for(const override of [{source:'divar'},{basis:'listing'},{sourceEvidence:null},{url:'https://divar.ir/'},
    {url:job.url+'?code=x'},{applyOnBoard:true},{url:'https://divar.ir/v/a/b'},{validated:false}]) {
    assert.equal(await count(override),0)
  }
  feed.sources[0].source='other'
  assert.equal(await count({source:'other'}),0)
  feed.sources[0]={source:'r7',hostname:'other.example.org'}
  assert.equal(await count({url:'https://other.example.org/v/Example_9'}),0)
})

test('packed-index upgrade recovers durable rows and idle ticks never rewrite vector pages',async t=>{
  const {tick,env,inference,send} = await searchFixture(t)
  await tick()
  assert.equal(inference.flat().length,5)
  await env.KC_INDEX.prepare('DROP TABLE kc_bge_pack_v1').run()
  await tick()
  assert.equal(inference.flat().length,5)
  assert.equal((await send(corpus)).indexed,5)
  const initial = await env.KC_INDEX.prepare('SELECT total_changes() AS writes').all()
  await tick()
  assert.deepEqual(await env.KC_INDEX.prepare('SELECT total_changes() AS writes').all(),initial)
})

test('reviewed Persian and English aliases use one embedding input without merging specialties',async t=>{
  const {tick,send,inference} = await searchFixture(t)
  await tick()
  const calls = inference.length
  for (const [label,expected] of [
    ['تحلیلگر داده','data analyst'],['تحلیل گر داده','data analyst'],['Data Analyst','data analyst'],
    ['تحلیلگر کسب و کار','business analyst'],['تحلیلگر فرایند کسب و کار','business process analyst'],
    ['مهندس داده','data engineer'],['دانشمند داده','data scientist'],['کارشناس تحلیل داده','data analyst'],
    ['business analytics','business analytics'],['data reporting analyst','data reporting analyst'],
    ['حسابدار','accountant'],['کمک حسابدار','کمک حسابدار'],['حسابداری صنعتی','حسابداری صنعتی'],
    ['مدیر محصول','product manager'],['مالک محصول','product owner'],['طراح محصول','product designer'],
    ['مهندس شبکه','network engineer'],['مدیر شبکه','network administrator'],
    ['پزشک','physician'],['پرستار','nurse'],['تراشکار CNC','CNC machinist'],['اپراتور CNC','CNC operator']
  ]) {
    const before = inference.length
    const result = await send({...corpus,role:label})
    assert.equal(result.status,200,label)
    assert.equal(inference.length,before+1)
    assert.deepEqual(inference.at(-1),[expected+', SQL, Power BI'],label)
  }
  assert.ok(inference.length>calls)
  for(const role of ['تحلیلگر داده آزمایشی','تحلیلگر داده / profile@example.org','مهندس داده 123']){
    assert.equal((await send({...corpus,role})).status,400)
  }
})

test('cross-language titles yield identical scores even if the embedding model favors one script',async t=>{
  const {tick,send,env,body} = await searchFixture(t)
  // Deterministic regression fixture. Posting vectors are already indexed.
  await tick()
  env.AI.run = async (_model,{text}) => ({data:text.map(term=>/^[a-z]/i.test(term)?vector(1,0):vector(0,1))})
  const fa = await send(corpus)
  const en = await send({...corpus,role:'data analyst'})
  assert.equal(fa.status,200)
  assert.deepEqual(fa.scores,en.scores)
  const byId = new Map(fa.scores.map(s=>[s.id,s.similarity]))
  assert.ok(byId.get(body.ids[1])>byId.get(body.ids[0]))
})

test('six thousand distinct terms fit the packed read path and never truncate the final posting',async t=>{
  const {env,feed,send,inference,status,tick} = await searchFixture(t)
  const data = feed.jobs.pop()
  const base = feed.jobs[0]
  feed.jobs = [data]
  await tick()
  // Populate the durable layer directly to exercise a large cold upgrade
  // without hundreds of model simulations. Only the final analyst matches.
  const bytes = Buffer.alloc(1024)
  bytes[1]=127
  const n=5999
  await env.KC_INDEX.prepare(`WITH RECURSIVE seq(i) AS (
    SELECT 0 UNION ALL SELECT i+1 FROM seq WHERE i+1 < ?
  ) INSERT INTO kc_bge_m3_v1(term,vec,norm,created)
    SELECT 'Analyst support '||i||', Excel',?,127,? FROM seq`)
    .bind(n,bytes.toString('base64'),Math.floor(Date.now()/86400000)).run()
  feed.jobs = Array.from({length:n},(_,i)=>({...base,company:'Example '+i,
    title:'Analyst support '+i,url:'https://jobs.example.org/desk/'+i}))
  feed.jobs.push(data)
  await tick()
  assert.equal(inference.flat().length,1)
  assert.deepEqual(await status(),{ok:true,total:6000,indexed:6000,pending:0})
  const {results}=await env.KC_INDEX.prepare('SELECT page FROM kc_bge_pack_v1').all()
  assert.equal(results.length,32)
  const start=performance.now()
  const result=await send(corpus)
  console.log('Full semantic 6000 jobs including local SQLite feed fixtures, uncached serialization and validation (ms):',(performance.now()-start).toFixed(2))
  assert.equal(result.status,200)
  assert.equal(result.total,6000)
  assert.equal(result.scores.length,6000)
  assert.equal(new Set(result.scores.map(s=>s.id)).size,6000)
  const jobs = (await (await site.fetch(new Request(origin+'/api/jobs'),env)).json()).jobs
  assert.deepEqual(result.scores.filter(s=>s.similarity>0.5),[{id:jobs.at(-1).id,similarity:1}])
})
