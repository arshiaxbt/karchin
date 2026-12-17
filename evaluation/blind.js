// All positions are local, one-based vacancy codes. No contact or job text enters this module.
import { summarize } from './measure.js'

function check(condition) {
  if (!condition) throw Error('Invalid, incomplete or inconsistent coded study data')
}
function shape(x, keys) {
  check(x && typeof x === 'object' && !Array.isArray(x) &&
    Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k)))
}
const integer = (x, max, min = 0) => Number.isSafeInteger(x) && x >= min && x <= max
function codes(list, max, limit = max) {
  check(Array.isArray(list) && list.length <= limit && new Set(list).size === list.length &&
    list.every(id => integer(id, max, 1)))
}
function shuffle(values, draw) {
  const out = values.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = draw(i + 1)
    check(integer(j, i))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function enrollment(n, size, device = false) {
  check(integer(n, 1000, 1) && integer(size, 10000, 1) && typeof device === 'boolean')
  return {
    device, size, snapshot: null, builds: [null, null],
    rows: Array.from({ length: n }, () => ({
      consent: false, city: null, role: null, language: null,
      first: null, second: null, adjudicated: null
    }))
  }
}

function labels(row, size) {
  shape(row, ['consent','city','role','language','first','second','adjudicated'])
  check(row.consent === true && integer(row.city, 99) && integer(row.role, 99) && integer(row.language, 3))
  for (const list of [row.first, row.second, row.adjudicated]) codes(list, size)
  const left = new Set(row.first), right = new Set(row.second)
  // The adjudicator marks only disputed jobs that are suitable.
  check(row.adjudicated.every(k => left.has(k) !== right.has(k)))
  return new Set([...row.first.filter(k => right.has(k)), ...row.adjudicated])
}

export function validateStudy(study) {
  shape(study, ['device','size','snapshot','builds','rows'])
  check(typeof study.device === 'boolean' && integer(study.size, 10000, 1))
  check(typeof study.snapshot === 'string' && /^[a-f0-9]{64}$/.test(study.snapshot))
  check(Array.isArray(study.builds) && study.builds.length === 2 &&
    study.builds.every(b => typeof b === 'string' && /^[a-f0-9]{40}$/.test(b)))
  check(study.device || study.builds[0] !== study.builds[1])
  check(Array.isArray(study.rows) && integer(study.rows.length, 1000, 1))
  return study.rows.map(row => labels(row, study.size))
}

export function assign(study, draw) {
  validateStudy(study)
  const order = shuffle(study.rows.map((_, i) => i % 2 ? 'BA' : 'AB'), draw)
  if (draw(2)) order.forEach((code,i) => { order[i] = code === 'AB' ? 'BA' : 'AB' })
  const arm = () => ({ snapshot: null, build: null, guest: null, unassisted: null,
    milliseconds: null, error: null, ranked: null })
  return { order, trials: order.map(() => ({ A: arm(), B: arm(), deviceState: study.device ? null : 0 })) }
}

function validateTrial(study, trial, order) {
  check(order === 'AB' || order === 'BA')
  shape(trial, ['A','B','deviceState'])
  // 1 actual on-device result, 2 unavailable, 3 declined, 4 failed; 2–4 are local fallbacks.
  check(study.device ? integer(trial.deviceState,4,1) : trial.deviceState === 0)
  for (const key of ['A','B']) {
    const a = trial[key]
    shape(a, ['snapshot','build','guest','unassisted','milliseconds','error','ranked'])
    check(a.snapshot === study.snapshot && a.build === study.builds[order.indexOf(key)])
    check(typeof a.guest === 'boolean' && typeof a.unassisted === 'boolean')
    codes(a.ranked, study.size, 5)
    check(integer(a.error, 3) && (a.error === 0 ? integer(a.milliseconds, 86400000) :
      a.ranked.length === 0 && a.milliseconds === null))
  }
  return [...new Set([...trial.A.ranked, ...trial.B.ranked])]
}

export function ballots(study, assigned, draw) {
  validateStudy(study)
  shape(assigned, ['order','trials'])
  check(Array.isArray(assigned.order) && Array.isArray(assigned.trials) &&
    assigned.trials.length === study.rows.length && assigned.order.length === study.rows.length)
  // One judgment per vacancy, independent of which arm supplied it or where it ranked.
  return assigned.trials.map((trial,i) => {
    const pool = shuffle(validateTrial(study, trial, assigned.order[i]), draw)
    return { pool, answers: pool.map(() => null), reviewSeconds: null }
  })
}

function armMetrics(rows, key) {
  const records = rows.map(r => r[key])
  const hits = records.map(a => a.correct)
  const available = rows.filter(r => r.available === 0)
  return {
    attempts: records.length, failed: records.filter(a => a.error).length,
    inputErrors: records.filter(a => a.error === 1).length,
    retrievalErrors: records.filter(a => a.error === 2).length,
    otherErrors: records.filter(a => a.error === 3).length,
    top1: hits.filter(list => list[0]).length,
    hit5: hits.filter(list => list.some(Boolean)).length,
    relevant: hits.flat().filter(Boolean).length, slots: records.length * 5,
    shown: hits.flat().length, unsuitable: hits.flat().filter(hit => !hit).length,
    worth: records.reduce((n,a) => n + a.worthApplying, 0),
    successes: records.filter(a => a.guest && a.unassisted && !a.error &&
      a.milliseconds < 60000 && a.worthApplying >= 3).length,
    falsePositivePeople: available.filter(r => r[key].shown > 0).length,
    noSuitablePeople: available.length
  }
}
function group(rows) {
  return { count: rows.length, none: rows.filter(r => !r.available).length,
    oneToFour: rows.filter(r => r.available > 0 && r.available < 5).length,
    fiveOrMore: rows.filter(r => r.available >= 5).length,
    baseline: armMetrics(rows, 'baseline'), candidate: armMetrics(rows, 'candidate') }
}
function by(rows, key) {
  return Object.fromEntries([...new Set(rows.map(row => row[key]))].sort((a,b) => a-b)
    .map(value => [value, group(rows.filter(row => row[key] === value))]))
}

export function compare(study, assigned, responses) {
  const truths = validateStudy(study)
  const pools = ballots(study, assigned, () => 0)
  check(Array.isArray(responses) && responses.length === pools.length)
  const numeric = []
  const rows = responses.map((response,i) => {
    shape(response,['pool','answers','reviewSeconds'])
    codes(response.pool, study.size, 10)
    check(response.pool.length === pools[i].pool.length && response.pool.every(id => pools[i].pool.includes(id)))
    check(Array.isArray(response.answers) && response.answers.length === response.pool.length &&
      response.answers.every(value => typeof value === 'boolean') && integer(response.reviewSeconds,86400))
    const answers = new Map(response.pool.map((id,k) => [id,response.answers[k]]))
    const truth = truths[i], trial = assigned.trials[i], order = assigned.order[i]
    const one = a => {
      const correct = a.ranked.map(id => truth.has(id))
      const counts = { milliseconds: a.milliseconds, guest: a.guest, unassisted: a.unassisted,
        shown: correct.length, worthApplying: a.ranked.filter(id => answers.get(id)).length,
        falseMatches: correct.filter(v => !v).length }
      return { counts, detail: { ...counts, correct, error:a.error } }
    }
    const A = one(trial.A), B = one(trial.B)
    numeric.push({ available:truth.size, A:A.counts, B:B.counts })
    const { city, role, language } = study.rows[i]
    return { city, role, language, available:truth.size, reviewSeconds:response.reviewSeconds,
      deviceState:trial.deviceState, baseline:order === 'AB' ? A.detail : B.detail,
      candidate:order === 'AB' ? B.detail : A.detail }
  })
  const eligible = rows.filter(r => r.available >= 5).slice(0,30)
  return { gate: summarize(numeric, assigned.order), all: group(rows), firstEligible: group(eligible),
    reviewSecondsTotal: rows.reduce((n,r) => n + r.reviewSeconds,0),
    byCity:by(rows,'city'), byRole:by(rows,'role'), byLanguage:by(rows,'language'),
    // Overall gate evaluates the delivered experience including fallback, not model efficacy.
    byDeviceState:study.device ? by(rows,'deviceState') : null }
}
