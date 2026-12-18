import test from 'node:test'
import assert from 'node:assert/strict'
import site from '../dist/worker.js'
import { publisherRenderedCards } from '../workers/extra-publishers.js'
import { absorb } from '../web/matcher.js'

for(const path of ['/co/demo','/'])test('Ten openings survive the public Worker and browser on board '+path,async()=>{
  const row={source:'demo',name:'Example',url:'https://careers.example.org'+path}
  const results=Array.from({length:10},(_,i)=>({width:200,height:80,html:
    '<p class="text-info">Data analyst '+i+'</p><img src="location.svg"><span>شیراز</span><button>ارسال رزومه</button>'}))
  const cards=publisherRenderedCards(row,[{selector:'.border-bottom',results}],{
    roleText:s=>s,hash:s=>s,validTitle:s=>s.startsWith('Data analyst')
  })
  assert.equal(cards.length,10)
  const jobs=cards.map(j=>({...j,sourceEvidence:{confirmedTitle:true,companyBasis:'board',application:'board-action'},applyOnBoard:j.basis==='board',validated:true,lastSeen:new Date().toISOString()}))
  const sources=[{source:row.source,hostname:'careers.example.org',indexUrl:row.url,company:row.name}]
  const env={FEED:{async fetch(){return Response.json({jobs:[...jobs,jobs[0]],sources})}}}
  const response=await site.fetch(new Request('https://example.org/api/jobs'),env)
  assert.equal(response.status,200)
  const payload=await response.json()
  assert.equal(payload.jobs.length,10)
  const visible=absorb(payload)
  assert.equal(visible.length,10)
  assert.equal(new Set(visible.map(j=>j.publicId)).size,10)
  assert.equal(new Set(visible.map(j=>j.saveKey)).size,10)
  assert.deepEqual(new Set(visible.map(j=>j.url)),new Set(cards.map(j=>j.url)))
})

test('The root URL exception requires a verified card on the exact board with its own matching fragment',async()=>{
  const base='https://careers.example.org/'
  const source={source:'demo',hostname:'careers.example.org',indexUrl:base,company:'Example'}
  const proof={confirmedTitle:true,companyBasis:'board',application:'board-action'}
  const fragment='#:~:text=Quality%20analyst,Shiraz'
  const card={source:'demo',company:'Example',title:'Quality analyst',city:'Shiraz',url:base+fragment,
    applyOnBoard:true,basis:'board',sourceEvidence:proof,validated:true,lastSeen:new Date().toISOString()}
  async function count(job,src=source){
    const env={FEED:{async fetch(){return Response.json({jobs:[job],sources:[src]})}}}
    const res=await site.fetch(new Request('https://example.org/api/jobs'),env)
    assert.equal(res.status,200)
    return (await res.json()).jobs.length
  }
  assert.equal(await count(card),1)
  for(const delta of [
    {url:base},{url:base+'#other'},{url:base+'?id=1'+fragment},{url:base+fragment+'&text=other'},
    {url:'https://external.example.org/'+fragment},{url:base+'/'+fragment},
    {url:base+'#:~:text=%ZZ,Shiraz'},{city:'Tehran'},{title:'Other'},{applyOnBoard:false},
    {basis:'detail'},{validated:false},{stale:true},{sourceEvidence:null},
    {sourceEvidence:{...proof,confirmedTitle:false}},{sourceEvidence:{...proof,companyBasis:'posting'}},
    {sourceEvidence:{...proof,application:'detail-only'}}
  ])assert.equal(await count({...card,...delta}),0)
  assert.equal(await count(card,{...source,indexUrl:base+'other'}),0)
})
