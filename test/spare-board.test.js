import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

const bundle=readFileSync('dist/sync.js','utf8')+'\nexport { spareCards, publisherRenderCycle };'
const {spareCards,publisherRenderCycle}=await import('data:text/javascript;base64,'+Buffer.from(bundle).toString('base64'))
const ts='2026-12-18T12:00:00.000Z'
const prior=h=>new Date(Date.parse(ts)-h*3600000).toISOString()
const row={id:132,source:'r132',name:'نمونه',url:'https://demo.test/job-opportunities',method:'employer'}
const card='<h3 class="job-card__title">توسعه دهنده</h3><span class="job-card__company">شرکت نمونه</span><span>تهران</span><time class="job-card__date">۱۴۰۵/۰۹/۲۷</time><a class="job-card__apply-btn" href="/job-opportunity/123">ارسال رزومه</a>'
const reply=(html=card,height=150)=>[{selector:'.job-card',results:[{html,height,width:220}]}]

test('Spare rendered card needs explicit evidence, action, permitted destination and fresh date',()=>{
 const jobs=spareCards(row,reply(),ts,()=>true)
 assert.equal(jobs.length,1)
 assert.equal(jobs[0].url,'https://demo.test/job-opportunity/123')
 assert.equal(jobs[0].company,'شرکت نمونه')
 assert.equal(spareCards(row,reply(),ts,()=>false).length,0)
 assert.equal(spareCards(row,reply(card,0),ts,()=>true).length,0)
 for(const html of [card.replace('۱۴۰۵','۱۴۰۴'),card.replace('<a ','<a disabled '),card.replace('href="/','href="https://else.test/'),card.replace('ارسال رزومه','درباره'),card.replace('شرکت نمونه',''),card+'منقضی']){
  assert.deepEqual(spareCards(row,reply(html),ts,()=>true),[])
 }
})

test('Wait 25 hours, prioritize 37 boards, reserve one extra slot only when sufficient daily capacity remains',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('migrations/db/0001_initial.sql','utf8'))
 const stmt=(sql,args)=>({first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>({meta:db.prepare(sql).run(...args)})})
 const DB={prepare:sql=>({...stmt(sql,[]),bind:(...args)=>stmt(sql,args)})}
 const add=(id,method,url)=>db.prepare("INSERT INTO registry(id,name,url,source,method,status) VALUES(?,'demo',?,?,?,'no_links')").run(id,url,'r'+id,method)
 add(row.id,row.method,row.url)
 const approved=new Map([[row.id,row.url]])
 const seen=[],accepted=[]
 const env={DB,KC_RENDER_FREE:'free-v1',KC_BROWSER:{quickAction:async (_,v)=>{seen.push(v.url);return reply()}}}
 const dep={approved,spareCards,accept:async (_,r)=>accepted.push(r.id),backup:async()=>{},monitor:(_,id,data,stamp)=>db.prepare("INSERT OR REPLACE INTO monitor(id,data,ts) VALUES(?,?,?)").run(id,JSON.stringify(data),stamp),permitted:async()=>()=>true}
 const cycle=(time=ts)=>publisherRenderCycle(env,time,dep)
 await cycle(prior(26))
 await cycle(prior(1))
 await cycle()
 assert.deepEqual(seen,[])
 for(let id=1;id<=37;id++){
  const url='https://demo.test/co/'+id
  approved.set(id,url);add(id,'cando',url)
  if(id===37)break
  dep.monitor(null,'render:'+id,{stage:'verify'},prior(1))
  dep.monitor(null,'render-slot:'+id,{},prior(1))
 }
 await cycle(prior(0.25))
 assert.deepEqual(seen,['https://demo.test/co/37'])
 assert.deepEqual(accepted,[])
 dep.monitor(null,'render-slot:extra',{},prior(1))
 await cycle(prior(0.1))
 assert.equal(seen.length,1)
 dep.monitor(null,'render-slot:extra',{},prior(28))
 await cycle()
 await cycle()
 assert.deepEqual(seen,['https://demo.test/co/37',row.url])
 assert.deepEqual(accepted,[132])
 assert.equal(db.prepare("SELECT count(*) AS n FROM monitor WHERE id GLOB 'render-slot:*' AND ts>=?").get(prior(24)).n,38)
})
