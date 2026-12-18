import test from 'node:test'
import assert from 'node:assert/strict'
import { publisherLinks, publisherCards, publisherDetail, publisherRenderedCards, publisherRenderCycle } from '../workers/extra-publishers.js'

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
  assert.equal(cards[0].basis,'employer-board')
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
