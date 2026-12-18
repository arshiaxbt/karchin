import test from 'node:test'
import assert from 'node:assert/strict'
import { publisherLinks, publisherCards, publisherDetail } from '../workers/extra-publishers.js'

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
