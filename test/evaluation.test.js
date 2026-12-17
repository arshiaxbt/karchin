import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize } from '../evaluation/measure.js'

const ok = { milliseconds: 59999, guest: true, unassisted: true, shown: 5, worthApplying: 3, falseMatches: 0 }
const timeout = { ...ok, milliseconds: 60000 }
const failed = { ...ok, milliseconds: null, shown: 0, worthApplying: 0 }

test('first 30 eligible pairs include failures, independent of arm order', () => {
  const rows = Array.from({ length: 31 }, (_, i) => ({
    available: 5, A: i === 30 ? ok : timeout, B: i < 24 || i === 30 ? ok : failed
  }))
  const order = rows.map(() => 'AB')
  const r = summarize(rows, order)
  assert.equal(r.evaluated, 30)
  assert.equal(r.candidate.successes, 24)
  assert.equal(r.candidate.targetReached, true)
  assert.equal(r.candidate.failedAttempts, 6)
  assert.equal(r.baseline.successes, 0)
  assert.equal(r.paired.candidateOnly, 24)
  assert.equal(r.candidate.falsePositiveRate, null)
  order[0] = 'BA'
  const swapped = summarize(rows, order)
  assert.equal(swapped.candidate.targetReached, false)
  assert.equal(swapped.paired.baselineOnly, 1)
})

test('coverage includes everyone and false matches are measured per unserved person', () => {
  const rows = [0, 0, 3, 5].map((available, i) => ({
    available, A: failed, B: i ? failed : { ...ok, worthApplying: 0, falseMatches: 3 }
  }))
  const r = summarize(rows, ['AB', 'BA', 'BA', 'AB'])
  assert.deepEqual(r.coverage, { none: 2, oneToFour: 1, fiveOrMore: 1 })
  assert.equal(r.candidate.falsePositiveRate, 0.5)
  assert.equal(r.candidate.targetReached, null)
})

test('guest access and unassisted use are required and free text is rejected', () => {
  const row = { available: 6, A: { ...ok, guest: false }, B: { ...ok, unassisted: false } }
  assert.equal(summarize([row], ['AB']).paired.neither, 1)
  assert.throws(() => summarize([{ ...row, note: 'extra' }], ['AB']))
  assert.throws(() => summarize([row], []))
  assert.throws(() => summarize([{ ...row, A: { ...ok, shown: 1 } }], ['BA']))
})

import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { assign, ballots, compare, enrollment } from '../evaluation/blind.js'

function sampleStudy() {
  const s = enrollment(2,8,true)
  s.snapshot = 'a'.repeat(64)
  s.builds = ['1'.repeat(40),'2'.repeat(40)]
  for(const [i,row] of s.rows.entries()) Object.assign(row,{
    consent:true, city:i+1, role:1, language:2,
    first:i?[]:[1,2,3,4,5], second:i?[]:[1,2,3,4], adjudicated:i?[]:[5]
  })
  const a = assign(s,n=>n-1)
  for(const [i,row] of a.trials.entries()){
    row.deviceState = i?2:1
    for(const key of ['A','B']){
      const candidate = a.order[i].indexOf(key)===1
      Object.assign(row[key], { snapshot:s.snapshot, build:s.builds[+candidate], guest:true, unassisted:true,
        error:i&&!candidate?1:0, milliseconds:i&&!candidate?null:500,
        ranked:i?(candidate?[8]:[]):(candidate?[1,2,3]:[7,2,1]) })
    }
  }
  const v = ballots(s,a,()=>0)
  for(const row of v) {
    row.answers = row.pool.map(n=>n<=3)
    row.reviewSeconds = 30
  }
  return {s,a,v}
}

test('blind pool masks order, reuses shared judgments, reports denominators and device fallback',()=>{
  const {s,a,v}=sampleStudy()
  assert.equal(v[0].pool.length,4)
  assert.deepEqual(Object.keys(v[0]),['pool','answers','reviewSeconds'])
  const r=compare(s,a,v)
  assert.equal(r.byRole[1].count,2)
  assert.equal(r.byLanguage[2].baseline.inputErrors,1)
  assert.equal(r.byCity[1].baseline.top1,0)
  assert.equal(r.byCity[1].baseline.hit5,1)
  assert.equal(r.firstEligible.candidate.slots,5)
  assert.equal(r.firstEligible.candidate.relevant,3)
  assert.equal(r.byDeviceState[1].candidate.successes,1)
  assert.equal(r.byDeviceState[2].candidate.falsePositivePeople,1)
  assert.equal(r.gate.candidate.targetReached,null)
})

test('blind comparison rejects drift, duplicate vacancies, open text and missing consent',()=>{
  for(const mutate of [
    ({a})=>{a.trials[0].A.snapshot='b'.repeat(64)},
    ({a})=>{a.trials[0].B.ranked=[1,1]},
    ({a})=>{a.trials[0].A.build=a.trials[0].B.build},
    ({s})=>{s.rows[0].consent=false},
    ({s})=>{s.rows[0].adjudicated=[1]},
    ({s})=>{s.rows[0].city='a'},
    ({v})=>{v[0].notes='extra'},
    ({v})=>{v[0].answers[0]=null},
    ({v})=>{v[0].pool[0]=99}
  ]){
    const fixture=sampleStudy()
    mutate(fixture)
    assert.throws(()=>compare(fixture.s,fixture.a,fixture.v))
  }
})

const panel=readFileSync(new URL('../evaluation/panel.html',import.meta.url),'utf8')
const scripts=[...panel.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
const {followup,priceTest}=runInNewContext(scripts[0]+';({followup,priceTest})')
test('pending or missing observations are not counted as negative outcomes',()=>{
  const seen={consent:true,days:8,event:true}
  const r=followup([seen,{...seen,days:7,event:null},{...seen,event:null},{...seen,event:false}],
    [{...seen,days:30},{...seen,days:29,event:null}])
  assert.equal(r.day7.rate,0.5)
  assert.equal(r.day7.n,2)
  assert.equal(r.day7.pending,1)
  assert.equal(r.day7.incomplete,1)
  assert.equal(r.interview30.rate,1)
  assert.equal(followup([],[]).interview30.rate,null)
  assert.throws(()=>followup([seen],[seen]))
  assert.throws(()=>followup([{...seen,consent:false}],[]))
  assert.throws(()=>followup([{...seen,note:'extra'}],[]))
})

test('simulated cancellations are a fraction of interested responses only',()=>{
  const vote={consent:true,service:1,price:100,willing:true,cancel:true}
  const r=priceTest([vote,{...vote,willing:false,cancel:null}],
    [{consent:true,operation:1,toman:300,units:2},{consent:true,operation:2,toman:0,units:0}])
  assert.equal(r.byOffer[0].interest.rate,0.5)
  assert.equal(r.byOffer[0].simulatedCancellation.rate,1)
  assert.equal(r.unitCosts[0].perUnit,150)
  assert.equal(r.unitCosts[1].perUnit,null)
  assert.throws(()=>priceTest([{...vote,willing:false}],[]))
  assert.throws(()=>priceTest([{...vote,consent:false}],[]))
})

test('offline panel scripts compile and contain no external dependencies',()=>{
  assert.equal(scripts.length,2)
  assert.match(panel,/connect-src 'none'|default-src 'none'/)
  assert.doesNotMatch(panel,/\b(?:src|href)=|fetch\(|localStorage|sessionStorage|sendBeacon/)
  assert.doesNotThrow(()=>new Function(scripts.join('\n')))
})

import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

test('CLI freezes labels and the randomized pool while responses remain editable',()=>{
  const cwd=mkdtempSync(join(tmpdir(),'karchin-eval-'))
  try {
    const command=(...args)=>spawnSync(process.execPath,[
      fileURLToPath(new URL('../evaluation/run.js',import.meta.url)),...args
    ],{cwd,encoding:'utf8'})
    const file=name=>join(cwd,'study.local',name+'.json')
    const read=name=>JSON.parse(readFileSync(file(name),'utf8'))
    const write=(name,value)=>writeFileSync(file(name),JSON.stringify(value))
    assert.equal(command('prepare','2','8','device').status,0)
    const {s}=sampleStudy()
    write('labels',s)
    assert.equal(command('seal').status,0)
    const {order}=read('seal')
    const trials=read('trials')
    for (const [i,t] of trials.entries()) {
      t.deviceState=1
      for(const key of ['A','B']) Object.assign(t[key],{snapshot:s.snapshot,
        build:s.builds[order[i].indexOf(key)],guest:true,unassisted:true,
        milliseconds:300,error:0,ranked:key==='A'?[1,2]:[2,3]})
    }
    write('trials',trials)
    assert.equal(command('blind').status,0)
    const v=read('ballots')
    for(const row of v) {row.answers=row.pool.map(k=>k===2);row.reviewSeconds=10}
    write('ballots',v)
    const report=command('report')
    assert.equal(report.status,0)
    assert.equal(JSON.parse(report.stdout).gate.volunteers,2)
    v[0].pool.reverse()
    write('ballots',v)
    assert.equal(command('report').status,1)
    s.rows[0].city=9
    write('labels',s)
    assert.equal(command('report').status,1)
  } finally { rmSync(cwd,{recursive:true,force:true}) }
})
