import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import worker from '../workers/sync.js'
import { factual } from '../workers/facts.js'
import { marketAdvance, marketPage, marketApproved, marketConfig, marketRead, iranTalentCards } from '../workers/markets.js'

// Demonstrate scheduled ingestion through the actual Worker and SQLite, offline.
function localDB(t, schema) {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('migrations/' + schema + '/0001_initial.sql', 'utf8'))
  t.after(() => db.close())
  if (schema==='db') db.exec(readFileSync('migrations/db/0002_feed_indexes.sql', 'utf8'))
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

async function tick(env, when) {
  const calls = []
  const minute = Math.floor(when/60000)
  const scheduledTime = (minute - (minute+4)%5)*60000
  await worker.scheduled({cron:'* * * * *',scheduledTime},env,{waitUntil:p=>calls.push(p)})
  await Promise.all(calls)
}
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
  const env = environment(t,'irantalent','https://www.irantalent.com/jobs')
  const hits = []
  fakeRequests(t,async url => {
    hits.push(url)
    return new Response('User-agent: *\nDisallow: /api/\n')
  })
  await tick(env,Date.now())
  assert.deepEqual(hits,['https://api.irantalent.com/robots.txt'])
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

test('guest routing is off by default, bounded across scheduler ticks, and never follows a refusal', async t => {
  const env = environment(t,'jobinja','https://jobinja.ir/')
  const requests = []
  let status = 200
  fakeRequests(t,async (url,options) => {
    if (status===403) return new Response('',{status})
    assert.equal(url,'https://mcp.mcpfarsi.ir/mcp/free')
    assert.equal(options.headers.Authorization,undefined)
    assert.equal(options.redirect,'manual')
    requests.push(JSON.parse(options.body).params.arguments.tool)
    return Response.json({jsonrpc:'2.0',id:1,result:{jobs:[
      {title:'تحلیلگر',company:'نمونه',city:'تهران',url:'https://jobinja.ir/companies/example/jobs/abcd'}
    ]}})
  })
  // Keep the synthetic schedule within one UTC half-day.
  const day = Math.floor(Date.now()/86400000)*86400000 - 86400000
  await tick(env,day+3600000)
  assert.deepEqual(requests,[])
  env.KC_MARKET_GUEST='jobinja'
  await tick(env,day+2*3600000)
  await tick(env,day+2.5*3600000)
  assert.deepEqual(requests,['job_jobinja_search_jobs'])
  assert.equal(env.DB.db.prepare('select basis from evidence').get().basis,'public-router')
  status = 403
  await tick(env,day+15*3600000)
  assert.equal(requests.length,1)
  assert.equal(env.DB.db.prepare('select status from registry').get().status,'access_blocked')
})

test('cron keeps the heartbeat, exact archival minute and bounded off-cycle work', async t => {
  const env = environment(t,'example','https://example.test/')
  const calls = []
  fakeRequests(t,async () => assert.fail('no publisher enabled'))
  const invoke = async stamp => {
    await worker.scheduled({cron:'* * * * *',scheduledTime:Date.parse(stamp)},env,{waitUntil:p=>calls.push(p)})
    await Promise.all(calls)
  }
  await invoke('2025-01-02T02:40:00Z')
  assert.equal(env.ARCHIVE.db.prepare('select count(*) n from metadata').get().n,0)
  await invoke('2025-01-02T02:41:00Z')
  assert.equal(env.ARCHIVE.db.prepare('select day from metadata').get().day,'2025-01-02')
  await invoke('2025-01-02T02:42:00Z')
  assert.equal(env.DB.db.prepare("select ts from monitor where id='heartbeat'").get().ts,'2025-01-02T02:42:00.000Z')
})

test('direct API warm-up walks three different deep pages, preserves overlapping cards and honors moderation',async t=>{
  const env = environment(t,'irantalent','https://www.irantalent.com/jobs')
  const pages = []
  const now = Date.now()
  fakeRequests(t,async (url,options)=>{
    if (url.endsWith('robots.txt')) return new Response('User-agent: *\nAllow: /')
    const page=JSON.parse(options.body).page
    pages.push(page)
    const data=Array.from({length:30},(_,i)=>{
      const id=(page-1)*29+i+1
      return {...mockCard,id,slug:'analyst-'+id,title:'Data Analyst '+id}
    })
    return Response.json({data:{current_page:page,total:117,last_page:4,data}})
  })
  await tick(env,now-30*60000)
  env.KC_MARKET_START=new Date(now-10*60000).toISOString()
  await tick(env,now-3*60000)
  assert.deepEqual(pages,[1,2,3,4])
  const result=await feed(env)
  assert.equal(result.count,117)
  assert.equal(result.sources[0].count,117)
  assert.equal(new Set(result.jobs.map(x=>x.url)).size,117)
  assert.equal(env.DB.db.prepare('select cursor from registry').get().cursor,1)
  assert.equal(env.ARCHIVE.db.prepare("select count(*) n from snapshots where day like 'market:%'").get().n,3)
  assert.equal(env.DB.db.prepare('select count(*) n from jobs').get().n,30)
  env.DB.db.exec("UPDATE registry SET status='restricted'")
  assert.equal((await feed(env)).count,0)
  env.DB.db.exec("UPDATE registry SET status='validated';UPDATE monitor SET ts='2020-01-01' WHERE id LIKE 'marketRows:%'")
  assert.equal((await feed(env)).count,30)
})

test('warm-up stops on HTTP 429 and respects the longer publisher Retry-After',async t=>{
  const env = environment(t,'irantalent','https://www.irantalent.com/jobs')
  const pages = []
  const now = Date.now()
  env.KC_MARKET_START=new Date(now-10*60000).toISOString()
  env.DB.db.prepare("UPDATE registry SET lastSuccess=?").run(env.KC_MARKET_START)
  fakeRequests(t,async (url,options)=>{
    if (url.endsWith('robots.txt')) return new Response('User-agent: *\nAllow: /')
    pages.push(JSON.parse(options.body).page)
    return new Response('',{status:429,headers:{'Retry-After':'43200'}})
  })
  await tick(env,now)
  await tick(env,now+7*3600000)
  assert.deepEqual(pages,[2])
  assert.equal(env.DB.db.prepare('select reason from registry').get().reason,'http_429')
})

test('continuous deep sweep does not get stuck on the first few pages and resets on an actual repeat',()=>{
  let state = null
  const cfg={guest:true}, pages=[]
  for(let i=0;i<24;i++){
    const page=marketPage(state,cfg,false)
    pages.push(page)
    state=marketAdvance(state,page,{last:782,total:15628},'page'+page,20)
  }
  assert.equal(pages.filter(p=>p===1).length,4)
  assert.equal(state.next,22)
  const boundary=marketAdvance(state,500,{total:15628,last:782,ceiling:500},'page500',20)
  assert.equal(boundary.last,500)
  assert.equal(boundary.reportedLast,782)
  assert.equal(boundary.total,15628)
  assert.equal(boundary.next,1)
  assert.equal(marketPage({next:501},cfg,true),1)
  assert.equal(marketAdvance(state,22,{},'page21',20).next,1)
  assert.equal(marketAdvance(state,22,{},null,0).next,1)
  assert.equal(marketAdvance(state,22,{last:22},'page22',20).next,1)
})

test('six thousand eligible vacancies survive two overlapping deep sweeps through the private jobs endpoint', async t=>{
  const env = environment(t,'irantalent','https://www.irantalent.com/jobs','it')
  env.KC_MARKETS='irantalent,jobinja,karlancer'
  env.KC_MARKET_GUEST='jobinja'
  const db = env.DB.db
  db.exec(`
    INSERT INTO registry(id,name,url,source,method,status) VALUES
      (11,'Jobinja','https://jobinja.ir/','jj','market','validated'),
      (12,'Karlancer','https://www.karlancer.com/','kl','market','validated');
    INSERT INTO sources(source) VALUES('it'),('jj'),('kl');
    UPDATE registry SET status='validated';`)
  const insert=db.prepare('INSERT INTO monitor(id,data,ts) VALUES(?,?,?)')
  const now=Date.now()
  let packets=0,bytes=0
  for (const [source,count,size] of [['it',2400,30],['jj',400,20],['kl',3200,20]]) {
    for(let i=0;i<count;i+=size) {
      const rows=Array.from({length:size},(_,j)=>{
        const id=i+j+1, token='ex'+id.toString(36).padStart(5,'0')
        const title='طراحی و توسعه نرم افزار '+source+' '+id.toString(26).replaceAll('4','ز')
        const url=source==='it'?'https://www.irantalent.com/job/software-development/'+id:
          source==='jj'?'https://jobinja.ir/companies/example/jobs/'+token:
          'https://www.karlancer.com/projects/'+encodeURIComponent('طراحی-و-توسعه-نرم-افزار-نمونه')+'-'+token
        const basis=source==='jj'?'public-router':'publisher-card'
        const facts=factual({title,url},'',{title,url,skills:['Python','SQL']},basis,true)
        if(source==='kl')facts.employerDisclosed=false
        return {id:source+':market:'+token,source,title,company:'شرکت نمونه',city:'تهران',
          url,posted:null,expires:null,skills:facts.skills,mode:null,basis,facts}
      })
      const body=JSON.stringify({source,rows,page:i/size+2})
      for(let scan=0;scan<2;scan++){
        const ts=new Date(now-60000*(1+packets)).toISOString()
        insert.run('marketRows:'+ts+':'+source,body,ts)
        bytes+=Buffer.byteLength(body)
        packets++
      }
    }
  }
  let reads=0,queries=0
  const prepare=env.DB.prepare
  env.DB.prepare=sql=>{
    const statement=prepare(sql)
    if(sql.startsWith('SELECT id,data,ts FROM monitor WHERE id>=')){
      const all=statement.all
      statement.all=()=>{const result=all();queries++;reads+=result.results.length;return result}
    }
    return statement
  }
  const start=performance.now()
  const response=await worker.fetch(new Request('https://private/jobs'),env)
  const data=await response.text()
  const ms=Math.round(performance.now()-start)
  assert.equal(response.status,200)
  const result=JSON.parse(data)
  assert.equal(result.count,6000)
  assert.equal(new Set(result.jobs.map(x=>x.url)).size,6000)
  assert.equal(reads,packets)
  assert.ok(queries<15)
  console.log('market-capacity',JSON.stringify({jobs:result.count,payloadBytes:Buffer.byteLength(data),packetBytes:bytes,rowsReturned:reads,packetQueries:queries,ms}))
})

test('JSON-RPC throttle consumes a global reservation, carries over prior budget and defers the next call',async t=>{
  const env = environment(t,'jobinja','https://jobinja.ir/')
  env.KC_MARKET_GUEST='jobinja'
  const now=Math.floor(Date.now()/86400000)*86400000
  env.DB.db.prepare("INSERT INTO monitor(id,data,ts) VALUES('market-guest-budget',?,?)")
    .run(JSON.stringify({count:2}),new Date(now-7200000).toISOString())
  let hits=0
  fakeRequests(t,async()=>{
    hits++
    return Response.json({jsonrpc:'2.0',id:1,error:{message:'quota exceeded for sensitive@example.com'}})
  })
  await tick(env,now)
  await tick(env,now+3*3600000)
  assert.equal(hits,1)
  const budget=env.DB.db.prepare("SELECT data FROM monitor WHERE id='market-guest-budget'").get()
  assert.equal(JSON.parse(budget.data).calls.length,3)
  assert.equal(env.DB.db.prepare('select reason from registry').get().reason,'guest_throttled')
  assert.doesNotMatch(JSON.stringify(env.DB.db.prepare('SELECT * FROM monitor').all()),/example.com/)
})
