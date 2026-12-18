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
  const ids=new Set(jobs.map(j=>j.id))
  assert.ok(ids.size>8, 'Insufficient public corpus for a whole-feed check')
  const analyst=jobs.find(j=>/تحلیل[ ‌]*گر داده|data analyst/i.test(j.title))
  const accountant=jobs.find(j=>/حسابدار|accountant/i.test(j.title))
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
    console.log('Public corpus coverage',language,{feed:ids.size,total,indexed,pending,overlap})
    assert.ok(overlap>8,'Expected matches outside the original eight')
    if (analyst && accountant) {
      console.log('Reference pair similarities',language,{
        analyst:seen.get(analyst.id)??null, accountant:seen.get(accountant.id)??null
      })
    }
  }
}

await checkPair()
