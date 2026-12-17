import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Keep the Worker entry point private. Expose only test bindings in this process.
const bundle = readFileSync('dist/sync.js', 'utf8') +
  '\nexport { indexLinks, detailBatch, supplementalRole, supplementalKey, appendSnapshot, supplemental };'
const { indexLinks, detailBatch, supplementalRole, supplementalKey, appendSnapshot, supplemental } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle).toString('base64'))

const config = { kind: 'agency', source: 'demo', employer: 'Example',
  baseURL: 'https://jobs.example.org/openings', pattern: '^/jobs/[0-9]+$' }
const ts = '2026-04-01T10:00:00.000Z'
const url = 'https://jobs.example.org/jobs/1'

test('supplemental source list is empty, public links are bounded, filtered and batched', () => {
  assert.deepEqual(supplemental, [])
  const paths = ['/jobs/1', '/jobs/2', '/jobs/3', '/jobs/4', '/jobs/5', '/jobs/6',
    '/jobs/2', '/jobs/7?apply=1', '/jobs/8#form', 'https://sub.jobs.example.org/jobs/9',
    'http://jobs.example.org/jobs/10', '/unknown', '//user@jobs.example.org/jobs/11']
  const listing = items => items.map(path => '<a href="' + path + '">Role</a>').join('')
  const items = indexLinks(listing(paths), config, p => p !== '/jobs/6')
  assert.deepEqual(items.map(u => new URL(u).pathname), paths.slice(0, 5))
  const first = detailBatch(items, 0), rest = detailBatch(items, first.cursor)
  assert.deepEqual([first.next.length, rest.next.length, rest.cursor], [4, 1, 5])
  assert.equal(indexLinks(listing(Array.from({ length: 180 }, (_, i) => '/jobs/' + i)), config, () => true).length, 140)
})

function ld(fields = {}, city = 'Tehran') {
  const posting = { '@type': 'JobPosting', title: 'Data Engineer', url,
    datePosted: '2026-03-10', description: 'SQL required. PRIVATE_FIXTURE',
    jobLocation: { address: { addressLocality: city } }, ...fields }
  return '<script type="application/ld+json">' + JSON.stringify(posting) + '</script>'
}
const action = '<button>Apply now</button>'
const read = doc => supplementalRole(config, doc, url, ts)
test('agency evidence requires a fresh publication, a verified city and a direct application path', () => {
  const job = read(ld() + action)
  assert.equal(job.city, 'تهران')
  assert.match(job.company, /Example.*اعلام‌نشده/)
  assert.doesNotMatch(JSON.stringify(job), /PRIVATE_FIXTURE/)
  for (const doc of [ld(), ld() + ld() + action, ld({}, 'Tashkent') + action,
    ld({ datePosted: undefined }) + action, ld({ datePosted: '2025-10-01' }) + action,
    ld({ datePosted: '2026-04-05' }) + action, ld({ validThrough: '2026-03-31' }) + action,
    ld({ url: 'https://other.example.org/jobs/1' }) + action, ld() + 'position closed' + action]) {
    assert.equal(read(doc), undefined)
  }
  assert.equal(read(ld({ directApply: true })).title, job.title)
  const key = u => supplementalKey('agency', u, job.company, job.title, job.city)
  assert.notEqual(key(job.url), key(job.url + '2'))
})

test('employer detail fallback requires the same role and an active application control', () => {
  const employer = { ...config, kind: 'employer' }
  const read = (html, title = 'Data Engineer') => supplementalRole(employer, html, url, ts, title)
  const heading = '<h1>Data Engineer</h1>'
  assert.equal(read(heading + action).title, 'Data Engineer')
  assert.equal(read(heading + action, 'Developer'), undefined)
  assert.equal(read(heading), undefined)
  assert.equal(read(ld({ directApply: true })), undefined)
})

test('supplemental batches extend a daily snapshot without rewriting prior observations', () => {
  const first = {id:'first', url, title:'Original'}
  const other = {id:'next', url:url + '2', title:'Another vacancy'}
  const baseline = { source:{source:'demo'}, jobs:[first] }
  const merged = appendSnapshot(baseline,[{ ...first,title:'Updated title' },
    { ...first,id:'changed-id' },other,other])
  assert.deepEqual(merged.jobs,[first,other])
  assert.deepEqual(appendSnapshot(merged,[other]),merged)
  assert.deepEqual(baseline.jobs,[first])
})

test('structured labels preserve stronger clauses and ignore unrelated postings and markup', () => {
  const active = { ...config, explicitSkills: true }
  const heading = '<h1>Data Engineer</h1>'
  const skills = ['SQL', 'Python', 'R', 'Docker', 'React', 'Git', 'Linux', 'junk <b>HTML</b>', 'Azure expert']
  const description = 'SQL required. Python or R required. Docker preferred. React not required.'
  const other = ld({ url: 'https://jobs.example.org/jobs/2', skills: ['Java'] })
  const html = heading + ld({ description, skills }) + other + action
  const { facts } = supplementalRole(active, html, url, ts)
  assert.deepEqual(facts.requiredSkills, ['sql'])
  assert.deepEqual(facts.preferredSkills, ['docker'])
  assert.deepEqual(facts.alternativeSkillGroups, [['python','r']])
  assert.deepEqual([...facts.skills].sort(), ['docker','git','linux','python','r','sql'])
  assert.ok(!supplementalRole(config, html, url, ts).skills.includes('linux'))
  const mixed = heading + ld({ skills: ['Git','AWS'], description: 'Git is required but AWS is not required.' }) + action
  assert.deepEqual(supplementalRole(active, mixed, url, ts).facts.requiredSkills, ['git'])
  assert.ok(!supplementalRole(active, mixed, url, ts).skills.includes('aws'))
  const persian = heading + ld({ skills: ['SQL','Python'], description: 'SQL الزامی است، Python مزیت است.' }) + action
  const fa = supplementalRole(active, persian, url, ts).facts
  assert.deepEqual(fa.requiredSkills, ['sql'])
  assert.deepEqual(fa.preferredSkills, ['python'])
  const banned = heading + ld({ skills: ['Python'], description: 'پایتون الزامی نیست.' }) + action
  assert.ok(!supplementalRole(active, banned, url, ts).skills.includes('python'))
})

test('explicit skill arrays require unique URL, title, and a bounded list of strings', () => {
  const active = { ...config, explicitSkills: true }
  const heading = '<h1>Data Engineer</h1>'
  const base = { skills: ['Git', 'Linux'], description: '' }
  const parse = doc => supplementalRole(active, doc + action, url, ts)
  const plain = parse(heading + ld(base))
  assert.deepEqual(plain.skills, ['git', 'linux'])
  assert.deepEqual(plain.facts.requiredSkills, [])
  assert.deepEqual(plain.facts.preferredSkills, [])
  for (const invalid of [
    ld(base), '<h1>Other role</h1>' + ld(base), heading + ld({ ...base, url: undefined }),
    heading + ld({ ...base, url: 'https://other.example.org/jobs/1' }),
    heading + ld(base) + ld(base), heading + ld({ ...base, skills: 'Git' }),
    heading + ld({ ...base, skills: ['Git', 42] }),
    heading + ld({ ...base, skills: Array(65).fill('Git') })
  ]) assert.ok(!parse(invalid)?.skills.includes('git'))
})
