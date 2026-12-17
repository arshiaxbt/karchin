import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize } from '../evaluation/measure.js'

const ok = { milliseconds: 59999, guest: true, unassisted: true, shown: 5, worthApplying: 3, falseMatches: 0 }
const timeout = { ...ok, milliseconds: 60000 }
const failed = { ...ok, milliseconds: null, shown: 0, worthApplying: 0 }

test('first 30 eligible pairs include failures, independent of arm order', () => {
  const rows = Array.from({ length: 31 }, (_, i) => ({
    available: 5, A: i === 30 ? ok : timeout, B: i < 24 || i === 30 ? ok : failed
  }))
  const order = rows.map(() => 'AB')
  const r = summarize(rows, order)
  assert.equal(r.evaluated, 30)
  assert.equal(r.candidate.successes, 24)
  assert.equal(r.candidate.targetReached, true)
  assert.equal(r.candidate.failedAttempts, 6)
  assert.equal(r.baseline.successes, 0)
  assert.equal(r.paired.candidateOnly, 24)
  assert.equal(r.candidate.falsePositiveRate, null)
  order[0] = 'BA'
  const swapped = summarize(rows, order)
  assert.equal(swapped.candidate.targetReached, false)
  assert.equal(swapped.paired.baselineOnly, 1)
})

test('coverage includes everyone and false matches are measured per unserved person', () => {
  const rows = [0, 0, 3, 5].map((available, i) => ({
    available, A: failed, B: i ? failed : { ...ok, worthApplying: 0, falseMatches: 3 }
  }))
  const r = summarize(rows, ['AB', 'BA', 'BA', 'AB'])
  assert.deepEqual(r.coverage, { none: 2, oneToFour: 1, fiveOrMore: 1 })
  assert.equal(r.candidate.falsePositiveRate, 0.5)
  assert.equal(r.candidate.targetReached, null)
})

test('guest access and unassisted use are required and free text is rejected', () => {
  const row = { available: 6, A: { ...ok, guest: false }, B: { ...ok, unassisted: false } }
  assert.equal(summarize([row], ['AB']).paired.neither, 1)
  assert.throws(() => summarize([{ ...row, note: 'extra' }], ['AB']))
  assert.throws(() => summarize([row], []))
  assert.throws(() => summarize([{ ...row, A: { ...ok, shown: 1 } }], ['BA']))
})
