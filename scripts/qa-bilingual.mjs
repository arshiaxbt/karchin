// Real browser and assembled Worker. The small public feed, AI and quota
// bindings are fixtures. No request in this suite leaves Playwright.
import assert from 'node:assert/strict'
import site from '../dist/worker.js'
import { mockIndex } from './fixtures-index.js'
import { sampleFeed } from './fixtures.js'

const fa = 'تحلیلگر داده\nسوابق شغلی\nتحلیلگر داده | ۱۴۰۰/۱۰ تا ۱۴۰۲/۱۰\nمهارت‌ها\nSQL، Python، Power BI\nتحصیلات\n۱۳۹۴ تا ۱۳۹۸'
const en = 'Data Analyst\nWork Experience\nData Analyst | January 2022 – January 2024\nSkills\nSQL, Python, Power BI\nEducation\n2016-01 – 2020-01'
const marker = 'KCBilingualPrivate777'
const protectedText = /KCBilingualPrivate777|example\.invalid|Education|تحصیلات|سوابق شغلی|۱۴۰۰|January|۰۹۱۲|linkedin\.com/i

function fixture() {
  const feed = sampleFeed()
  const analyst = feed.jobs.at(-1)
  // Each remote analyst starts with equal evidence. A deterministic vector
  // favours the oldest analyst (rank 10) and an excluded on-site analyst.
  feed.jobs = Array.from({length:11},(_,i)=>({
    ...analyst, company:i===10?'حضوری حذف شده':i===9?'گزینهٔ دهم':'شرکت ساختگی '+String.fromCharCode(65+i),
    workMode:i===10?'onsite':'remote', remote:i!==10,
    url:'https://jobs.example.org/analyst/'+i,
    skills:['SQL','Power BI',i>=9?'Git':'Linux'],
    lastSeen:new Date(Date.now() - (1+i)*3600000).toISOString(),
    evidenceVersion:3, requiredSkills:['SQL'], requirements:{minYears:1}
  })).concat(feed.jobs.find(j=>j.title==='DevOps Engineer'))
  return feed
}

async function scenario(browser,origin,width,cv) {
  const mobile = width < 600
  const context = await browser.newContext({
    viewport:{width,height:mobile?845:900},isMobile:mobile,hasTouch:mobile,locale:'fa-IR',
    serviceWorkers:'block',reducedMotion:'reduce'
  })
  const errors = [], sent = [], batches = []
  const feed = fixture()
  let mode = 'ok', release, allow = false, listings
  let indexing=true,discoverMode=false
  const trail=[]
  const env = {
    KC_INDEX:mockIndex(),
    FEED:{async fetch(req,options) {
      const request = new Request(req,options)
      assert.equal(request.url,'https://internal/jobs')
      assert.equal(request.method,'GET')
      assert.equal(request.body,null)
      return Response.json(feed)
    }},
    KC_AI_LIMIT:{async limit(){return {success:mode!=='quota'}}},
    KC_AI_FREE:'bge-m3-v1',
    AI:{async run(model,{text}) {
      assert.equal(model,'@cf/baai/bge-m3')
      assert.ok(Array.isArray(text) && text.length>0)
      assert.doesNotMatch(JSON.stringify(text),protectedText)
      if(!indexing && text.length>1){
        assert.equal(discoverMode,'ok')
        assert.match(text[0],/SQL/i)
        assert.ok(text.slice(1).some(t=>/^data analyst\b/i.test(t)))
        return {data:text.map((t,i)=>{
          const pick=!i||/^data analyst\b/i.test(t)?0:1
          return Array.from({length:1024},(_,n)=>+(n===pick))
        })}
      }
      if(!indexing){
        assert.equal(text.length,1)
        assert.match(text[0],/SQL/i)
        batches.push(text)
      }
      return {data:text.map(t=>{
        const pick=!indexing || /\bGit\b/i.test(t)?0:1
        return Array.from({length:1024},(_,i)=>+(i===pick))
      })}
    }}
  }
  await site.scheduled({},env)
  indexing=false
  await context.route('**/*',async route=>{
    const req = route.request(), url = new URL(req.url())
    try {
      const headers = await req.allHeaders()
      assert.doesNotMatch(req.url()+JSON.stringify(headers)+(req.postData()||''),protectedText)
      if (['fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname)) return route.abort()
      assert.equal(url.origin,origin)
      assert.equal(url.search,'')
      if (url.pathname==='/favicon.ico') return route.abort()
      if(url.pathname==='/api/discover'){
        assert.equal(req.method(),'POST')
        assert.ok(discoverMode)
        assert.equal(headers.origin,origin)
        assert.equal(headers.cookie,undefined)
        assert.ok(!headers.referer||headers.referer===origin+'/')
        const input=req.postDataJSON()
        assert.deepEqual(Object.keys(input).sort(),['consent','role','signals','skills','target'])
        assert.equal(input.consent,true)
        assert.equal(input.target,'')
        assert.equal(input.role,'')
        assert.deepEqual(input.skills.map(s=>s.toLowerCase()).sort(),['power bi','sql'])
        assert.ok(input.signals.includes('dashboard'))
        trail.push('discover')
        if(discoverMode==='offline')return route.fulfill({status:503,json:{ok:false,reason:'unavailable'}})
      } else if (url.pathname==='/api/semantic') {
        assert.equal(req.method(),'POST')
        assert.equal(allow,true,'No request permitted without the button action')
        allow=false
        assert.equal(headers.origin,origin)
        assert.equal(headers.cookie,undefined)
        assert.ok(!headers.referer||headers.referer===origin+'/')
        const payload=req.postDataJSON()
        assert.deepEqual(Object.keys(payload).sort(),['consent','role','scope','skills'])
        assert.equal(payload.consent,true)
        assert.match(payload.role,/^(?:data analyst|تحلیلگر داده)$/i)
        if(discoverMode){
          assert.equal(discoverMode,'ok')
          assert.equal(trail.at(-1),'analyzed')
          trail.push('rank')
        }
        assert.deepEqual(payload.skills.map(s=>s.toLowerCase()).sort(),discoverMode?['power bi','sql']:['power bi','python','sql'])
        assert.equal(payload.scope,'all')
        sent.push(payload)
        if(mode==='scale'){
          // One delayed embedding and one withdrawn listing in a newer snapshot.
          const scores=listings.slice(1).map(j=>({id:j.id,similarity:j.title==='Data Analyst'?1:0}))
          scores.push({id:'kc_ffffffffffffffff',similarity:1})
          return route.fulfill({json:{ok:true,total:scores.length+1,pending:1,indexed:scores.length,scores}})
        }
        if(mode==='malformed')return route.fulfill({json:{ok:true,scores:[]}})
      } else {
        assert.equal(req.method(),'GET')
        assert.ok(['/','/api/jobs'].includes(url.pathname))
      }
      const result = await site.fetch(new Request(url,{method:req.method(),headers,body:req.postData()}),env)
      const body=await result.text()
      if(url.pathname==='/api/discover') {
        const profile=JSON.parse(body)
        assert.equal(result.status,200)
        assert.equal(profile.basis,'inferred')
        assert.equal(profile.role.toLowerCase(),'data analyst')
        trail.push('analyzed')
      }
      if(url.pathname==='/api/jobs')listings=JSON.parse(body).jobs
      if(url.pathname==='/api/semantic'){
        assert.equal(result.ok,mode!=='quota')
        if(result.ok){
          const {total,indexed,pending,scores}=JSON.parse(body)
          assert.deepEqual([total,indexed,pending],[12,12,0])
          assert.deepEqual(scores.map(s=>s.id).sort(),listings.map(j=>j.id).sort())
        }
        if(mode==='slow')await new Promise(resolve=>{release=resolve})
      }
      return route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body}).catch(e=>{
        if(mode!=='slow')errors.push('Unexpected route cancellation')
      })
    } catch (e) {
      errors.push(e.stack?.split('\n').find(line=>line.includes('qa-bilingual.mjs:'))||'Unexpected route')
      return route.abort().catch(()=>{})
    }
  })
  await context.addCookies([{name:'QA_PRIVATE_SENTINEL',value:'ordinary',url:origin}])
  const page=await context.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror',()=>errors.push('Unexpected browser error'))
  const el=id=>page.locator('#kc-'+id)
  const click=async id=>mobile ? el(id).tap() : el(id).press('Enter')
  const expand=async id=>{
    if(!await el(id).evaluate(node=>node.open)) await el(id).locator('summary').first().click()
  }
  const cards=el('list').locator('article')
  const first=cards.first()
  const fits=async label=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),label+' '+width)
  const until=async (id,fragment)=>page.waitForFunction(([key,s])=>
    document.querySelector('#kc-'+key)?.textContent.includes(s),[id,fragment])
  const request = async action=>{
    await expand('semantic')
    assert.doesNotMatch(await el('semanticTerms').innerText(),protectedText)
    assert.match(await el('semanticTerms').innerText(),/SQL/i)
    mode=action
    allow=true
    const event=page.waitForRequest(r=>r.url()===origin+'/api/semantic')
    await click('semanticOpt')
    await event
  }
  try {
    await page.goto(origin)
    await page.waitForFunction(()=>document.querySelector('#kc-city')?.options.length>1)
    assert.deepEqual(errors,[])
    await click('textbtn')
    await el('text').fill(cv+'\n'+marker+'@example.invalid')
    await page.waitForFunction(()=>document.querySelector('#kc-pyears').value==='2')
    await expand('profile')
    assert.match(await el('prole').inputValue(),/^(?:تحلیلگر داده|data analyst)$/i)
    assert.match(await el('pskills').inputValue(),/SQL/i)
    assert.match(await el('extraction').textContent(),cv===fa?/فارسی/:/انگلیسی/)
    for (const id of ['prole','pskills','pyears'])assert.ok(await el(id).evaluate(e=>e.labels?.length||e.getAttribute('aria-label')))
    assert.equal(await el('prole').getAttribute('dir'),'auto')
    await expand('sections')
    const exp=el('section-experience')
    const original=await exp.inputValue()
    assert.match(original, /۱۴۰۰|2022/)
    assert.doesNotMatch(original,/۱۳۹۴|2016/)
    assert.match(await el('section-education').inputValue(),/۱۳۹۴|2016/)
    await fits('section review')
    await exp.fill(original.replace('2024','2025').replace('۱۴۰۲','۱۴۰۳'))
    await click('reparse')
    await page.waitForFunction(()=>document.querySelector('#kc-pyears').value==='3')
    await click('restore')
    await page.waitForFunction(()=>document.querySelector('#kc-pyears').value==='2')
    assert.equal(await cards.count(),0)
    await click('go')
    await first.waitFor()
    assert.equal(await cards.count(),5)
    assert.match(await first.innerText(), /Data Analyst/)
    assert.equal(await page.evaluate(()=>document.activeElement.id),'kc-heading')
    await click('openfilter')
    await el('remote').check()
    await click('apply')
    await click('more')
    assert.equal(await cards.count(),10)
    assert.match(await cards.last().innerText(),/گزینهٔ دهم/)
    assert.doesNotMatch(await el('list').innerText(),/حضوری حذف شده/)
    await fits('results')
    assert.deepEqual(errors,[])
    assert.equal(sent.length,0)
    await expand('semantic')
    assert.equal(sent.length,0)
    assert.equal(batches.length,0)
    const baseline=await first.innerText()
    const before = feed.jobs.find(job=>baseline.includes(job.company))?.company
    assert.ok(before)
    await request('ok')
    await until('semanticStatus','در ترتیب لحاظ شد')
    assert.equal(batches.length,1)
    assert.match(await first.innerText(),/گزینهٔ دهم/)
    assert.doesNotMatch(await el('list').innerText(),/حضوری حذف شده/)
    assert.ok(!(await first.innerText()).includes(before))
    await fits('semantic results')
    await click('semanticReset')
    await until('semanticStatus','ترتیب عادی نمایش داده می‌شود')
    assert.ok((await first.innerText()).includes(before))
    for(const outcome of ['quota','malformed']) {
      await request(outcome)
      await until('semanticStatus','ترتیب عادی حفظ شد')
      assert.ok((await first.innerText()).includes(before))
    }
    assert.equal(batches.length,1)
    await request('slow')
    for(let i=0;i<100&&!release;i++)await page.waitForTimeout(10)
    assert.equal(typeof release,'function')
    await click('edit')
    await expand('profile')
    await el('prole').fill('DevOps Engineer')
    await el('pskills').fill('Docker, Kubernetes')
    await el('pyears').fill('۳')
    await click('go')
    await first.waitFor()
    assert.match(await first.innerText(),/DevOps Engineer/)
    release()
    await page.waitForTimeout(200)
    assert.match(await first.innerText(),/DevOps Engineer/)
    assert.doesNotMatch(await el('semanticStatus').textContent(),/در ترتیب لحاظ شد/)
    assert.equal(sent.length,4)
    assert.equal(batches.length,2)
    await click('edit')
    await click('clear')
    assert.equal(await el('text').inputValue(),'')
    assert.doesNotMatch(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage])),protectedText)
    assert.deepEqual(errors,[])
    // A skills-only CV must leave the page only as a vocabulary request
    // and only after consent. Rank the jobs after the role has been inferred.
    mode='ok'
    const sample=cv===fa
      ? 'سوابق شغلی\nداشبورد طراحی کردم\nمهارت‌ها\nSQL، Power BI'
      : 'Work Experience\nBuilt dashboards\nSkills\nSQL, Power BI'
    async function prepareDiscovery(){
      await page.goto(origin)
      await page.waitForFunction(()=>document.querySelector('#kc-city')?.options.length>1)
      await click('textbtn')
      await el('text').fill(sample+'\n'+marker+'@example.invalid')
      await el('discover').waitFor({state:'visible'})
      if(await el('discover').evaluate(n=>n.tagName==='DETAILS'))await expand('discover')
      await el('discoverOpt').waitFor({state:'visible'})
      assert.doesNotMatch(await el('discoverTerms').innerText(),protectedText)
      assert.match(await el('discoverTerms').innerText(),/SQL/i)
      await fits('discovery consent')
    }
    await prepareDiscovery()
    assert.deepEqual(trail,[])
    assert.equal(sent.length,4)
    discoverMode='ok'
    allow=true
    await click('discoverOpt')
    await until('discoverResult','مسیر پیشنهادی هوش مصنوعی')
    await until('semanticStatus','در ترتیب لحاظ شد')
    assert.match(await el('discoverResult').textContent(),/data analyst/i)
    assert.deepEqual(trail,['discover','analyzed','rank'])
    assert.equal(sent.length,5)
    assert.match(await first.innerText(),/Data Analyst/)
    assert.equal(await el('discoverUndo').isVisible(),true)
    await fits('discovery result')
    await click('discoverUndo')
    assert.doesNotMatch(await el('semanticStatus').textContent(),/در ترتیب لحاظ شد/)
    discoverMode=false
    await prepareDiscovery()
    discoverMode='offline'
    await click('discoverOpt')
    await until('discoverResult','جست‌وجوی عادی انجام شد')
    assert.equal(sent.length,5)
    assert.deepEqual(trail,['discover','analyzed','rank','discover'])
    assert.deepEqual(errors,[])
    if(!mobile){
      page.setDefaultTimeout(30000)
      discoverMode=false
      const examples=sampleFeed().jobs
      const now=Date.now()
      const count=4001
      feed.jobs=Array.from({length:count},(_,i)=>({
        ...examples[i===count-1?4:i%4],
        company:'Example '+i,url:'https://jobs.example.org/scale/'+i,
        lastSeen:new Date(now-i*1000).toISOString()
      }))
      let start=Date.now()
      await page.goto(origin)
      await page.waitForFunction(()=>document.querySelector('#kc-city')?.options.length>1)
      const ingestMs=Date.now()-start
      assert.equal(listings.length,count)
      assert.equal(listings.at(-1).title,'Data Analyst')
      await click('textbtn')
      await el('text').fill(cv)
      await page.waitForFunction(()=>document.querySelector('#kc-pyears').value==='2')
      start=Date.now()
      await click('go')
      await first.waitFor()
      assert.match(await first.innerText(),/Data Analyst/)
      const searchMs=Date.now()-start
      start=Date.now()
      await request('scale')
      await until('semanticStatus','در ترتیب لحاظ شد')
      const status=await el('semanticStatus').textContent()
      assert.match(status,/فهرست تغییر کرده است/)
      assert.match(status,/هنوز در حال آماده‌سازی/)
      assert.match(status,/برای بقیه تطبیق عادی انجام شد/)
      assert.match(await first.innerText(),/Data Analyst/)
      assert.deepEqual(errors,[])
      console.log('Chromium partial index, stale ID and tail match',JSON.stringify({count,ingestMs,searchMs,rerankMs:Date.now()-start}))
    }
    console.log('Resume AI before search, consent, inferred role, undo and fallback passed',cv===fa?'fa':'en',width)
    console.log('Full corpus rank 10 to first, remote guard, bilingual profile, date edit, consent, quota, malformed response and stale response checks passed',cv===fa?'fa':'en',width)
  } finally {
    release?.()
    if(errors.length)console.error(errors)
    env.KC_INDEX.close()
    await context.close()
  }
}

export async function checkBilingual(browser,origin) {
  assert.equal(origin,'http://127.0.0.1:8787')
  for(const [width,cv] of [[360,fa],[1280,en]])await scenario(browser,origin,width,cv)
}
