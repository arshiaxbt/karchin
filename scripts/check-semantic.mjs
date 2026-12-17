// Explicit, bounded deployment smoke test. Never part of npm test or PR checks.
// The public job texts and IDs remain in memory. All queries are fixed fixtures.
import assert from 'node:assert/strict'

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
  // Fixed roles allow a cross-language comparison on the same pair of jobs.
  const candidates=jobs.filter(j=>/^kc_[0-9a-f]{16}$/.test(j?.id))
  const a=candidates.find(j=>/تحلیل[ ‌]*گر داده|data analyst/i.test(j.title))
  const b=candidates.find(j=>/حسابدار|accountant/i.test(j.title) && j.id!==a?.id)
  if (!a || !b) {
    console.log('Skipped both live checks. The public feed lacks a comparable analyst and accountant pair.')
    return
  }
  const ids=[a.id,b.id]
  const roles=['analyst','accountant']
  for (const [language,role] of [['fa','تحلیلگر داده'],['en','data analyst']]) {
    const res=await fetch(origin+'/api/semantic',{
      method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
      headers:{Origin:origin,'Content-Type':'application/json'},
      body:JSON.stringify({consent:true,role,skills:['SQL','Power BI'],ids}),
      signal:AbortSignal.timeout(12000)
    })
    console.log('Synthetic pair HTTP response',language,res.status)
    assert.equal(res.status,200)
    assert.match(res.headers.get('cache-control')||'',/no-store/)
    const data=await res.json()
    assert.ok(data.ok===true && data.scores?.length===2)
    assert.ok(data.scores.every((s,i)=>s.id===ids[i] && Number.isFinite(s.similarity) &&
      s.similarity>=0 && s.similarity<=1))
    const result=data.scores.map(({similarity},i)=>({role:roles[i],similarity}))
      .sort((a,b)=>b.similarity-a.similarity)
    console.log('Semantic pair order',language,JSON.stringify(result))
  }
}

await checkPair()
