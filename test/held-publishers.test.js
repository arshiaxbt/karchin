import test from 'node:test'
import assert from 'node:assert/strict'
import { publisherCards, publisherMore } from '../workers/extra-publishers.js'
import { factual } from '../workers/facts.js'

const now='2026-12-18T12:00:00.000Z'
const dep={
  factual, roleText:v=>v, validTitle:title=>title.length>=3, hash:x=>Buffer.from(x).toString('base64url')
}
const cards=(id,doc,allowed=()=>true,options={})=>publisherCards({
  id,source:'examples',name:'نمونه',url:'https://example.test/',method:'structured',...options
},doc,now,allowed,dep)
function guarded(id,doc) {
  assert.deepEqual(cards(id,doc,()=>false),[])
  assert.deepEqual(cards(id,doc,undefined,{method:'held'}),[])
  assert.deepEqual(cards(id,doc,undefined,{url:'http://example.test/'}),[])
  assert.deepEqual(cards(id,'<script>'+doc+'</script><!--'+doc+'-->'),[])
  assert.deepEqual(cards(999,doc),[])
}

test('Project index distinguishes client requests from contractor offers and never copies descriptions',()=>{
  const example='<div class="ad-card"><a class="ad-card-link" href="/project/example-24"><div class="ad-card-header"><div class="ad-role role-employer"><span class="role-dot"></span>کارفرما</div><div class="date-new"><span class="date-dot date-employer"></span>۲ ساعت پیش</div></div><div class="ad-content"><h3 class="ad-title">طراحی قالب فروشگاه</h3><p class="ad-description">hidden@example.test</p></div></a></div>'
  guarded(57,example)
  const rows=cards(57,example+example)
  assert.equal(rows.length,1)
  assert.equal(rows[0].title,'طراحی قالب فروشگاه')
  assert.equal(rows[0].facts.employerDisclosed,false)
  assert.equal(rows[0].posted,null)
  assert(!JSON.stringify(rows).includes('hidden@'))
  for (const [a,b] of [['role-employer','role-freelancer'],['date-employer','date-freelancer'],
      ['۲ ساعت پیش','۲ ماه پیش'],['۲ ساعت پیش','خاموش'],['/project/','https://foreign.test/project/'],
      ['example-24','example-24?foo=1'],['example-24','example%2Fmore-24'],
      ['طراحی قالب فروشگاه','طراحی قالب با ۰۹۱۲۱۲۳۴۵۶۷'],['طراحی قالب فروشگاه','پروژه منقضی']]) {
    assert.deepEqual(cards(57,example.replace(a,b)),[],a)
  }
})

test('Open freelance cards retain their project permalink only with visible recent age and an active badge',()=>{
  const example='<article class="rgbf-project-card"><div class="rgbf-project-card-head"><span class="rgbf-project-card-badges">باز، در انتظار پیشنهاد</span></div><div class="rgbf-project-card-body"><h3 class="rgbf-project-card-title"><a href="/projects/translation/">ترجمه مستندات</a></h3><div class="rgbf-project-card-meta"><span>۳ روز پیش</span></div></div></article>'
  guarded(46,example)
  const rows=cards(46,example)
  assert.equal(rows.length,1)
  assert.equal(rows[0].title,'ترجمه مستندات')
  assert.equal(rows[0].url,'https://example.test/projects/translation/')
  assert.equal(rows[0].facts.employerDisclosed,false)
  for (const [a,b] of [['باز، در انتظار پیشنهاد','بسته شده'],['باز، در انتظار پیشنهاد','نامشخص'],['۳ روز پیش','٣١ روز پیش'],
      ['translation/','category/'],['translation/','translation/?tracking=1'],['translation/','%2E%2E/']]) {
    assert.deepEqual(cards(46,example.replace(a,b)),[],a)
  }
})

test('Vacancy cards require the same public role, date and city, even with repeated URLs',()=>{
  const example='<a class="employments-item" href="/nw-12345678"><div class="employments-card"><div class="employments-card-head"><span class="employments-card-title">تحلیلگر داده<small class="employments-badge-red">ویژه</small></span></div><div class="footer-item"><small>تهران</small></div><div class="footer-item"><small>۷ دقیقه پیش</small></div></div></a>'
  guarded(13,example)
  const rows=cards(13,example+example)
  assert.equal(rows.length,1)
  assert.equal(rows[0].title,'تحلیلگر داده')
  assert.equal(rows[0].city,'تهران')
  assert.equal(rows[0].facts.employerDisclosed,false)
  assert.equal(rows[0].url,'https://example.test/nw-12345678')
  for (const [a,b] of [['ویژه','تکمیل ظرفیت'],['تهران',''],['۷ دقیقه پیش','۹۹ روز پیش'],
      ['/nw-','/resume-'],['/nw-','//foreign.test/nw-'],['12345678','12345678#foo']]) {
    assert.deepEqual(cards(13,example.replace(a,b)),[],a)
  }
})

test('Project pagination accepts only an explicit same-index next page and checks robots again',async()=>{
  const row={id:57,source:'examples',name:'نمونه',url:'https://example.test/projects/',method:'structured'}
  const page=n=>'<div class="ad-card"><a class="ad-card-link" href="/project/design-'+n+'"><div class="ad-role role-employer">کارفرما</div><div class="date-new"><span class="date-dot date-employer"></span>۲ روز پیش</div><h3 class="ad-title">طراحی قالب فروشگاه</h3></a></div>'
  const env={DB:{prepare:()=>({bind:()=>({first:async()=>null,run:async()=>({})})})}}
  const cards=publisherCards(row,page(1),now,()=>true,dep)
  assert.equal(cards.length,1)
  const calls=[]
  const api={...dep,read:async url=>{calls.push(url);return {status:200,text:page(2)}}}
  const doc=page(1)+'<a href="?page=2">بعدی</a>'
  await publisherMore(row,env,doc,now,path=>!path.includes('page=2'),cards,api)
  assert.deepEqual(calls,[])
  await publisherMore(row,env,doc,now,()=>true,cards,api)
  assert.deepEqual(calls,['https://example.test/projects/?page=2'])
  assert.equal(cards.length,2)
})
