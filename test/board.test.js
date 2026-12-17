import test from 'node:test'
import assert from 'node:assert/strict'
import { boardMove, boardInfo, boardColumns, boardDelay } from '../web/board.js'

const today = '2028-02-29'
const now = Date.parse(today + 'T09:00:00Z')
const track = {stage: 2, dates: ['2028-01-03', '', '2028-01-09'], title: 'مهندس داده',
  company: 'نمونه', city: 'تهران', follow: '2028-02-27', nextFollow: '2028-03-05', note: 'test',
  facts: {expiresAt: '2028-02-28T15:00:00Z'} }
const row = (patch, job = {}) => boardInfo({...track, ...patch}, job, today, now)
const groups = (rows, patch) => boardColumns(rows,
  {filter: 'all', search: '', stage: '', sort: 'due', ...patch}, s => s.trim().toLowerCase())

test('board move records only the explicitly selected stage and leaves undo data intact', () => {
  const next = boardMove(track, 4, today)
  assert.equal(next.dates[4], today)
  assert.equal(next.dates[3], undefined)
  assert.equal(next.dates[2], '2028-01-09')
  assert.equal(next.follow, '')
  assert.equal(next.nextFollow, '')
  assert.equal(next.note, track.note)
  assert.deepEqual(next.facts, track.facts)
  assert.equal(track.dates.length, 3)
  assert.equal(track.follow, '2028-02-27')
  assert.equal(boardMove(next, 2, today).dates[2], '2028-01-09')
})

test('board move protects chronology, rejects invalid targets and preserves legacy date semantics', () => {
  for (const stage of [2, -1, 8, 1.5, '2', 1]) assert.equal(boardMove(track, stage, today), null)
  const legacy = {stage: 0, dates: ['2028-01-01'], note: 'local'}
  const moved = boardMove(legacy, 3, today)
  assert.equal(moved.dates[2], undefined)
  assert.equal(moved.facts, undefined)
  assert.equal(moved.note, 'local')
  assert.equal(boardMove(legacy, 2, today).dates[2], today)
  for (const stage of [3,4,5,6,7]) assert.equal(boardMove(track,stage,today).follow, '')
})

test('snooze preserves reminder spacing, handles leap year, ignores future and closed records', () => {
  const next = boardDelay(track, today)
  assert.equal(next.follow, '2028-03-01')
  assert.equal(next.nextFollow, '2028-03-08')
  assert.equal(boardDelay(next, today), null)
  assert.equal(boardDelay({...track,stage:6}, today), null)
  assert.equal(boardDelay({...track,stage:1}, today).nextFollow, '')
  assert.equal(boardDelay({...track,follow:''}, today), null)
})

test('expired, absent, closed and unverified jobs remain visible without active posting actions', () => {
  const rows = [null, {expiresAt:new Date(now).toISOString()}, {closed:true}, {validated:false}, {expired:true}].map(job=>row({},job))
  assert.equal(groups(rows, {filter:'missing'}).get(2).length, 5)
  assert.equal(rows.every(r=>r.current===null), true)
  assert.equal(rows[0].expired, true)
  assert.equal(row({facts:null},null).expired, false)
  assert.equal(row({}, {expiresAt:'2028-03-01T04:00:00Z'}).missing, false)
  assert.equal(row({}, {}).expired, false)
})

test('due, upcoming week, archived and long-standing records use distinct date boundaries', () => {
  assert.equal(row({follow:today}).due, true)
  assert.equal(row({follow:today}).week, false)
  assert.equal(row({follow:'2028-03-07'}).week, true)
  assert.equal(row({follow:'2028-03-08'}).week, false)
  assert.equal(row({stage:7}).closed, true)
  assert.equal(row({stage:5}).due, false)
  assert.equal(row({follow:''}).pending, true)
  assert.equal(row({follow:'',dates:['','','2028-02-16']}).pending, false)
  assert.equal(row({follow:'',dates:['','','2028-02-15']}).pending, true)
  assert.equal(row({follow:'2028-04-04'}).pending, false)
})

test('filters compose, sorting never drops rows or searches private notes', () => {
  const a = row({company:'Beta',follow:today})
  const b = row({company:'Alpha'})
  const c = row({company:'Gamma',stage:5})
  const rows = [c,a,b]
  assert.deepEqual(groups(rows,{}).get(2), [b,a])
  assert.deepEqual(groups(rows,{sort:'company'}).get(2), [b,a])
  assert.deepEqual(groups(rows,{filter:'due',stage:'2',search:'beta'}).get(2), [a])
  assert.equal(groups(rows,{filter:'due',stage:'5'}).size, 0)
  assert.equal(groups(rows,{search:'test'}).size, 0)
  assert.equal(groups([],{}).size, 0)
  assert.deepEqual(rows,[c,a,b])
})

test('board search matches original and accepted titles and cities, excluding unsaved details',()=>{
  const listing = row({facts:{title:'سرپرست داده',city:'شیراز'}}, {title:'پیشنهاد تازه',city:'رشت'})
  for (const search of ['تهران','شیراز','مهندس داده','سرپرست داده']) {
    assert.equal(groups([listing],{search}).get(2).length,1)
  }
  for (const search of ['رشت','پیشنهاد تازه','test']) assert.equal(groups([listing],{search}).size,0)
})
