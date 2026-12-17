// Local study only. The analyzer accepts fixed fields, no free text or job data.
const sampleSize = 30
const minimumSuccesses = 24

function exactly(value, fields) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key))
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function validateAttempt(a) {
  return exactly(a, ['milliseconds', 'guest', 'unassisted', 'shown', 'worthApplying', 'falseMatches']) &&
    (a.milliseconds === null || count(a.milliseconds)) &&
    typeof a.guest === 'boolean' && typeof a.unassisted === 'boolean' &&
    count(a.shown) && a.shown <= 5 && count(a.worthApplying) && count(a.falseMatches) &&
    a.worthApplying <= a.shown && a.falseMatches <= a.shown &&
    (a.milliseconds !== null || a.shown === 0)
}

function success(a) {
  return a.guest && a.unassisted && a.milliseconds !== null &&
    a.milliseconds < 60000 && a.worthApplying >= 3
}

function metrics() {
  return { successes: 0, failedAttempts: 0, firstFiveWorthApplying: 0,
    firstFiveShown: 0, falsePositivePeople: 0, falsePositiveRate: null, targetReached: null }
}

export function summarize(rows, order) {
  if (!Array.isArray(rows) || !Array.isArray(order) || rows.length !== order.length ||
      !order.every(x => x === 'AB' || x === 'BA')) throw Error('Invalid paired study assignment')
  const coverage = { none: 0, oneToFour: 0, fiveOrMore: 0 }
  const baseline = metrics()
  const candidate = metrics()
  const paired = { both: 0, baselineOnly: 0, candidateOnly: 0, neither: 0 }
  for (const [i, row] of rows.entries()) {
    if (!exactly(row, ['available', 'A', 'B']) || !count(row.available) ||
        !validateAttempt(row.A) || !validateAttempt(row.B)) {
      throw Error('Invalid or incomplete numeric response in row ' + (i + 1))
    }
    const [prior, next] = order[i] === 'AB' ? [row.A, row.B] : [row.B, row.A]
    if (row.available === 0) coverage.none++
    else if (row.available < 5) coverage.oneToFour++
    else coverage.fiveOrMore++
    const eligible = row.available >= 5 && coverage.fiveOrMore <= sampleSize
    for (const [attempt, total] of [[prior, baseline], [next, candidate]]) {
      if (attempt.milliseconds === null) total.failedAttempts++
      if (row.available === 0 && attempt.falseMatches > 0) total.falsePositivePeople++
      if (eligible) {
        total.firstFiveShown += attempt.shown
        total.firstFiveWorthApplying += attempt.worthApplying
        if (success(attempt)) total.successes++
      }
    }
    if (eligible) {
      const key = success(prior) ? (success(next) ? 'both' : 'baselineOnly')
        : (success(next) ? 'candidateOnly' : 'neither')
      paired[key]++
    }
  }
  const evaluated = Math.min(sampleSize, coverage.fiveOrMore)
  for (const arm of [baseline, candidate]) {
    if (coverage.none) arm.falsePositiveRate = arm.falsePositivePeople / coverage.none
    if (evaluated === sampleSize) arm.targetReached = arm.successes >= minimumSuccesses
  }
  return { volunteers: rows.length, coverage, evaluated, paired, baseline, candidate }
}
