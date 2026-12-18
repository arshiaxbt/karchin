import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const bundle=readFileSync('dist/sync.js','utf8')+'\nexport { parseDetail, reconcile };'
const { parseDetail, reconcile }=await import('data:text/javascript;base64,'+Buffer.from(bundle).toString('base64'))
const ts='2026-12-18T00:00:00.000Z'
const sample=id=>({id,source:'r'+id,url:'https://demo.test/',name:'پایگاه نمونه',method:'structured'})
test('Only an active bid countdown on the matching project can confirm an undisclosed freelance brief',()=>{
 const row=sample(47)
 const title='طراحی وبسایت حرفه ای فروش'
 const href=new URL('/project/web/design/x9/'+title.replaceAll(' ','-'),row.url).href
 const html='<h1>'+title+'</h1><p>مهلت ارسال پیشنهاد</p><div class="dk-pd-countdown__grid">'+
  ['days','hours','minutes'].map((u,i)=>'<span class="dk-pd-countdown__num '+u+' dk-pd-countdown__num--danger">'+(i===1?'۰۲':'۰۰')+'</span>').join('')+'</div>'
 const job=parseDetail(row,html,href,ts)
 assert.equal(job.title,title)
 assert.equal(job.facts.employerDisclosed,false)
 assert.equal(job.company,'پروژهٔ فریلنسری · '+row.name)
 assert.equal(job.city,'')
 assert.equal(job.expires,null)
 assert.equal(job.facts.bidWindowEnd,Date.parse(ts)+120*60000)
 assert.equal(reconcile(job,Date.parse(ts)+120*60000),null)
 assert.ok(reconcile(job,Date.parse(ts)+60000))
 for(const doc of [html.replace('۰۲','۰۰'),html.replace('۰۲','99'),html.replace('۰۲','--'),html+'پروژه بسته شده',html.replace(title,'پروژه دیگر'),html.replace('<div ','<div hidden '),html+'پایان مهلت',html.replace('ارسال پیشنهاد','مشاهده پیشنهاد')]){
  assert.throws(()=>parseDetail(row,doc,href,ts))
 }
 assert.throws(()=>parseDetail(row,html,href.replace('demo.test','other.test'),ts))
})

test('The timer wrapper owns a single explicit future deadline, even when JS has yet to fill the digits',()=>{
 const row=sample(47)
 const title='طراحی وبسایت حرفه ای فروش'
 const href=new URL('/project/web/design/x9/'+title.replaceAll(' ','-'),row.url).href
 const html='<h1>'+title+'</h1><div class="dk-pd-countdown" data-expires="2026-12-19T03:30:00+03:30"><p>فرصت ارسال پیشنهاد</p><div class="dk-pd-countdown__grid">'+
  ['days','hours','minutes'].map(u=>'<span class="dk-pd-countdown__num '+u+'">00</span>').join('')+'</div></div>'
 const date='2026-12-19T03:30:00+03:30'
 const iso='2026-12-19T00:00:00.000Z'
 for(const doc of [html,html.replace(date,iso),html.replace(date,'2026-12-19 00:00:00+00:00'),html.replace('<p>فرصت ارسال پیشنهاد</p>','<p aria-label="فرصت ارسال پیشنهاد"></p>')]){
  const job=parseDetail(row,doc,href,ts)
  assert.equal(job.expires,iso)
  assert.equal(job.facts.bidWindowEnd,Date.parse(iso))
  assert.equal(reconcile(job,Date.parse(iso)),null)
 }
 for(const v of ['2026-12-17T00:00:00Z',ts,'2026-12-19','2026-12-18 14:00:00','2026-12-19T24:00:00Z','2026-12-19T03:20:00-03:00','2026-12-32T00:00:00Z','2027-03-19T00:00:00Z','invalid']){
  // A positive static digit must not override a disqualifying timestamp.
  assert.throws(()=>parseDetail(row,html.replace(date,v).replace('>00<','>02<'),href,ts))
 }
 for(const doc of [html+'پروژه بسته شده',html.replace('ارسال پیشنهاد','ثبت نام'),html.replace('dk-pd-countdown','unrelated'),html.replace('<p>','</div><p>'),html.replace('<p>','<p data-expires="'+date+'">'),html.replace('data-expires','hidden data-expires')])
  assert.throws(()=>parseDetail(row,doc,href,ts))
})

test('An unzoned timer must be safely active in UTC+14 and within the horizon in UTC-12',()=>{
 const row=sample(47)
 const title='طراحی وبسایت حرفه ای فروش'
 const href=new URL('/project/web/design/x9/'+title.replaceAll(' ','-'),row.url).href
 const page=(stamp,zone='')=>'<h1>'+title+'</h1><div class="dk-pd-countdown" data-expires="'+stamp+'" '+zone+'><p>فرصت ارسال پیشنهاد</p><div class="dk-pd-countdown__grid">'+
  ['days','hours','minutes'].map(u=>'<span class="dk-pd-countdown__num '+u+'">00</span>').join('')+'</div></div>'
 const brief=doc=>parseDetail(row,doc,href,ts)
 for(const stamp of ['2026-12-18 14:00:01','2026-12-18T14:00:01']){
  const job=brief(page(stamp))
  assert.equal(job.expires,null)
  assert.equal(job.facts.bidWindowEnd,Date.parse(ts)+1000)
  assert.equal(reconcile(job,Date.parse(ts)+999).expiresAt,null)
  assert.equal(reconcile(job,Date.parse(ts)+1000),null)
 }
 assert.equal(brief(page('2027-01-16 12:00:00')).expires,null)
 for(const stamp of ['2026-12-18 13:59:59','2026-12-18 14:00:00','2027-01-16 12:00:01','2026-12-19 02:00:00.12','2026-12-19 03:00','2026-12-19 00:00:00+05:00']){
  assert.throws(()=>brief(page(stamp)))
 }
 const stamp='2026-12-19 03:30:00'
 assert.equal(brief(page(stamp,'data-timezone="Asia/Tehran"')).expires,'2026-12-19T00:00:00.000Z')
 assert.equal(brief(page(stamp,'data-tz="UTC"')).expires,'2026-12-19T03:30:00.000Z')
 for(const doc of [page(stamp,'data-tz="unknown"'),page(stamp,'data-tz="UTC" data-timezone="UTC"'),
   page(stamp+'Z','data-timezone="Asia/Tehran"'),page(stamp)+'پروژه بسته شده']){
  assert.throws(()=>brief(doc))
 }
})
