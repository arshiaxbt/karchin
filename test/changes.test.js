import test from 'node:test'
import assert from 'node:assert/strict'
import { captureJobFacts, changedJobFacts, jobChangesControl } from '../web/changes.js'

const url='https://jobs.example.org/1'
const compensation={currency:'IRT',period:'month',min:12000000,max:14000000}
const job={title:'توسعه‌دهنده React',url,city:'كرج',requirements:{minYears:0,employmentType:'full-time'},workMode:'remote',compensation}
const facts=captureJobFacts(job)
const track={url,facts}

test('facts are a detached public allowlist, without free text or candidate data',()=>{
  const snap=captureJobFacts({...job,note:'secret',cv:'secret',description:'secret',compensation:{...compensation,email:'secret'}})
  assert.deepEqual(Object.keys(snap).sort(),['city','compensation','employmentType','minYears','title','workMode'])
  assert.equal(JSON.stringify(snap).includes('secret'),false)
  snap.compensation.min=1
  assert.equal(job.compensation.min,12000000)
  assert.deepEqual(captureJobFacts({title:'name@example.org',city:'نامشخص',salary:'secret',remote:false}),{})
})

test('salary aliases, unit conversions, language variants and missing facts cause no alerts',()=>{
  const same={...job,title:'توسعه دهنده react',city:'کرج',compensation:{
    currency:'IRR',period:'MONTH',min:'۱۲۰٬۰۰۰٬۰۰۰',max:'١٤٠,٠٠٠,٠٠٠'}}
  assert.deepEqual(changedJobFacts(facts,same),[])
  for(const pay of [null,{}, {...compensation,min:0},{...compensation,max:1},{...compensation,currency:'USD'},
    {...compensation,period:'year'},{...compensation,period:null}]){
    assert.deepEqual(changedJobFacts(facts,{compensation:pay,city:'شهر نامشخص',workMode:null,requirements:{minYears:null}}),[])
  }
  assert.deepEqual(changedJobFacts({},job),[])
  assert.deepEqual(changedJobFacts(facts,null),[])
})

test('compare visible changes including a zero requirement and deadlines in Tehran',()=>{
  const before={...facts,expiresAt:'2035-09-10T00:00:00Z'}
  const after={...job,city:'رشت',workMode:'hybrid',requirements:{minYears:1.5,employmentType:'part-time'},
    compensation:{...compensation,max:18000000},expiresAt:'2035-09-09T22:00:00Z'}
  assert.deepEqual(changedJobFacts(before,after).map(c=>c.key),['city','workMode','employmentType','minYears','compensation'])
  assert.deepEqual(changedJobFacts(before,{expiresAt:'2035-09-12'}).map(c=>c.key),['expiresAt'])
})

test('missing, closed, stale and mismatched records never imply deletion',()=>{
  for(const current of [null,{...job,url:url+'2'},{...job,saveKey:'different'},{...job,expired:true},
    {...job,closed:true},{...job,validated:false},{...job,checkedAt:'2000-01-01'},{...job,applyOnBoard:true}]){
    assert.equal(jobChangesControl({track,current,onAccept:()=>{throw Error()}}),null)
  }
  assert.equal(jobChangesControl({track,current:job}),null)
})

test('review does not overwrite facts before explicit acceptance or enroll old records',()=>{
  const saved=[]
  const previous=globalThis.document
  try{
    globalThis.document={createElement:tag=>({tag,children:[],append(...items){this.children.push(...items)},setAttribute(){}})}
    const current={url,city:'یزد',title:'<b>عنوان تازه</b>',requirements:{minYears:null},workMode:'unknown'}
    for(const row of [track,{url}]){
      const size=saved.length
      const control=jobChangesControl({track:row,current,onAccept:v=>{saved.push(v);return true}})
      assert.equal(control.tag,'details')
      assert.equal(saved.length,size)
      const button=control.children.at(-1)
      button.onclick()
      button.onclick()
      assert.equal(saved.length,size+1)
      assert.equal(saved.at(-1).city,'یزد')
      assert.deepEqual(changedJobFacts(saved.at(-1),current),[])
    }
    assert.equal(saved[0].minYears,0)
    assert.equal(saved[0].workMode,'remote')
    assert.equal(saved[1].workMode,undefined)
    assert.equal(track.facts.city,'کرج')
  }finally{
    if(previous===undefined)delete globalThis.document
    else globalThis.document=previous
  }
})
