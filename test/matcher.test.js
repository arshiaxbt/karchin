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
