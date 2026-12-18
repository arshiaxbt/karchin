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
