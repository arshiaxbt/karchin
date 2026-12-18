import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import worker from '../workers/sync.js'
import { marketApproved, marketConfig, marketRead, iranTalentCards, jobinjaCards } from '../workers/markets.js'

// Demonstrate scheduled ingestion through the actual Worker and SQLite, offline.
function localDB(t, schema) {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('migrations/' + schema + '/0001_initial.sql', 'utf8'))
  t.after(() => db.close())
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

function environment(t, name, url, key = 'example') {
  const DB = localDB(t,'db')
  DB.db.prepare("INSERT INTO registry (id,name,source,url,method,status) VALUES (10,?,?,?,'market','pending')").run(name,key,url)
  return { DB, ARCHIVE:localDB(t,'archive'), KC_MARKETS:name }
}

function fakeRequests(t, callback) {
  const original = globalThis.fetch
  globalThis.fetch = callback
  t.after(() => { globalThis.fetch = original })
}

const tick = (env, when) => worker.scheduled({cron:'*/3 * * * *',scheduledTime:when},env,{})
const feed = async env => (await worker.fetch(new Request('https://private/jobs'),env)).json()
const mockCard = {
  id:123, title:'Data Analyst', slug:'data-analyst', title_farsi:'تحلیلگر داده',
  brand_data:{name_fa:'شرکت نمونه'}, location:{title_farsi:'تهران'}, work_type:'on_site',
  salary_from:300000000,salary_to:400000000,is_show_salary:false
}

test('direct publisher cards keep attribution and never reveal hidden pay or an anonymous employer', () => {
  const [a,b] = iranTalentCards({data:{data:[mockCard,{...mockCard, is_anonymous:true, is_show_salary:true}]}})
  assert.equal(a.pay,undefined)
  assert.equal(a.mode,'onsite')
  assert.equal(a.company,'شرکت نمونه')
  assert.equal(b.company,'کارفرمای محرمانه')
  assert.equal(b.pay.currency,'IRR')
  const listing = '<li class="c-jobListView__item"><a href="/companies/sample/jobs/t1T2/slug" class="c-jobListView__titleLink">تحلیلگر داده</a><div class="c-jobListView__metaItem"><i class="construction"></i>مثال</div><div class="c-jobListView__metaItem">تبریز</div></li>'
  const items = jobinjaCards(listing + listing.replace('تحلیلگر داده','منقضی شده') + listing.replace('/companies/','https://invalid.example/companies/'))
  assert.equal(items.length,1)
  assert.equal(items[0].title,'تحلیلگر داده')
  assert.equal(items[0].url,'https://jobinja.ir/companies/sample/jobs/t1T2')
})

test('verified listings flow into the normal feed once and survive a temporary outage only within their normal TTL', async t => {
  const env = environment(t,'irantalent','https://www.irantalent.com/jobs')
  const attempts = []
  let unavailable = false
  fakeRequests(t,async (url,options) => {
    if (url.endsWith('/robots.txt')) return new Response('User-agent: *\nDisallow: /admin')
    assert.equal(new URL(url).hostname,'api.irantalent.com')
    assert.equal(options.redirect,'manual')
    assert.equal(options.method,'POST')
    attempts.push(JSON.parse(options.body).page)
    if (unavailable) return new Response('',{status:503})
    return Response.json({data:{data:[mockCard,mockCard,{...mockCard,id:33,title:'+98 912 000 0000'}]}})
  })
  const now = Date.now()
  await tick(env,now-3700000)
  await tick(env,now-3699000)
  const snapshot = await feed(env)
  assert.equal(snapshot.count,1)
  assert.equal(snapshot.jobs[0].workMode,'onsite')
  assert.equal(snapshot.jobs[0].url,'https://www.irantalent.com/job/data-analyst/123')
  assert.equal(snapshot.sources[0].hostname,'www.irantalent.com')
  assert.equal(env.ARCHIVE.db.prepare('select count(*) as n from snapshots').get().n,1)
  assert.deepEqual(attempts,[1])
  unavailable = true
  await tick(env,now)
  assert.deepEqual(attempts,[1,2])
  assert.equal((await feed(env)).jobs[0].lastSeen,snapshot.jobs[0].lastSeen)
  assert.equal(env.DB.db.prepare('select reason from registry').get().reason,'http_503')
  env.KC_MARKETS = ''
  assert.equal((await feed(env)).count,0)
  env.KC_MARKETS = 'irantalent'
  env.DB.db.exec("UPDATE jobs SET lastSeen='2001-01-01T00:00:00Z'")
  assert.equal((await feed(env)).count,0)
})

test('robots disallow stops a public integration before the listing call', async t => {
  const env = environment(t,'jobinja','https://jobinja.ir/')
  const hits = []
  fakeRequests(t,async url => {
    hits.push(url)
    return new Response('User-agent: *\nDisallow: /jobs\n')
  })
  await tick(env,Date.now())
  assert.deepEqual(hits,['https://jobinja.ir/robots.txt'])
  assert.equal(env.DB.db.prepare('select status from registry').get().status,'access_blocked')
})

test('held publishers never fall back to crawling and secrets are restricted to the configured endpoint', async () => {
  for (const [name,root] of [['divar','https://divar.ir/'],['jobvision','https://jobvision.ir/'],['ponisha','https://ponisha.ir/search/projects']]) {
    const row = {url:root,source:'r7',method:'market',status:'pending'}
    const env = {KC_MARKETS:name}
    assert.equal(marketApproved(row,env),false)
    const endpoint = new URL('/partner/feed',root).href
    for (const url of [endpoint+'?key=x',endpoint.replace('https:','http:'),'https://invalid.example/feed']) {
      env.KC_PARTNER_FEEDS = JSON.stringify({[name]:{url,token:'synthetic-token'}})
      assert.equal(marketApproved(row,env),false)
    }
    env.KC_PARTNER_FEEDS = JSON.stringify({[name]:{url:endpoint,token:'synthetic-token'}})
    assert.equal(marketApproved({...row,status:'restricted'},env),false)
    assert.equal(marketApproved({...row,method:'held'},env),false)
    const config = marketConfig(row,env)
    await assert.rejects(marketRead(config,null,() => assert.fail('foreign request'),endpoint+'2'),/origin/)
    await assert.rejects(marketRead(config,null,async () => Response.redirect('https://invalid.example'),endpoint),/http_302/)
  }
})

test('only active approved partner rows with the right host, shape, date, and no contact details are public', async t => {
  const env = environment(t,'divar','https://divar.ir/','r7')
  env.KC_PARTNER_FEEDS = JSON.stringify({divar:{url:'https://api.divar.ir/partners/jobs',token:'synthetic-token'}})
  const good = {title:'حسابدار',company:'نمونه',url:'https://divar.ir/v/abcde',active:true,description:'Sensitive text',basis:'injected'}
  const attempts = []
  fakeRequests(t,async (url,options) => {
    attempts.push(url)
    assert.equal(options.headers.Authorization,'Bearer synthetic-token')
    assert.equal(options.redirect,'manual')
    return Response.json({jobs:[
      {...good,active:false},{...good,expires:'2000-01-01'},{...good,url:'https://divar.ir/contact'},
      {...good,url:'https://divar.ir/v/abcd2',title:'حسابدار ۰۹۱۲-۰۰۰-۰۰۰۰'},
      {...good,url:'https://user@divar.ir/v/abcd3'},{...good,url:'https://invalid.example/v/abcd4'},good
    ]})
  })
  await tick(env,Date.now())
  assert.deepEqual(attempts,['https://api.divar.ir/partners/jobs'])
  const result = await feed(env)
  assert.equal(result.count,1)
  assert.equal(result.jobs[0].basis,'partner-feed')
  assert.equal(result.jobs[0].sourceEvidence.match,'partner-feed')
  assert.doesNotMatch(JSON.stringify(result),/Sensitive text|synthetic-token|partners\/jobs|injected/)
})
