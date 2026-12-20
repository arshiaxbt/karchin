import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MOTION_SCENARIOS,
  buildLiveMotionScenario,
  sampleCubicBezier,
  computeEvidenceTelemetry,
  createMotionEngine
} from '../web/motion-engine.js'

test('V6 motion engine: 3 Iranian career scenarios, cubic-bezier packet sampler & live CV reactivity', () => {
  assert.equal(MOTION_SCENARIOS.length, 3)
  assert.deepEqual(MOTION_SCENARIOS.map(s => s.id), ['android', 'data', 'product'])

  const frames = sampleCubicBezier([382, 62], [312, 62], [206, 56], [142, 56], 10)
  assert.equal(frames.length, 11)
  assert.equal(frames[0].opacity, 0)
  assert.equal(frames[10].opacity, 0)
  assert.equal(frames[5].opacity, 1)
  assert.match(frames[5].transform, /^translate\(\d+\.\dpx, \d+\.\dpx\)$/)

  assert.equal(buildLiveMotionScenario({ text: 'کوتاه', skills: [] }), null)
  const live = buildLiveMotionScenario({
    text: 'توسعه‌دهنده بک‌اند با تجربه Go و PostgreSQL در سامانه‌های پرداخت',
    role: 'Backend Developer',
    skills: ['Go', 'PostgreSQL', 'Docker'],
    city: 'تهران'
  })
  assert.ok(live)
  assert.equal(live.id, 'live')
  assert.equal(live.nodes[0].label, 'Go')
  assert.equal(live.nodes[1].label, 'PostgreSQL')
  assert.match(live.winner.meta, /تهران/)
})

test('V6 motion engine: truthful 4-axis evidence telemetry without fabricating scores on thin postings', () => {
  const rich = computeEvidenceTelemetry({
    matchedRequired: ['Kotlin', 'Android SDK'],
    missingRequired: ['Compose'],
    titleExact: true,
    city: 'تهران',
    remote: true,
    hasDisclosedCompensation: true,
    postedAt: '2026-12-20T00:00:00Z'
  })
  assert.equal(rich.length, 4)
  assert.equal(rich[0].pct, 67)
  assert.match(rich[0].note, /۲ از ۳ مهارت الزامی/)
  assert.equal(rich[1].pct, 95)
  assert.equal(rich[3].pct, 100)

  const thin = computeEvidenceTelemetry({
    title: 'برنامه‌نویس وب',
    city: 'شهر نامشخص'
  })
  assert.equal(thin[0].pct, 0)
  assert.match(thin[0].note, /بدون فهرست مهارت/)
  assert.match(thin[3].note, /فقط عنوان و شهر موجوده/)
})

test('V6 motion engine: honors prefers-reduced-motion with zero active trace animations', () => {
  const engine = createMotionEngine({
    window: { matchMedia: () => ({ matches: true }) },
    document: null
  })
  assert.equal(engine.isReducedMotion(), true)
})
