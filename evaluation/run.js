import { assign, ballots, compare, enrollment } from './blind.js'
import { createHash, randomInt } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { summarize } from './measure.js'

const [, , command, size] = process.argv
const folder = 'study.local/'
const write = (name, value) => writeFileSync(folder + name, JSON.stringify(value, null, 2) + '\n',
  { flag: 'wx', mode: 0o600 })
const read = name => JSON.parse(readFileSync(folder + name, 'utf8'))

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}
function sealed() {
  const study = read('labels.json')
  const manifest = read('seal.json')
  if (digest(study) !== manifest.digest) throw Error('Labels changed')
  return { study, order:manifest.order }
}

function paired() {
  if (command === 'prepare') {
    const mode = process.argv[5]
    if (mode && mode !== 'device') throw Error('Unknown study mode')
    const study = enrollment(Number(size), Number(process.argv[4]), mode === 'device')
    mkdirSync(folder, { mode:0o700 })
    write('labels.json', study)
    return 'Complete labels.json privately, then run seal.'
  }
  if (command === 'seal') {
    const study = read('labels.json')
    const { order, trials } = assign(study, randomInt)
    write('seal.json', { digest:digest(study), order })
    write('trials.json', trials)
    return 'Coordinator only: run both builds per seal.json. Fill trials.json, then run blind.'
  }
  const { study, order } = sealed()
  const assigned = { order, trials:read('trials.json') }
  if (command === 'blind') {
    const answers = ballots(study, assigned, randomInt)
    write('key.json', digest([study,assigned,answers.map(response => response.pool)]))
    write('ballots.json', answers)
    return 'Record judgments in ballots.json, then run report.'
  }
  const answers = read('ballots.json')
  if (digest([study,assigned,answers.map(response => response.pool)]) !== read('key.json')) {
    throw Error('Study changed')
  }
  return JSON.stringify(compare(study,assigned,answers),null,2)
}

if (['prepare','seal','blind','report'].includes(command)) {
  try { console.log(paired()) }
  catch {
    console.error('Check consent, fixed fields, digests, assignment and file order. Existing studies cannot be overwritten.')
    process.exitCode = 1
  }
} else if (command === 'init' && /^([1-9][0-9]{0,3})$/.test(size)) {
  const n = Number(size)
  mkdirSync(folder, { mode: 0o700 })
  const attempt = { milliseconds: null, guest: null, unassisted: null, shown: null,
    worthApplying: null, falseMatches: null }
  write('assignment.json', Array.from({ length: n }, () => randomInt(2) ? 'AB' : 'BA'))
  write('responses.json', Array.from({ length: n }, () => ({ available: null, A: attempt, B: attempt })))
  console.log('Local templates created. Read evaluation/README.md before scoring.')
} else if (command === 'score') {
  try {
    console.log(JSON.stringify(summarize(read('responses.json'), read('assignment.json')), null, 2))
  } catch {
    console.error('Check the local study files, assignment lengths and mandatory fields.')
    process.exitCode = 1
  }
} else {
  console.error('Read evaluation/README.md for prepare, seal, blind, report and legacy init/score')
  process.exitCode = 1
}
