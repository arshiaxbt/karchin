import test from 'node:test'
import assert from 'node:assert/strict'
import { sourceCounts } from '../scripts/source-counts.mjs'

test('Public source totals preserve shared labels and multiple destination hosts without exposing raw attributes',()=>{
  const text='Example withheld'
  const jobs=[
    {source:'demo-one',sourceName:text,url:'https://www.one.example.org/job/1'},
    {source:'demo-one',sourceName:text,url:'https://two.example.org/job/2'},
    {source:'demo-two',sourceName:text,url:'https://one.example.org/job/3'}
  ]
  const output=sourceCounts(jobs)
  assert.deepEqual(sourceCounts([...jobs].reverse()),output)
  assert.deepEqual(output.sources.map(x=>x.count).sort(),[1,2])
  assert.deepEqual(output.sources.map(x=>x.hosts).sort(),[1,2])
  assert.equal(output.jobs,3)
  assert.equal(output.groups,2)
  assert.equal(output.hosts,2)
  assert.equal(output.sharedNames,1)
  assert.equal(output.sharedHosts,1)
  assert.equal(output.collisions,0)
  assert.doesNotMatch(JSON.stringify(output),/demo|withheld|example\.org/)
})
