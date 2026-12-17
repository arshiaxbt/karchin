import { randomInt } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { summarize } from './measure.js'

const [, , command, size] = process.argv
const folder = 'study.local/'
const write = (name, value) => writeFileSync(folder + name, JSON.stringify(value, null, 2) + '\n',
  { flag: 'wx', mode: 0o600 })
const read = name => JSON.parse(readFileSync(folder + name, 'utf8'))

if (command === 'init' && /^([1-9][0-9]{0,3})$/.test(size)) {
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
  console.error('Use npm run study -- init <volunteer-count> or npm run study -- score')
  process.exitCode = 1
}
