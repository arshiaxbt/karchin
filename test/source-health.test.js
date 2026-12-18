import assert from 'node:assert/strict'
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto'
import test from 'node:test'
import site from '../dist/worker.js'
import sync from '../dist/sync.js'

const now=new Date().toISOString()
const source='example'
const origin='https://owner.example.org'
const board={source,hostname:'jobs.example.org',company:'Example'}
const listing={title:'Analyst',company:'Example',source,url:'https://jobs.example.org/1',validated:true,lastSeen:now}

function fixture(t,data){
  if(!crypto.subtle.timingSafeEqual){
    Object.defineProperty(crypto.subtle,'timingSafeEqual',{value:timingSafeEqual,configurable:true})
    t.after(()=>delete crypto.subtle.timingSafeEqual)
  }
  const key=randomBytes(32).toString('hex')
  const owner={epoch:1,verifier:randomBytes(32).toString('hex')}
  const requests=[]
  const env={KC_SESSION_KEY:key,OWNER_DB:{prepare(){return {first:()=>owner}}},
    FEED:{async fetch(url){requests.push(url);return Response.json(data)}}}
  function request(seconds){
    const headers={}
    if(seconds){
      const sign=(salt,text)=>createHmac('sha256',salt).update('kc-admin-v1:'+text).digest('hex')
      const until=Math.floor(Date.now()/1000)+seconds
      const token=sign(sign(key,'auth:session:1:'+owner.verifier),String(until))
      headers.cookie='__Host-karchin-admin='+until+'.'+token
    }
    return site.fetch(new Request(origin+'/admin/api/overview',{headers}),env)
  }
  return {request,requests,env}
}

test('Private source health uses one authorized read and counts only public matches', async t=>{
  const retained={...board,source:'retry'}
  const data={sources:[board,retained],jobs:[listing,listing,{...listing,source:'retry',company:'Second',url:listing.url+'2'}],
    registryCoverage:{registered:7},registryStates:[
      {source,state:'observed',company:'Example'},
      {source:'retry',failed:true,state:'failed'},
      {source:'never',state:'pending',company:'Not yet checked',reason:'hidden-info'},
      {source:'missing',state:'validated',lastSuccess:now},
      {source:'failed',state:'failed',failed:true},
      {source:'held',state:'restricted',held:true},
      {source:'next',state:'queued',lastAttempt:now}
    ]}
  const {request,requests,env}=fixture(t,data)
  assert.equal((await request()).status,401)
  assert.equal((await request(-20)).status,401)
  assert.deepEqual(requests,[])
  const response=await request(90)
  assert.equal(response.status,200)
  assert.match(response.headers.get('cache-control'),/no-store/)
  const result=await response.json()
  assert.deepEqual(requests,['https://internal/health?overview=1'])
  assert.deepEqual(result.coverage,{registered:7,active:2,retained:1})
  assert.deepEqual(result.sources.map(s=>[s.status,s.count]),[
    ['ok',1],['retained',1],['untried',0],['empty',0],['error',0],['restricted',0],['queued',0]
  ])
  assert.doesNotMatch(JSON.stringify(result),/hidden-info|registryStates/)
  const publicResult=await site.fetch(new Request(origin+'/api/jobs'),env)
  assert.deepEqual(Object.keys(await publicResult.json()),['jobs'])
  assert.equal(requests.at(-1),'https://internal/jobs')
})

test('Private source health preserves last checks with unknown counts if job reads fail',async t=>{
  const registry=[{source,id:1,name:'Example',url:'https://jobs.example.org/',method:'structured',status:'validated',lastSuccess:now}]
  let reads=0
  const DB={
    prepare(sql){return {sql,bind(){return this}}},
    batch(stmts){
      reads++
      if(stmts.some(s=>s.sql.includes('FROM jobs')))throw Error('offline')
      return [{results:registry},{results:[{source,lastSuccess:now}]}]
    }}
  const internal=await sync.fetch(new Request('https://internal/health?overview=1'),{DB})
  assert.equal(internal.status,200)
  assert.equal(reads,2)
  const data=await internal.json()
  assert.equal(data.feedUnavailable,true)
  assert.doesNotMatch(JSON.stringify(data),/jobs\.example|offline/)
  const {request,requests}=fixture(t,data)
  const result=await (await request(90)).json()
  assert.deepEqual(result.coverage,{registered:1})
  assert.equal(result.feedUnavailable,true)
  assert.equal(result.sources[0].status,'unknown')
  assert.equal(result.sources[0].count,null)
  assert.equal(result.sources[0].lastSuccess,now)
  assert.equal(requests.length,1)
  assert.equal((await sync.fetch(new Request('https://internal/jobs'),{DB})).status,503)
})
