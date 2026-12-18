import test from 'node:test'
import assert from 'node:assert/strict'
import { publisherMore, publisherLinks, publisherCards, publisherDetail, publisherRenderedCards, publisherRenderCycle } from '../workers/extra-publishers.js'

const dep = {
  freshText:text=>/امروز|دیروز|۲ روز پیش/.test(text),
  directCard:(row,title,company,city,url)=> title && company && city && url ?
    {source:row.source,title,company,city,url} : null
}
const stamp = '2026-12-18T00:00:00Z'
const registry = id=>({id,source:'r'+id,url:'https://example.test/',method:'structured'})
const read = (id,html,permit=()=>true)=>publisherCards(registry(id),html,stamp,permit,dep)
const first = '<div class="job-position-card main" data-href="/jobs/abcde/example"><h3><a title="مهندس نرم‌افزار">details</a></h3><span class="company-name">نمونه</span><span class="pull-right">شیراز</span><p class="date small">۲ روز پیش</p></div>'
const second = '<li class="search-post-item" data-id="12345"><a href="/استخدام-توسعه‌دهنده"><strong class="detail title">توسعه‌دهنده</strong></a><span class="detail">شرکت نمونه</span><span class="detail">تهران</span><span class="detail">تمام وقت</span><span class="date">امروز</span></li>'

test('Structured indexes use dated cards with same-origin active links',()=>{
  assert.deepEqual(read(3,first+first),[{source:'r3',title:'مهندس نرم‌افزار',company:'نمونه',city:'شیراز',url:'https://example.test/jobs/abcde/example'}])
  assert.deepEqual(publisherLinks(registry(3),first),['https://example.test/jobs/abcde/example'])
  assert.deepEqual(read(5,second),[{source:'r5',title:'توسعه‌دهنده',company:'شرکت نمونه',city:'تهران',url:new URL('/استخدام-توسعه‌دهنده','https://example.test').href}])
  assert.deepEqual(read(5,second.replace('<span class="detail">تهران</span>','')),[])
})

test('Unapproved, stale, blocked and sensitive cards never become records',()=>{
  for (const [id,html] of [[3,first],[5,second]]) {
    assert.deepEqual(read(id,html,()=>false),[])
    assert.deepEqual(read(id,html.replace('نمونه','۰۹۱۲۱۲۳۴۵۶۷')),[])
    assert.deepEqual(read(id,html.replace('نمونه','example@example.test')),[])
    assert.deepEqual(read(id,html.replace(/امروز|۲ روز پیش/,'دو سال پیش')),[])
    assert.deepEqual(read(id,html.replace('نمونه','آگهی منقضی')),[])
    assert.deepEqual(read(id,html.replace('href="/','href="https://invalid.example/')),[])
    assert.deepEqual(read(1,html),[])
    assert.deepEqual(publisherCards({...registry(id),method:'held'},html,stamp,()=>true,dep),[])
  }
})

test('A dated notice detail needs distinct heading, employer, city and application evidence',()=>{
  const html='<div class="single-contacts-box"><h1>برنامه نویس</h1><div class="company-title">نمونه</div><div class="state">یزد</div><span class="date">امروز</span><button>ارسال رزومه</button></div></section>'
  const parse = doc=>publisherDetail(registry(5),doc,'https://example.test/استخدام-برنامه-نویس',stamp,dep)
  assert.equal(parse(html).city,'یزد')
  assert.equal(parse(html.replace('ارسال رزومه','')),null)
  assert.equal(parse(html.replace('برنامه نویس','نتایج آزمون')),null)
})

const board = {id:73,name:'نمونه',source:'careers',url:'https://example.test/',method:'cando'}
const ticket = '<p class="text-info">تحلیلگر داده</p><img src="location.svg"><span>شیراز</span><button>ارسال رزومه</button>'
const rendered = (...blocks)=>[{selector:'.border-bottom',results:blocks.map(html=>({height:40,width:200,html}))}]
const tools = {roleText:s=>s,hash:s=>s.length,validTitle:s=>s.length>=3,approved:new Map([[board.id,board.url]])}

test('Rendered cards require title, location, a visible result and an enabled apply action',()=>{
  const results=rendered(ticket,ticket,ticket.replace('button','button disabled'),ticket.replace('شیراز',''),ticket.replace('ارسال رزومه','درباره ما'), ticket.replace('تحلیلگر داده','a@example.test'))
  results[0].results.push({height:0,width:0,html:ticket.replace('داده','سیستم')})
  const cards=publisherRenderedCards(board,results,tools)
  assert.equal(cards.length,1)
  assert.equal(cards[0].basis,'board')
  assert.equal(cards[0].city,'شیراز')
  assert.equal(cards[0].url.startsWith(board.url+'#:~:text='),true)
  assert.equal(publisherRenderedCards(board,{result:results},tools).length,1)
})

test('Employer rendering is off without free tier, denied by robots and suppressed on quota exhaustion',async()=>{
  let renders=0,accepted=0,quota=false,allowed=false
  const env={KC_BROWSER:{async quickAction(action,opts){renders++;assert.equal(action,'scrape');assert.equal(opts.url,board.url);return rendered(ticket)}},
    DB:{prepare(){return {bind(){return this},all(){return {results:[board]}},run(){return {meta:{changes:quota?1:0}}},first(){return {ok:true}}}}}}
  const api={...tools,permitted:async()=>{if (!allowed) throw Error('robots_denied')},monitor:async()=>{},backup:async()=>{},accept:async()=>{accepted++}}
  await publisherRenderCycle(env,stamp,api)
  env.KC_RENDER_FREE='free-v1'
  await publisherRenderCycle(env,stamp,api)
  allowed=true
  await publisherRenderCycle(env,stamp,api)
  assert.equal(renders,0)
  quota=true
  await publisherRenderCycle(env,stamp,api)
  assert.equal(renders,1)
  assert.equal(accepted,1)
})


test('Only same-publisher numbered jobs may continue to the strict metadata parser',()=>{
  const readDetail = href=>publisherDetail(registry(9),'',href,stamp,dep)
  assert.equal(readDetail('https://example.test/jobs/6222222'),null)
  for (const href of ['/jobs/search','/jobs/1/apply','/jobs/1?tracking=foo','https://invalid.test/jobs/1']) {
    assert.throws(()=>readDetail(href),/no_job_schema/)
  }
})

test('Numbered listings match an actual hyperlink and discard all extraneous metadata',()=>{
  const listing={id:123,title:'مدیر فروش',company:{name:'شرکت نمونه'},city:{name:'شیراز'},
    published_at:'2026-12-17T00:00:00Z',description:'private@example.test'}
  const read=(data,allow=()=>true)=>{
    const state={data:{data,headers:{ignored:true}}}
    const props={pageProps:{dehydratedState:{queries:[{state}]}}}
    const doc='<a href="/jobs/123"></a><script id="__NEXT_DATA__">'+JSON.stringify({props})+'</script>'
    return publisherCards(registry(9),doc,stamp,allow,{...dep,asDate:v=>v})
  }
  assert.deepEqual(read([listing,listing]),[{source:'r9',title:'مدیر فروش',company:'شرکت نمونه',city:'شیراز',url:'https://example.test/jobs/123'}])
  assert.deepEqual(read([listing],()=>false),[])
  for (const change of [{id:124},{published_at:'2026-09-10'},{published_at:null},{is_active:false},{company:'example@example.test'}]) {
    assert.deepEqual(read([{...listing,...change}]),[])
  }
})

test('Project RSS omits descriptions, stale posts, contacts and non-canonical URLs',()=>{
  const item='<item><title><![CDATA[طراحی پوستر]]></title><link>https://example.test/project/345678/design</link><pubDate>Thu, 17 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[private@example.test]]></description></item>'
  const parse=(str,allow=()=>true)=>publisherCards({...registry(45),name:'نمونه'},'<rss><channel>'+str+'</channel></rss>',stamp,allow,{
    ...tools,asDate:v=>Number.isFinite(Date.parse(v))?new Date(v).toISOString():null,
    factual:()=>({skills:[]})})
  const [record,...extra]=parse(item+item)
  assert.equal(extra.length,0)
  assert.equal(record.title,'طراحی پوستر')
  assert.equal(record.city,'')
  assert.equal(record.facts.employerDisclosed,false)
  assert.equal(JSON.stringify(record).includes('private@example.test'),false)
  assert.equal(parse(item,()=>false).length,0)
  for(const [find,replace] of [['/project/345678','/project/xyz'],['example.test/project','other.test/project'],
    ['طراحی پوستر','طراحی ۰۹۱۲۱۲۳۴۵۶۷'],['17 Dec','12 Dec'],['17 Dec','22 Dec'],['17 Dec','invalid']]) {
    assert.equal(parse(item.replace(find,replace)).length,0)
  }
})

test('Open freelance cards use Iranian local dates with explicit actions and project links',()=>{
  const html='<article class="pl-card pl-card--regular"><h3 class="pl-project-title"><a href="/projects/ABC1234/poster">طراحی پوستر</a></h3><span class="pl-date">۱۴۰۵/۰۹/۲۴، ۱۳:۳۵</span><a class="pl-action-primary"></a></article>'
  const parse=doc=>publisherCards({...registry(52),name:'نمونه'},doc,stamp,()=>true,{...tools,factual:()=>({skills:[]})})
  assert.equal(parse(html)[0].posted,'2026-12-15T10:05:00.000Z')
  for (const [find,replace] of [['pl-action-primary',''],['/projects/ABC1234','/projects/broken'],['۲۴','۱۰'],['۲۴','۲۸'],['۱۳:۳۵','۲۵:۳۵']]) {
    assert.equal(parse(html.replace(find,replace)).length,0)
  }
})

test('The page cursor follows explicit same-index links, fails closed and never erases page one',async()=>{
  let model,requests=[]
  const row={...registry(3),url:'https://example.test/jobs',periodHours:1}
  const index=page=>'<a href="https://example.test/jobs?page='+page+'"></a>'
  const env={DB:{prepare(){return {bind(key,data){return {
    first(){return model},run(){model={data}}
  }}}}}}
  const cards=read(3,first)
  const fetchNext=(doc,permit=()=>true,status=200)=>publisherMore(row,env,doc,stamp,permit,cards,{
    ...dep,hash:value=>value.length,read:async url=>{
      requests.push(url)
      return {status,text:index(3)+first.replace('abcde','123ab')}
    }})
  await fetchNext(index(2).replace('example.test','evil.test'))
  await fetchNext(index(2),()=>false)
  assert.equal(requests.length,0)
  await fetchNext(index(2))
  assert.equal(cards.length,2)
  assert.equal(JSON.parse(model.data).next,3)
  await fetchNext(index(2),()=>true,403)
  await fetchNext(index(2))
  assert.deepEqual(requests,['https://example.test/jobs?page=2','https://example.test/jobs?page=3'])
  assert.equal(cards.length,2)
  assert.equal(JSON.parse(model.data).state,'denied')
})

test('Detail buttons on employer boards keep card-specific locations and cannot cross rows',()=>{
  const svg='<svg><path d="'+'123456789 '.repeat(100)+'"></path></svg>'
  const row=ticket.replace('ارسال رزومه','<span>مشاهده جزئیات</span>'+svg)
  const reply=rendered(row)
  reply[0].selector='div:has(> div > p.text-info):has(> button)'
  assert.equal(publisherRenderedCards(board,reply,tools)[0].basis,'board')
  assert.deepEqual(publisherRenderedCards(board,rendered(row+row),tools),[])
  assert.deepEqual(publisherRenderedCards(board,rendered(row+'<img src="location.svg"><span>یزد</span>'),tools),[])
})

test('Undated RSS requires matching title, explicit open status and permitted detail',async()=>{
  const doc='<rss><item><title>طراحی پوستر</title><link>https://example.test/project/345678/design</link></item></rss>'
  const row={...registry(45),name:'نمونه'}
  const api={...tools,factual:()=>({skills:[]})}
  const env={DB:{prepare(){return {bind(){return {first(){},run(){}}}}}}}
  const page='<h1>طراحی پوستر</h1><p>وضعیت پروژه: باز (آماده دریافت پیشنهاد)</p>'
  const check=async(text,permit=()=>true)=>{
    const cards=publisherCards(row,doc,stamp,permit,api)
    assert.equal(cards.length,0)
    await publisherMore(row,env,doc,stamp,permit,cards,{...api,read:async()=>({status:200,text})})
    return cards
  }
  const [job]=await check(page)
  assert.equal(job.posted,null)
  assert.equal(job.basis,'publisher-detail')
  assert.deepEqual(await check(page,()=>false),[])
  assert.deepEqual(await check(page.replace('پوستر','سایت')),[])
  assert.deepEqual(await check(page.replace('باز','بسته')),[])
  assert.deepEqual(await check(page.replace('<p>','<script>').replace('</p>','</script>')),[])
})

test('Explicit pages beyond twenty rotate once per refresh, respecting last and repeated pages',async()=>{
  let model={data:JSON.stringify({page:20,next:21,state:'verified'})},requests=[]
  const row={...registry(3),url:'https://example.test/jobs'}
  const link=n=>'<a href="https://example.test/jobs?page='+n+'"></a>'
  const last=n=>link(n).replace('<a ','<a rel="last" ')
  const env={DB:{prepare(){return {bind(key,data){return {
    first(){return model},run(){model={data}}
  }}}}}}
  const scan=async(doc,tail)=>{
    const cards=read(3,first)
    await publisherMore(row,env,doc,stamp,()=>true,cards,{
      ...dep,hash:v=>v,read:async url=>{
        requests.push(url)
        return {status:200,text:tail+first.replace('abcde','123ab')}
      }})
    return cards.length
  }
  assert.equal(await scan(link(2),link(22)),2)
  assert.equal(requests[0],row.url+'?page=21')
  assert.equal(await scan(link(2),link(23)),1)
  assert.equal(JSON.parse(model.data).state,'duplicate')
  assert.equal(await scan(link(2),link(3)+last(2)),2)
  assert.equal(JSON.parse(model.data).next,2)
  await scan(link(2).replace('?page=2','?other=x&page=2'),'')
  await scan('<script>'+link(2)+'</script>','')
  assert.equal(requests.length,3)
})

test('The project detail permits one robots-approved canonical slug with unchanged identity',async()=>{
  const doc='<rss><item><title>طراحی پوستر</title><link>https://example.test/project/345678?</link></item></rss>'
  const row={...registry(45),name:'نمونه'}
  const env={DB:{prepare(){return {bind(){return {first(){},run(){}}}}}}}
  const dest='https://example.test/project/345678/poster'
  const check=async(location,allow=()=>true,next=200)=>{
    const cards=[],urls=[]
    await publisherMore(row,env,doc,stamp,allow,cards,{...tools,factual:()=>({skills:[]}),
      read:async(url,limit,partial,hops,manual)=>{
        if(manual!==true) throw Error('redirect mode')
        urls.push(url)
        return urls.length===1 ? {status:301,location} :
          {status:next,location:dest+'2',text:'<h1>طراحی پوستر</h1><p>باز (آماده دریافت پیشنهاد)</p>'}
      }})
    return [cards.length,urls.length,cards[0]?.url||'']
  }
  assert.deepEqual(await check(dest),[1,2,dest])
  assert.deepEqual(await check(dest,()=>true,302),[0,2,''])
  assert.deepEqual(await check(dest,()=>true,403),[0,2,''])
  assert.deepEqual(await check(dest,path=>!path.endsWith('/poster')),[0,1,''])
  for(const href of [dest.replace('example.test','invalid.test'),dest.replace('345678','123'),dest+'?x=1',dest+'#x',dest+'/apply',dest+'%2fother']) {
    assert.deepEqual(await check(href),[0,1,''])
  }
})
