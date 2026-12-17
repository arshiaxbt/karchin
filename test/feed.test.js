import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import site from '../dist/worker.js'
import sync from '../dist/sync.js'
import { factual } from '../workers/facts.js'
import { sampleFeed } from '../scripts/fixtures.js'

const request = () => new Request('https://example.org/api/jobs')

test('separates required, alternative and optional skills', () => {
  const facts = factual({ title: 'Frontend Developer' }, [
    'Requirements', 'React or Vue', 'TypeScript', 'Minimum 3 years of experience',
    'Nice to have', 'Docker', 'Benefits', 'Excel'
  ].join('\n'))
  assert.deepEqual(facts.requiredSkills, ['typescript'])
  assert.deepEqual(facts.alternativeSkillGroups, [['react', 'vue']])
  assert.deepEqual(facts.preferredSkills, ['docker'])
  assert.equal(facts.requirements.minYears, 3)
  assert.ok(!facts.skills.includes('excel'))
})

test('public response excludes duplicates, stale items and unrelated domains', async () => {
  const feed = sampleFeed()
  const [first] = feed.jobs
  feed.jobs.push(first,
    { ...first, url: 'https://other.example.org/role', title: 'Off site' },
    { ...first, url: first.url + 'x', title: 'Stale', lastSeen: '2000-01-01T00:00:00Z' },
    { ...first, url: first.url + 'y', title: 'Unverified', validated: false })
  const response = await site.fetch(request(), { FEED: { fetch: () => Response.json(feed) } })
  assert.equal(response.status, 200)
  const payload = await response.json()
  assert.equal(payload.jobs.length, 5)
  assert.equal(payload.sources, undefined)
})

test('feed failure returns 503 and private admin data is unavailable without bindings', async () => {
  assert.equal((await site.fetch(request(), {})).status, 503)
  const overview = new Request('https://example.org/admin/api/overview')
  assert.equal((await site.fetch(overview, {})).status, 503)
})

test('skills respect local clause boundaries and salary periods remain unknown', () => {
  const role = { title: 'تحلیلگر داده' }
  const facts = factual(role, 'تسلط به SQL الزامی است. Python مزیت محسوب می‌شود.')
  assert.deepEqual(facts.requiredSkills, ['sql'])
  assert.deepEqual(facts.preferredSkills, ['python'])
  const choice = factual(role, 'SQL + Python or R required')
  assert.deepEqual(choice.requiredSkills, ['sql'])
  assert.deepEqual(choice.alternativeSkillGroups, [['python', 'r']])
  const salary = factual(role, 'حقوق: بین ۳۰ تا ۴۰ میلیون تومان نوع همکاری: تمام وقت')
  assert.deepEqual(salary.compensation, { min: 30000000, max: 40000000, currency: 'IRT', period: null })
  assert.equal(salary.requirements.employmentType, 'full-time')
})

test('fresh schema and private feed read work together', async t => {
  for (const name of ['archive', 'owner_db', 'db']) {
    const db = new DatabaseSync(':memory:')
    t.after(() => db.close())
    db.exec(readFileSync('migrations/' + name + '/0001_initial.sql', 'utf8'))
    if (name !== 'db') continue

    const ts = new Date().toISOString()
    db.prepare('INSERT INTO sources(source,lastSuccess,count) VALUES(?,?,1)').run('demo', ts)
    db.prepare('INSERT INTO registry(id,name,url,source,method,status) VALUES(1,?,?,?,?,?)')
      .run('Example', 'https://jobs.example.org/', 'demo', 'index', 'validated')
    db.prepare('INSERT INTO jobs(id,source,company,title,city,url,firstSeen,lastSeen) VALUES(?,?,?,?,?,?,?,?)')
      .run('j1', 'demo', 'Example', 'Developer', 'tehran', 'https://jobs.example.org/jobs/1', ts, ts)
    db.prepare('INSERT INTO evidence(id,verifiedAt,basis) VALUES(?,?,?)').run('j1', ts, 'JobPosting')

    // Just the D1 methods exercised by the read path.
    const DB = {
      prepare(sql) {
        const query = db.prepare(sql)
        const bind = (...params) => () => ({ results: query.all(...params) })
        return Object.assign(bind(), { bind })
      },
      batch: statements => statements.map(run => run())
    }
    const direct = await sync.fetch(new Request('https://internal/jobs'), { DB })
    assert.deepEqual((await direct.json()).jobs, [])
    // Exercise the same read path with ONLY a reserved test host approved in memory.
    const synthetic = readFileSync('dist/sync.js', 'utf8')
      .replace('const approved=new Map([]);', "const approved=new Map([[1,'https://jobs.example.org/']]);")
    const { default: preview } = await import('data:text/javascript;base64,' + Buffer.from(synthetic).toString('base64'))
    const FEED = { fetch: url => preview.fetch(new Request(url), { DB }) }
    const response = await site.fetch(request(), { FEED })
    assert.equal(response.status, 200)
    const { jobs } = await response.json()
    assert.equal(jobs.length, 1)
    assert.equal(jobs[0].city, 'تهران')
  }
})

test('fresh, stale, renamed and closed employer evidence stay separate', async () => {
  const bundle = readFileSync('dist/sync.js', 'utf8') + '\nexport { reviewedRole, reconcile };'
  const { reviewedRole, reconcile } = await import('data:text/javascript;base64,' + Buffer.from(bundle).toString('base64'))
  const now = Date.now()
  const ts = new Date(now).toISOString()
  const row = { title: 'Developer', url: 'https://jobs.example.org/jobs/2', source: 'demo', company: 'Example' }
  const evidence = reviewedRole(row, '<main><h1>Developer</h1><form>Apply now</form></main>', ts)
  const merge = (proof, changes = {}) => reconcile({ ...row, proof: JSON.stringify(proof), ...changes }, now)
  assert.equal(evidence.state, 'matched')
  assert.equal(merge(evidence).sourceEvidence.confirmedTitle, true)
  assert.equal(merge(evidence).sourceEvidence.application, 'action-and-form')
  const stale = { ...evidence, checkedAt: new Date(now - 25 * 3600000).toISOString() }
  assert.equal(merge(stale).sourceEvidence.confirmedTitle, false)
  assert.equal(merge(evidence, { title: 'Designer' }).sourceEvidence.confirmedTitle, false)
  const closed = reviewedRole(row, '<main><h1>Developer</h1>position is closed</main>', ts)
  assert.equal(closed.state, 'closed')
  assert.equal(merge(closed), null)
})

test('public cards preserve undisclosed companies and allow only supported work modes', async () => {
  const feed = sampleFeed()
  feed.jobs[0].employerDisclosed = false
  feed.jobs[0].sourceEvidence = {
    availableModes: ['onsite', 'remote', 'remote', 'unknown', { private: true }]
  }
  feed.jobs[1].employerDisclosed = 'true'
  feed.jobs[2].employerDisclosed = true
  const response = await site.fetch(request(), { FEED: { fetch: () => Response.json(feed) } })
  assert.equal(response.status, 200)
  const { jobs } = await response.json()
  const byURL = original => jobs.find(job => job.url === original.url)
  assert.equal(byURL(feed.jobs[0]).employerDisclosed, false)
  assert.deepEqual(byURL(feed.jobs[0]).sourceEvidence.availableModes, ['onsite', 'remote'])
  assert.equal(byURL(feed.jobs[1]).employerDisclosed, null)
  assert.equal(byURL(feed.jobs[2]).employerDisclosed, true)
})
