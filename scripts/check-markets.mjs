// One-shot free publisher reachability check. Never print or retain a listing.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import worker from '../workers/sync.js'
if (process.argv[2] !== '--public-metadata') throw Error('explicit public metadata check required')

function localDB(schema) {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('migrations/' + schema + '/0001_initial.sql', 'utf8'))
  return {
    db,
    prepare(sql) {
      const stmt = db.prepare(sql)
      let args = []
      return {
        bind(...values) { args = values; return this },
        first() { return stmt.get(...args) },
        all() { return {results: stmt.all(...args)} },
        run() { return {meta:stmt.run(...args)} },
        execute() { return /^\s*(WITH|SELECT)\b/i.test(sql) ? this.all() : this.run() }
      }
    },
    batch(statements) {
      db.exec('BEGIN')
      try {
        const out = statements.map(s => s.execute())
        db.exec('COMMIT')
        return out
      } catch (e) { db.exec('ROLLBACK'); throw e }
    }
  }
}

function environment(name, url, key = 'probe') {
  const DB = localDB('db')
  DB.db.prepare("INSERT INTO registry (id,name,source,url,method,status) VALUES (10,?,?,?,'market','pending')").run(name,key,url)
  return { DB, ARCHIVE:localDB('archive'), KC_MARKETS:name }
}


const direct = globalThis.fetch
for (const [name, root] of [
  ['irantalent','https://www.irantalent.com/jobs'],
  ['jobinja','https://jobinja.ir/'],
  ['karlancer','https://www.karlancer.com/']
]) {
  const events = []
  globalThis.fetch = async (url, init) => {
    const event = { type: url.endsWith('/robots.txt') ? 'policy' : 'list' }
    events.push(event)
    try {
      const response = await direct(url,init)
      event.status = response.status
      return response
    } catch (e) {
      event.network = /^(?:ENOTFOUND|ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|UND_ERR_CONNECT_TIMEOUT)$/.test(e?.cause?.code) ? e.cause.code : 'unavailable'
      throw e
    }
  }
  const env = environment(name,root)
  try {
    await worker.scheduled({cron:'*/3 * * * *',scheduledTime:Date.now()},env,{})
    const response = await worker.fetch(new Request('https://internal/jobs'),env)
    const result = await response.json()
    const {status,reason} = env.DB.db.prepare('select status,reason from registry').get()
    console.log('market-probe', name, JSON.stringify({events,status,reason,count:result.count || 0}))
  } finally {
    globalThis.fetch = direct
    env.DB.db.close()
    env.ARCHIVE.db.close()
  }
}
