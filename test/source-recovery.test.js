import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

const worker = readFileSync('workers/sync.js', 'utf8')
const source = worker.slice(worker.indexOf('function detailSummary('),worker.indexOf('async function scanRow('))
const iso = (ts,h)=>new Date(Date.parse(ts)+h*3600000).toISOString()
const {detailSummary,transportFailure,failureDelay} = new Function('iso',source+'\nreturn {detailSummary,transportFailure,failureDelay}')(iso)
const ts='2026-04-04T15:00:00.000Z'

test('An ignored duplicate URL never requeues a finished failure or resurrects stale confirmations', t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('migrations/db/0001_initial.sql','utf8'))
 const row={source:'r80',id:80}
 const d1={prepare:sql=>({bind:(...args)=>({run:()=>db.prepare(sql).run(...args)})})}
 db.prepare("INSERT INTO registry(id,name,url,source,method,status,lastSuccess) VALUES(80,'sample','https://jobs.test','r80','structured','validated',?)").run(iso(ts,-36))
 const state=()=>db.prepare('SELECT * FROM registry WHERE id=80').get()
 const enqueue=()=>db.prepare("INSERT OR IGNORE INTO details(source,url,discovered,nextCheck) VALUES('r80','https://jobs.test/jobs/demo',?,?)").run(ts,ts)
 enqueue()
 detailSummary(d1,row,ts,null,iso(ts,24),5).run()
 assert.equal(state().status,'queued')
 db.prepare("UPDATE details SET state='failed',reason='closed'").run()
 detailSummary(d1,row,ts,'closed').run()
 assert.equal(state().status,'no_valid_posting')
 assert.equal(state().cursor,5)
 assert.equal(state().nextCheck,iso(ts,24))
 assert.equal(enqueue().changes,0)
 detailSummary(d1,row,ts,null,iso(ts,8),0).run()
 assert.equal(state().status,'no_valid_posting')
 assert.equal(state().reason,'closed')
 assert.equal(state().cursor,0)
 db.prepare("UPDATE details SET state='verified',reason=NULL").run()
 detailSummary(d1,row,ts).run()
 assert.equal(state().status,'no_valid_posting')
 db.prepare('UPDATE registry SET lastSuccess=?').run(iso(ts,-2))
 detailSummary(d1,row,ts).run()
 assert.equal(state().status,'validated')
 db.prepare("UPDATE registry SET status='restricted'").run()
 detailSummary(d1,row,ts).run()
 assert.equal(state().status,'restricted')
})

test('Only transport errors retry early, once, without accelerating refusals or stale jobs',()=>{
 assert.equal(transportFailure(Error('Network connection lost.'),'index'),'index_network')
 assert.equal(transportFailure(new DOMException('Timeout','TimeoutError'),'detail'),'detail_timeout')
 assert.equal(transportFailure(Error('fetch failed'),'policy'),'policy_network')
 assert.equal(transportFailure(Error('Network connection lost.'),'persist'),'')
 assert.equal(transportFailure(Error('robots_403'),'policy'),'')
 assert.equal(failureDelay('index_network',null,'index'),2)
 assert.equal(failureDelay('policy_network',null,'detail'),3)
 for (const previous of ['policy_timeout','detail_timeout','index_network'])
   assert.equal(failureDelay('detail_network',previous,'detail'),24)
 for (const error of ['robots_denied','crawl_delay','index_403','index_429','detail_403','detail_429','invalid_or_expired','failed_validate'])
   assert.equal(failureDelay(error,null,'detail'),24)
 assert.equal(failureDelay('closed',null,'detail'),168)
 assert.equal(failureDelay('old_or_undated',null,'detail'),168)
})
