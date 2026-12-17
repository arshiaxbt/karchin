import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { sampleFeed } from '../scripts/fixtures.js'

// Destructive operations are deliberately absent. Both databases live only for this test.
function open(t, schema) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(readFileSync('migrations/' + schema + '/0001_initial.sql', 'utf8'))
  return db
}

function digest(rows) {
  const keys = rows.map(({ id, url }) => [id, url]).sort(([a], [b]) => a.localeCompare(b))
  return createHash('sha256').update(JSON.stringify(keys)).digest('hex')
}

test('rehearse archive recovery into fresh SQLite with synthetic records', t => {
  const archive = open(t, 'archive')
  const fresh = open(t, 'db')
  const ts = '2026-01-01T00:00:00Z'
  const day = ts.slice(0, 10)
  const source = 'demo'
  const jobs = sampleFeed().jobs.map(({ title, city, url, company }, index) => ({
    id: 'fixture-' + index, source, title, city, url, company, firstSeen: ts, lastSeen: ts, misses: 0
  }))
  const payload = JSON.stringify({ source: { source }, jobs })
  const registry = [{ id: 1, name: 'Example', url: 'https://jobs.example.org/', source, method: 'structured', status: 'validated' }]
  const evidence = jobs.map(({ id }) => ({ id, verifiedAt: ts, basis: 'JobPosting', skills: '[]' }))
  const facts = jobs.map(({ id }) => ({ id, capturedAt: ts, facts: '{"evidenceVersion":3}' }))
  archive.prepare('INSERT INTO snapshots(day,source,ts,payload) VALUES (?,?,?,?)').run(day, source, ts, payload)
  archive.prepare('INSERT INTO metadata(day,ts,registry,evidence,ddl) VALUES (?,?,?,?,?)')
    .run(day, ts, JSON.stringify(registry), JSON.stringify(evidence), '')
  archive.prepare('INSERT INTO facts_archive(day,ts,payload) VALUES (?,?,?)').run(day, ts, JSON.stringify(facts))

  // Restore against checked-in migrations. Never execute DDL from an archive.
  const meta = archive.prepare('SELECT registry,evidence FROM metadata WHERE day=?').get(day)
  const found = archive.prepare('SELECT payload FROM facts_archive WHERE day=?').get(day)
  for (const row of JSON.parse(meta.registry)) {
    fresh.prepare('INSERT INTO registry(id,name,url,source,method,status) VALUES(?,?,?,?,?,?)')
      .run(row.id, row.name, row.url, row.source, row.method, row.status)
  }
  for (const row of archive.prepare('SELECT source,payload FROM snapshots WHERE day=?').all(day)) {
    const item = JSON.parse(row.payload)
    assert.equal(item.source.source, row.source)
    fresh.prepare('INSERT INTO sources(source) VALUES (?)').run(row.source)
    for (const j of item.jobs) {
      assert.equal(j.source, row.source)
      fresh.prepare('INSERT INTO jobs(id,source,company,title,city,url,firstSeen,lastSeen,misses) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(j.id, j.source, j.company, j.title, j.city, j.url, j.firstSeen, j.lastSeen, j.misses)
    }
  }
  for (const row of JSON.parse(meta.evidence)) {
    fresh.prepare('INSERT INTO evidence(id,verifiedAt,basis,skills) VALUES (?,?,?,?)')
      .run(row.id, row.verifiedAt, row.basis, row.skills)
  }
  for (const row of JSON.parse(found.payload)) {
    fresh.prepare('INSERT INTO job_facts(id,capturedAt,facts) VALUES (?,?,?)')
      .run(row.id, row.capturedAt, row.facts)
  }
  const recovered = fresh.prepare('SELECT j.id,j.url FROM jobs j JOIN registry r USING(source) JOIN evidence e ON e.id=j.id JOIN job_facts f ON f.id=j.id').all()
  assert.equal(recovered.length, jobs.length)
  assert.equal(digest(recovered), digest(jobs))
  assert.notEqual(digest(recovered.slice(1)), digest(jobs))
  assert.deepEqual(fresh.prepare('PRAGMA foreign_key_check').all(), [])
})
