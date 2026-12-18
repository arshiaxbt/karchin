import test from 'node:test'
import assert from 'node:assert/strict'
import site from '../dist/worker.js'
import { publisherRenderedCards } from '../workers/extra-publishers.js'
import { absorb } from '../web/matcher.js'

test('Ten openings on a shared board survive the public Worker and browser as distinct destinations',async()=>{
  const row={source:'demo',name:'Example',url:'https://careers.example.org/co/demo'}
  const results=Array.from({length:10},(_,i)=>({width:200,height:80,html:
    '<p class="text-info">Data analyst '+i+'</p><img src="location.svg"><span>شیراز</span><button>ارسال رزومه</button>'}))
  const cards=publisherRenderedCards(row,[{selector:'.border-bottom',results}],{
    roleText:s=>s,hash:s=>s,validTitle:s=>s.startsWith('Data analyst')
  })
  assert.equal(cards.length,10)
  const jobs=cards.map(j=>({...j,applyOnBoard:j.basis==='board',validated:true,lastSeen:new Date().toISOString()}))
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
