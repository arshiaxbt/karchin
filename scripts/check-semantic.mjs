// Explicit, bounded deployment smoke test. Never part of npm test or PR checks.
// The public job texts and IDs remain in memory. All queries are fixed fixtures.
import assert from 'node:assert/strict'
import { reportPublicSources } from './source-counts.mjs'

import { parseResumeProfile } from '../web/bilingual.js'
import { absorb, analyzeProfile, discoveryPlan } from '../web/matcher.js'
import { discoverySignals } from '../web/evidence.js'
import { referencePair, hybridOrder } from './semantic-reference.mjs'

const origin='https://karchin.arshiaxbt.workers.dev'
async function checkPair() {
  const {GITHUB_ACTIONS,GITHUB_REPOSITORY,GITHUB_EVENT_NAME,GITHUB_REF,GITHUB_RUN_ATTEMPT} = process.env
  const feedOnly=process.argv[2]==='--public-coverage'
  if (process.argv.length!==3 || (!feedOnly && process.argv[2]!=='--opt-in-synthetic-pair')) {
    throw Error('Explicit opt-in required. See docs/bilingual.md')
  }
  if (GITHUB_ACTIONS==='true' && !(GITHUB_REPOSITORY==='arshiaxbt/karchin' &&
      GITHUB_EVENT_NAME==='push' && GITHUB_REF==='refs/heads/main' && GITHUB_RUN_ATTEMPT==='1')) {
    throw Error('Restricted to a first-run push on the original main branch')
  }

  const get=path=>fetch(origin+path,{
    credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)
  })
  if(!feedOnly){
    const page=await get('/')
    assert.ok(page.ok,'Public page unavailable')
    const html = await page.text()
    if (!html.includes('data-kc-semantic="enabled"')) {
      console.log('Skipped both live checks. Cloud comparison is disabled.')
      return
    }
    assert.ok(html.includes('data-kc-discover="enabled"'),'Review unavailable')
  }
  const feed=await get('/api/jobs')
  assert.ok(feed.ok,'Public job feed unavailable')
  const {jobs}=await feed.json()
  reportPublicSources(jobs)
  // Print counts only. Coverage is a snapshot, independent of AI quality.
  const domains=['irantalent.com','jobinja.ir','karlancer.com','quera.org','karboom.io',
    'iranestekhdam.ir','kardix.com','freelancito.com','parscoders.com','hrcando.ir','careers.blubank.ir','jobs.bimeh.com','careers.okala.com',
    'jobvision.ir','divar.ir','ponisha.ir']
  const counts=Object.fromEntries(domains.map(host=>[host,0]))
  const hosts=new Set(), boards=[]
  for(const listing of jobs){
    const host=URL.parse(listing.url)?.hostname.replace(/^www\./,'')
    if(!host)continue
    hosts.add(host)
    const domain=domains.find(d=>host===d||host.endsWith('.'+d))
    if(domain)counts[domain]++
    if(listing.applyOnBoard===true)boards.push(listing)
  }
  console.log('Verified public feed by destination', JSON.stringify(counts))
  console.log('Destination host count',hosts.size)
  const targets=boards.filter(j=>j.applyOnBoard&&URL.parse(j.url)?.hash.startsWith('#:~:text='))
  const cardCount=absorb({jobs:boards}).length
  console.log('Board destination visibility',JSON.stringify({
    feed:boards.length,cards:cardCount,fragments:targets.length,
    uniqueTargets:new Set(targets.map(j=>j.url)).size
  }))
  assert.equal(cardCount,boards.length)
  const root=boards.filter(j=>URL.parse(j.url)?.pathname==='/')
  const rootTargets=new Set(root.filter(j=>URL.parse(j.url)?.hash.startsWith('#:~:text=')).map(j=>j.url))
  const visible=absorb({jobs})
  const publicIds=new Set(visible.map(j=>j.publicId))
  // A bulletin URL without its exact numeric query would open a listing page.
  const bulletin=jobs.filter(j=>/^(?:www\.)?jobyabi\.com$/i.test(new URL(j.url).hostname))
  const valid=bulletin.filter(j=>/^https:\/\/(?:www\.)?jobyabi\.com\/news\.php\?p=[1-9]\d{0,8}$/.test(j.url))
  const destinations=new Map(visible.map(j=>[j.publicId,j.url]))
  const intact=valid.filter(j=>destinations.get(j.id)===j.url)
  console.log('Bulletin detail visibility',JSON.stringify({feed:bulletin.length,valid:valid.length,intact:intact.length}))
  assert.equal(intact.length,bulletin.length)
  const rootVisible=root.filter(j=>publicIds.has(j.id)).length
  console.log('Root board visibility',JSON.stringify({
    feed:root.length,uniqueTargets:rootTargets.size,visible:rootVisible
  }))
  assert.equal(rootVisible,root.length)
  assert.equal(rootTargets.size,root.length)
  const ids=new Set(jobs.map(j=>j.id))
  if(feedOnly){
    const status=await get('/api/semantic/status')
    assert.ok(status.ok,'Status endpoint unavailable')
    const {ok,total,indexed,pending}=await status.json()
    assert.equal(ok,true)
    assert.ok([total,indexed,pending].every(n=>Number.isSafeInteger(n)&&n>=0))
    assert.equal(total,indexed+pending)
    console.log('Public corpus coverage',JSON.stringify({feed:ids.size,browser:publicIds.size,total,indexed,pending}))
    return
  }
  assert.ok(ids.size>8, 'Insufficient public corpus for a whole-feed check')
  const pair=referencePair(jobs)
  const {analyst,accountant}=pair
  const post=(path,input)=>fetch(origin+path,{
    method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
    headers:{Origin:origin,'Content-Type':'application/json'},
    body:JSON.stringify(input),signal:AbortSignal.timeout(15000)
  })
  let prior, priorRole,initialPending
  for (const [language,cv] of [
    ['fa','سوابق شغلی\nداشبورد طراحی کردم'],
    ['en','Work Experience\nBuilt dashboards']
  ]) {
    const plan=discoveryPlan(parseResumeProfile(cv,{analyzeProfile}),'',discoverySignals)
    assert.deepEqual(plan?.body,{consent:true,target:'',role:'',skills:[],signals:['dashboard']})
    const {skills,signals}=plan.body
    const response=await post('/api/discover',plan.body)
    console.log('Resume AI response',language,response.status)
    assert.equal(response.status,200)
    assert.match(response.headers.get('cache-control')||'',/no-store/)
    const profile=await response.json()
    assert.equal(profile.ok,true)
    assert.equal(profile.basis,'inferred')
    assert.deepEqual(profile.signals,signals)
    assert.ok(profile.evidence.every(skill=>skills.includes(skill)))
    const role=plan.read(profile)?.role
    assert.ok(typeof role==='string' && role.length>0 && role.length<=100)
    console.log('Resume AI inferred role',language,JSON.stringify({
      analyst:/^(?:data analyst|تحلیلگر داده)$/i.test(role),
      signalCount:signals.length,evidenceCount:profile.evidence.length,
      sameAsPrior:priorRole===undefined?null:priorRole===role
    }))
    assert.equal(role.toLowerCase(),'data analyst')
    if(priorRole)assert.equal(role,priorRole)
    priorRole=role
    const res=await post('/api/semantic',{consent:true,role,skills,scope:'all'})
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
    if(initialPending===undefined)initialPending=pending
    if(prior){
      console.log('Index backlog first and latest',initialPending,pending)
      const shared=[...seen.keys()].filter(id=>prior.has(id))
      const differences=shared.map(id=>Math.abs(seen.get(id)-prior.get(id)))
      const maxDelta=differences.reduce((a,b)=>Math.max(a,b),0)
      console.log('Cross-language score agreement',JSON.stringify({shared:shared.length,maxDelta}))
    }
    prior=seen
    const order=hybridOrder(jobs,pair,language,role,seen,Date.now(),cv)
    console.log('Hybrid reference ranks',language,JSON.stringify(order))
    if (analyst && accountant && seen.has(analyst.id) && seen.has(accountant.id)) {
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
