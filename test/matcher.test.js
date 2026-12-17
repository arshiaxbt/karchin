import test from 'node:test'
import assert from 'node:assert/strict'
import { jobs, rank, absorb, filterJobs } from '../web/matcher.js'
import { sampleFeed } from '../scripts/fixtures.js'

jobs.push(...absorb(sampleFeed()))

test('distinguishes accounting from sales despite shared Excel', () => {
  const results = rank('حسابدار با چهار سال سابقه حسابداری و تسلط بر Excel')
  assert.equal(results[0]?.j.title, 'حسابدار')
  assert.ok(!results.some(({ j }) => j.title.includes('فروش')))
})

test('avoids ranking unrelated work on office tools alone', () => {
  assert.equal(rank('دندانپزشک با سابقه درمان بیماران، مسلط به Word و Excel').length, 0)
})

test('connects a Persian profile to an English role', () => {
  const results = rank('کارشناس تحلیل داده با سه سال تجربه Power BI SQL')
  assert.equal(results[0]?.j.title, 'Data Analyst')
})

test('remote filter excludes hybrid and on-site roles', () => {
  const rows = jobs.map(j => ({ j }))
  const remote = filterJobs(rows, '', true)
  assert.equal(remote.length, 2)
  assert.ok(remote.every(({ j }) => j.remote === true))
})

test('metadata survives browser ingestion without inventing evidence', () => {
  const feed = sampleFeed()
  const record = feed.jobs[0]
  record.brand = '  Example  '
  record.occupation = '  Accounting '
  record.sourceEvidence = { confirmed: true }
  const parsed = absorb(feed)
  const job = parsed.find(row => row.url === record.url)
  assert.equal(job.brand, 'Example')
  assert.equal(job.occupation, 'Accounting')
  assert.deepEqual(job.sourceEvidence, { confirmed: true })
  assert.equal(parsed.find(row => row.url === feed.jobs[1].url).sourceEvidence, null)
})
