// Explicit, bounded deployment smoke test. Never part of npm test or PR checks.
// The public job texts and IDs remain in memory. All queries are fixed fixtures.
import assert from 'node:assert/strict'

import { referencePair, hybridOrder } from './semantic-reference.mjs'

const origin='https://karchin.arshiaxbt.workers.dev'
async function checkPair() {
  const {GITHUB_ACTIONS,GITHUB_REPOSITORY,GITHUB_EVENT_NAME,GITHUB_REF,GITHUB_RUN_ATTEMPT} = process.env
  if (process.argv.length!==3 || process.argv[2]!=='--opt-in-synthetic-pair') {
    throw Error('Explicit opt-in required. See docs/bilingual.md')
  }
  if (GITHUB_ACTIONS==='true' && !(GITHUB_REPOSITORY==='arshiaxbt/karchin' &&
      GITHUB_EVENT_NAME==='push' && GITHUB_REF==='refs/heads/main' && GITHUB_RUN_ATTEMPT==='1')) {
    throw Error('Restricted to a first-run push on the original main branch')
  }

  const get=path=>fetch(origin+path,{
    credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)
  })
  const page=await get('/')
  assert.ok(page.ok,'Public page unavailable')
  if (!(await page.text()).includes('data-kc-semantic="enabled"')) {
    console.log('Skipped both live checks. Cloud comparison is disabled.')
    return
  }
  const feed=await get('/api/jobs')
  assert.ok(feed.ok,'Public job feed unavailable')
  const {jobs}=await feed.json()
  // Print counts only. Coverage is a snapshot, independent of AI quality.
  const domains=['irantalent.com','jobinja.ir','karlancer.com','quera.org','jobvision.ir','divar.ir','ponisha.ir']
  const counts=Object.fromEntries(domains.map(host=>[host,0]))
  for(const listing of jobs){
    const host=URL.parse(listing.url)?.hostname.replace(/^www\./,'')
    if(Object.hasOwn(counts,host))counts[host]++
  }
  console.log('Verified public feed by destination', JSON.stringify(counts))
  const ids=new Set(jobs.map(j=>j.id))
  assert.ok(ids.size>8, 'Insufficient public corpus for a whole-feed check')
  const pair=referencePair(jobs)
  const {analyst,accountant}=pair
  let prior
  for (const [language,role] of [['fa','تحلیلگر داده'],['en','data analyst']]) {
    const res=await fetch(origin+'/api/semantic',{
      method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
      headers:{Origin:origin,'Content-Type':'application/json'},
      body:JSON.stringify({consent:true,role,skills:['SQL','Power BI'],scope:'all'}),
      signal:AbortSignal.timeout(15000)
    })
    console.log('Synthetic corpus HTTP response',language,res.status)
    assert.equal(res.status,200)
    assert.match(res.headers.get('cache-control')||'',/no-store/)
    const {ok,scores,total,indexed,pending}=await res.json()
    assert.equal(ok,true)
    assert.ok(Array.isArray(scores))
    assert.ok([total,indexed,pending].every(n=>Number.isSafeInteger(n)&&n>=0))
    assert.equal(total,indexed+pending)
    assert.equal(indexed,scores.length)
    assert.ok(scores.every(s=>/^kc_[0-9a-f]{16}$/.test(s.id)&&Number.isFinite(s.similarity)&&s.similarity>=0&&s.similarity<=1))
    const seen=new Map(scores.map(s=>[s.id,s.similarity]))
    assert.equal(seen.size,indexed)
    // The scheduled sync may publish a fresh snapshot between GET and POST.
    const overlap=scores.filter(s=>ids.has(s.id)).length
    const beyondEight=jobs.slice(8).filter(j=>seen.has(j.id)).length
    console.log('Public corpus coverage',language,JSON.stringify({feed:ids.size,total,indexed,pending,overlap,beyondEight}))
    assert.ok(beyondEight>0,'Expected at least one scored job past the first eight in feed order')
    assert.ok(overlap>8,'Expected matches outside the original eight')
    if(prior){
      const shared=[...seen.keys()].filter(id=>prior.has(id))
      const differences=shared.map(id=>Math.abs(seen.get(id)-prior.get(id)))
      const maxDelta=differences.reduce((a,b)=>Math.max(a,b),0)
      console.log('Cross-language score agreement',JSON.stringify({shared:shared.length,maxDelta}))
    }
    prior=seen
    if (analyst && accountant && seen.has(analyst.id) && seen.has(accountant.id)) {
      const order=hybridOrder(jobs,pair,language,role,seen)
      console.log('Hybrid reference ranks',language,JSON.stringify(order))
      console.log('Reference pair similarities',language,{
        analyst:seen.get(analyst.id)??null, accountant:seen.get(accountant.id)??null
      })
      assert.ok(order.analyst!==null,'Missing hybrid analyst result')
      assert.ok(order.accountant===null||order.accountant>order.analyst,'Unexpected reference order')
    } else {
      console.log('Hybrid pair unavailable in the shared public snapshot',language)
    }
  }
}

await checkPair()
