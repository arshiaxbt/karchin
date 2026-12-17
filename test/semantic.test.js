import test from 'node:test'
import assert from 'node:assert/strict'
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
