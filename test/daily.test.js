import test from 'node:test'
import assert from 'node:assert/strict'
import { createDaily, kcDailyPicks, kcIranDay, kcCompanySignals, kcDailyCalendar, kcDailyId } from '../web/daily.js'

const now=Date.parse('2026-12-17T12:30:00Z')
const day=86400000
const ago=ms=>new Date(now-ms).toISOString()
function row(i,attrs={},score=110) {
  return {j:{saveKey:'k-'+i,company:'شرکت نمونه',url:'https://example.org/jobs/'+i,title:'فروش',city:'تهران',checkedAt:ago(100),...attrs},score}
}
const employer=j=>j.company
const leads=(target,jobs=[],extra={})=>kcCompanySignals({target,jobs,employer,now,...extra})

test('daily picks are deterministic, bounded and never draw from excluded jobs',()=>{
  const seen=new Set([kcDailyId('k-1')])
  const rows=[row(1,{},180),row(2),row(3,{postedAt:ago(1000)}),row(4),row(2),row(7),row(8)]
  const picks=kcDailyPicks(rows,seen,now)
  assert.equal(picks.length,3)
  assert.equal(picks[0].j.saveKey,'k-3')
  assert.equal(new Set(picks.map(p=>p.id)).size,3)
  assert.ok(picks.every(p=>!seen.has(p.id)&&rows.includes(p.row)))
  assert.deepEqual(kcDailyPicks(rows,seen,now+1000),picks)
  assert.deepEqual(kcDailyPicks([],seen,now),[])
  assert.deepEqual(kcDailyPicks([rows[0]],seen,now),[])
  assert.equal(kcDailyPicks([row(1,{},150),rows[2]],new Set(),now)[0].j.saveKey,'k-1')
})

test('bad dates, unsafe, delayed, expired or closed jobs cannot be shortlisted',()=>{
  const invalid=[{closed:true},{expired:true},{expiresAt:ago(0)},{expiresAt:'bad'},{postedAt:ago(-1000)},
    {url:'javascript:bad'},{checkedAt:null},{checkedAt:ago(day)},{checkedAt:ago(-1000)},{refreshDelayed:true}]
  assert.deepEqual(kcDailyPicks(invalid.map((v,i)=>row(i,v)),new Set(),now),[])
})

test('Tehran midnight and calendar reminder contain only public fixed content',()=>{
  const before=Date.parse('2026-12-17T20:29:59Z')
  assert.equal(kcIranDay(before),'2026-12-17')
  assert.equal(kcIranDay(before+1000),'2026-12-18')
  const calendar=kcDailyCalendar(before)
  assert.ok(calendar.includes('DTSTART:20261218T053000Z\r\n'))
  assert.ok(calendar.includes('RRULE:FREQ=DAILY;COUNT=30\r\n'))
  assert.ok(calendar.includes('URL:https://karchin.arshiaxbt.workers.dev/\r\n'))
  assert.ok(!/mailto|attendee|organizer|[?#]/i.test(calendar))
  assert.ok(calendar.endsWith('END:VCALENDAR\r\n'))
})

test('six editorial signals point to dated first-party articles, never job records',()=>{
  const examples=[['مهندس برق','گروه مپنا','mapnagroup.com'],['مخابرات','ایرانسل','irancell.ir'],
    ['Sales','دیجی‌کالا','www.digikala.com'],['تولید محتوا','فرادرس','blog.faradars.org'],
    ['تحلیلگر داده','همکاران سیستم','www.systemgroup.net'],['حسابدار','سپیدار سیستم','www.systemgroup.net']]
  for(const [q,name,host] of examples){
    const s=leads(q).find(item=>item.company===name)
    assert.ok(s&&s.fact&&s.date&&!s.saveKey&&!s.score)
    assert.equal(new URL(s.url).hostname,host)
    assert.equal(new URL(s.url).protocol,'https:')
    const start=Date.parse(s.date)
    assert.ok(!leads(q,[],{now:start-day}).includes(s))
    assert.ok(leads(q,[],{now:start+89*day}).includes(s))
    assert.ok(!leads(q,[],{now:start+90*day}).includes(s))
  }
  assert.deepEqual(leads('پرستار'),[])
  assert.deepEqual(leads(''),[])
  assert.deepEqual(leads('پرستار',[],{profile:{role:'فروش',skills:['CRM']}}),[])
})

test('active matching employers suppress signals; boards, unrelated or closed roles do not',()=>{
  const j=row(1,{company:'شرکت دیجی کالا'}).j
  assert.equal(leads('فروش',[j]).length,0)
  assert.equal(leads('فروش',[{...j,title:'وکیل'}]).length,1)
  assert.equal(leads('فروش',[{...j,source:'دیجی کالا',employerDisclosed:false}]).length,1)
  assert.equal(leads('فروش',[{...j,company:'نمونه',source:'دیجی کالا'}]).length,1)
  assert.equal(leads('فروش',[{...j,closed:true}]).length,1)
  assert.equal(leads('',[],{profile:{skills:['CRM']}}).length,1)
})

test('daily history is session-only until opted in, stores no raw fields, and resets',()=>{
  const originalDoc=Object.getOwnPropertyDescriptor(globalThis,'document')
  const originalStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const memory=new Map()
  function node(){
    return {children:[],attrs:{},append(...children){this.children.push(...children)},
      setAttribute(k,v){this.attrs[k]=v},replaceChildren(...children){this.children=children},
      querySelector(){return null}}
  }
  try{
    Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:node}})
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}})
    const container=node()
    const find=(action,n=container)=>n.attrs['data-daily-action']===action?n:
      n.children.map(c=>find(action,c)).find(Boolean)
    let matches=[row(1,{checkedAt:new Date().toISOString(),saveKey:'private-key'})],opened=0
    const opts={container,employer,getMatches:()=>matches,getJobs:()=>matches.map(r=>r.j),
      getProfile:()=>({role:'private-profile'}),openJob:()=>opened++}
    const panel=createDaily(opts)
    panel.refresh()
    find('seen').onclick()
    assert.equal(memory.size,0)
    assert.ok(!find('open'))
    find('remember').onclick()
    assert.equal(memory.size,1)
    assert.ok(!/private|https|تهران|فروش/.test([...memory.values()].join('')))
    const reload=createDaily(opts)
    reload.refresh()
    assert.ok(!find('open'))
    find('forget').onclick()
    assert.equal(memory.size,0)
    const stale=find('open')
    matches=[]
    stale.onclick()
    assert.equal(opened,0)
    assert.ok(reload.reset())
  }finally{
    if(originalDoc)Object.defineProperty(globalThis,'document',originalDoc);else delete globalThis.document
    if(originalStorage)Object.defineProperty(globalThis,'localStorage',originalStorage);else delete globalThis.localStorage
  }
})
