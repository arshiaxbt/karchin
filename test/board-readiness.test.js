import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { publisherRenderCycle } from '../workers/extra-publishers.js'

const empty={stage:'verify',status:200,count:0,groups:6,headings:0,titled:0,located:0,actions:0}
const now='2026-12-18T12:00:00.000Z'
const earlier=hours=>new Date(Date.parse(now)-hours*3600000).toISOString()
const url='https://demo.test/employer'

async function run(t,prior,age=25,timeout=false){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('migrations/db/0001_initial.sql','utf8'))
 const stmt=(sql,args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>({meta:db.prepare(sql).run(...args)})})
 const DB={prepare:sql=>({...stmt(sql,[]),bind:(...args)=>stmt(sql,args)})}
 db.prepare("INSERT INTO registry(id,name,url,source,method,status) VALUES(98,'demo',?,'r98','cando','no_links')").run(url)
 const monitor=(_,id,data,stamp)=>db.prepare("INSERT OR REPLACE INTO monitor(id,data,ts) VALUES(?,?,?)").run(id,JSON.stringify(data),stamp)
 if(prior)monitor(null,'render:98',prior,earlier(age))
 const calls=[],accepted=[]
 const env={DB,KC_RENDER_FREE:'free-v1',KC_BROWSER:{quickAction:async (_,v)=>{
  calls.push(v)
  if(timeout)throw Error('timeout')
  return [{selector:'.text-info',results:[{height:60,width:130,html:'title only'}]}]
 }}}
 const dep={approved:new Map([[98,url]]),accept:async (_,r)=>accepted.push(r.id),monitor,permitted:async()=>()=>true}
 await publisherRenderCycle(env,now,dep)
 await publisherRenderCycle(env,now,dep)
 assert.deepEqual(accepted,[])
 assert.equal(db.prepare("SELECT count(*) n FROM monitor WHERE id GLOB 'render-slot:*'").get().n,calls.length)
 return calls
}

test('Previously empty shells wait only on next due visit, with no second attempt or title-only acceptance',async t=>{
 for(const timeout of [false,true]){
  const calls=await run(t,empty,25,timeout)
  assert.equal(calls.length,1)
  assert.deepEqual(calls[0].waitForSelector,{selector:'.text-info',visible:true,timeout:5800})
  assert.equal(calls[0].waitForTimeout,undefined)
  assert.ok((calls[0].gotoOptions.timeout+calls[0].waitForSelector.timeout)*40<600000)
 }
 assert.deepEqual(await run(t,empty,22),[])
 for(const prior of [null,{...empty,groups:1},{...empty,headings:1},{...empty,status:503},{...empty,failed:true},{...empty,located:1},{...empty,count:1}]){
  const calls=await run(t,prior)
  assert.equal(calls.length,1)
  assert.equal(calls[0].waitForTimeout,3200)
  assert.equal(calls[0].waitForSelector,undefined)
 }
})
