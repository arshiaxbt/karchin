import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'

// Use the production migrations and actual statement text. A CROSS JOIN
// keeps the small incoming batch on the outside of SQLite's nested loop.
// Each item should seek the unique URL and still check the source.
test('Feed writes seek by URL across large source histories and retain identical evidence', t => {
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  for(const name of ['0001_initial','0002_feed_indexes']){
    db.exec(readFileSync('migrations/db/'+name+'.sql','utf8'))
  }
  db.exec(`
    INSERT INTO sources(source) VALUES('one'),('other');
    WITH RECURSIVE seq(i) AS (
      SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<3001
    )
    INSERT INTO jobs(id,source,company,title,city,url,firstSeen,lastSeen)
    SELECT 'job'||i,CASE WHEN i=3001 THEN 'other' ELSE 'one' END,
      'Example','Analyst','Tehran','https://jobs.example.org/'||i,'first','last'
    FROM seq;`)
  const incoming=Array.from({length:36},(_,i)=>({
    url:'https://jobs.example.org/'+(3000-i),
    id:'ignored-'+i,posted:i%2?'2026-01-05':null,expires:null,
    skills:['SQL','تحلیل داده'],basis:'board',mode:'remote',facts:{i,skills:['SQL']}
  }))
  incoming[2].facts=null
  delete incoming[3].facts
  incoming[5].facts=['unexpected']
  const payload=JSON.stringify([...incoming,
    {...incoming[0],url:'https://jobs.example.org/3001'},
    {...incoming[0],url:'https://jobs.example.org/unknown'}
  ])
  const sql=readFileSync('workers/sync.js','utf8')
  const statements=[...sql.matchAll(/"(INSERT OR REPLACE INTO (job_facts|evidence)\([^"]+ FROM json_each\(\?\) [dx] [^"]+)"/g)]
  assert.deepEqual(statements.map(m=>m[2]).sort(),['evidence','job_facts','job_facts'])
  for(const [,query,table] of statements){
    const args=['checked',payload,'one']
    const plan=db.prepare('EXPLAIN QUERY PLAN '+query).all(...args).map(row=>row.detail)
    const outer=plan.findIndex(line=>/SCAN [dx] VIRTUAL TABLE/.test(line))
    const seek=plan.findIndex(line=>/SEARCH j USING .*INDEX .*\(url=\?\)/.test(line))
    assert.ok(outer>=0 && seek>outer,JSON.stringify(plan))
    const run=statement=>{
      db.exec('DELETE FROM '+table)
      db.prepare(statement).run(...args)
      return db.prepare('SELECT * FROM '+table+' ORDER BY id').all()
    }
    const before=run(query.replace(' CROSS JOIN jobs j',' JOIN jobs j'))
    const after=run(query)
    assert.deepEqual(after,before)
    assert.equal(after.length,table==='job_facts'?33:36)
    assert.ok(after.every(row=>/^job\d+$/.test(row.id)&&row.id!=='job3001'))
    console.log('Feed URL lookup',table,JSON.stringify({input:38,history:3001,output:after.length,plan}))
  }
})
