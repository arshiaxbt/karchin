import test from 'node:test'
import assert from 'node:assert/strict'
import { publisherCards, publisherMore, publisherDetail } from '../workers/extra-publishers.js'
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
  const example='<a class="employments-item" href="/nw-12345678"><div class="employments-card"><div class="employments-card-head"><span class="employments-card-title">تحلیلگر داده<small class="employments-badge-red">ویژه</small></span></div><div class="footer-item"><small>تهران</small></div><div class="footer-item"><small>۷ دقیقه پیش</small></div><span class="employments-card-cta">درخواست استخدام</span></div></a>'
  guarded(13,example)
  const rows=cards(13,example+example)
  assert.equal(rows.length,1)
  assert.equal(rows[0].title,'تحلیلگر داده')
  assert.equal(rows[0].city,'تهران')
  assert.equal(rows[0].facts.employerDisclosed,false)
  assert.equal(rows[0].url,'https://example.test/nw-12345678')
  for (const [a,b] of [['ویژه','تکمیل ظرفیت'],['درخواست استخدام','غیرفعال'],['تهران',''],['۷ دقیقه پیش','۹۹ روز پیش'],
      ['/nw-','/resume-'],['/nw-','//foreign.test/nw-'],['12345678','12345678#foo']]) {
    assert.deepEqual(cards(13,example.replace(a,b)),[],a)
  }
})

test('An employment card may use a third detail or a separate date, never a keyword or another job',()=>{
  const header='<a class="employments-item" href="/nw-1234"><div class="employments-card-head"><span class="employments-card-title">تحلیلگر امروز</span></div>'
  const row=s=>'<div class="footer-item"><small><img src="/pin.svg">'+s+'</small></div>'
  const body=header+row('تهران')+row('تمام وقت')
  const tail='<div class="employments-tag"><small>امروز</small></div><span class="employments-card-cta">درخواست استخدام</span></a>'
  const stamp=s=>'<div class="employments-item-card-footer-text"><svg><path d="'+'a'.repeat(600)+'"/></svg>'+s+'</div>'
  assert.equal(cards(13,body+row('۴ دقیقه پیش')+tail).length,1)
  assert.equal(cards(13,body+stamp('تاریخ انتشار: دیروز')+tail).length,1)
  assert.deepEqual(cards(13,body+stamp('۳۲ روز پیش')+tail),[])
  assert.deepEqual(cards(13,body+tail+stamp('۴ دقیقه پیش')),[])
})

test('Numbered applications are distinct and require real recent Persian dates and active actions',()=>{
  const example='<article><div class="job-header-row"><div class="job-title-wrap"><a class="job-title" href="/job/job-details.php?id=42">حسابدار</a></div></div><span>📍 تهران</span><span class="job-date">📅 ۱۴۰۵/۰۹/۲۶</span><a class="btn-apply">ارسال رزومه</a></article>'
  guarded(15,example)
  const rows=cards(15,example+example.replace('id=42','id=43'))
  assert.equal(rows.length,2)
  assert.notEqual(rows[0].id,rows[1].id)
  assert.equal(rows[0].posted,'2026-12-16T20:30:00.000Z')
  for (const [a,b] of [['id=42','id=42&trace=42'],['۰۹/۲۶','۰۹/۲۸'],['۰۹/۲۶','۰۸/۰۱'],
      ['۰۹/۲۶','۰۹/۳۲'],['btn-apply','button'],['ارسال رزومه','منقضی']]) {
    assert.deepEqual(cards(15,example.replace(a,b)),[],a)
  }
})

test('Project timeline and execution duration are not evidence of an open contract',()=>{
  const example='<h1>طراحی گرافیک</h1><h2>اطلاعات پروژه</h2><div>تاریخ ثبت</div><div>۲۶ آذر ۱۴۰۵</div><div>مهلت اجرا ۱۰۰ روز</div><h2>آخرین وضعیت پروژه</h2><div>آماده دریافت پیشنهادها</div>'
  const row={id:55,source:'examples',name:'نمونه',url:'https://example.test/projects',method:'structured'}
  const read=(doc,href='/project/42/design',options={})=>publisherDetail({...row,...options},doc,href,now,dep)
  const entry=read(example)
  assert.equal(entry.url,'https://example.test/project/42/design')
  assert.equal(entry.title,'طراحی گرافیک')
  assert.equal(entry.posted,'2026-12-16T20:30:00.000Z')
  assert.equal(entry.expires,null)
  assert.equal(entry.facts.employerDisclosed,false)
  const closed=example.replace('آماده دریافت پیشنهادها','در حال انجام')
  assert.throws(()=>read(closed+'<h2>تایم لاین پروژه</h2><div>آماده دریافت پیشنهادها</div>'),/closed/)
  assert.throws(()=>read(example.replace('آذر','مهر')),/old_or_undated/)
  assert.throws(()=>read(example.replace('۲۶','۲۸')),/old_or_undated/)
  assert.throws(()=>read(example.replace('آخرین وضعیت پروژه','تایم لاین پروژه')),/no_job_schema/)
  assert.throws(()=>read(example,'https://foreign.test/project/42/design'),/no_job_schema/)
  assert.throws(()=>read(example,'/project/42/design?other=1'),/no_job_schema/)
  assert.throws(()=>read(example,undefined,{method:'held'}),/no_job_schema/)
})

test('Medical classifieds require explicit healthcare recruitment and exclude offers and sales',()=>{
  const example='<div class="alijm-ad-item list-view"><a class="ad-item-link" href="/24/doctor/"><div class="alijmad-content"><h2>نیازمند پزشک عمومی</h2><div class="ad-meta"><span class="ad-date">۲۷ آذر ۱۴۰۵</span></div><div class="ad-excerpt">contact@example.test</div></div></a></div>'
  guarded(40,example)
  assert.equal(cards(40,example)[0].posted,'2026-12-17T20:30:00.000Z')
  assert.equal(cards(40,example.replace('۲۷ آذر ۱۴۰۵','دیروز')).length,1)
  for(const name of ['پزشک عمومی آماده همکاری','فروش مطب پزشک','نیازمند خرید تجهیزات پزشکی','نیازمند کار','استخدام فروشنده تجهیزات پزشکی']) {
    assert.deepEqual(cards(40,example.replace('نیازمند پزشک عمومی',name)),[])
  }
  assert.deepEqual(cards(40,example.replace('۲۷ آذر ۱۴۰۵','۲۷ مهر ۱۴۰۵')),[])
})

test('Project index needs a live proposal action referring to the advertised project',()=>{
  const example='<article class="project-card"><h2 class="project-card__title"><a href="/project/32/drawing"><span>طراحی گرافیک</span></a></h2><span class="project-card__published"><i></i><span>۶ دقیقه پیش</span></span><a class="project-card__action project-card__action--proposal" href="/project/proposal/new/32">ثبت پیشنهاد</a></article>'
  guarded(55,example)
  assert.equal(cards(55,example)[0].title,'طراحی گرافیک')
  assert.deepEqual(cards(55,example.replace('new/32','new/33')),[])
  assert.deepEqual(cards(55,example.replace('new/32','new/32?token=abc')),[])
  assert.deepEqual(cards(55,example.replace('ثبت پیشنهاد','منقضی')),[])
  assert.deepEqual(cards(55,example.replace('دقیقه','ماه')),[])
})


test('The vacancy number and fresh timestamp must accompany the role on its own page',()=>{
  const header='<h1>تحلیلگر داده</h1><div>۷ ساعت پیش | کد آگهی: ۴۲</div><div>دسته‌بندی شغلی</div><div>موقعیت مکانی</div><span>تهران</span><div>تحصیلات</div>'
  const row={id:13,source:'examples',name:'نمونه',url:'https://example.test/search/job',method:'structured'}
  const read=(doc,href='/nw-42')=>publisherDetail(row,doc,href,now,{...dep,freshText:age=>age==='7 ساعت پیش'})
  const result=read(header)
  assert.equal(result.title,'تحلیلگر داده')
  assert.equal(result.city,'تهران')
  assert.equal(result.posted,null)
  assert.equal(result.facts.employerDisclosed,false)
  assert.throws(()=>read(header,'/nw-41'),/old_or_undated/)
  assert.throws(()=>read(header.replace('۷ ساعت پیش','۵۰ روز پیش')),/old_or_undated/)
  assert.throws(()=>read(header.replace('موقعیت مکانی','شهر')),/no_job_schema/)
  assert.throws(()=>read(header,'https://foreign.test/nw-42'),/no_job_schema/)
  assert.throws(()=>read(header.replace('تحلیلگر داده','آگهی منقضی')),/no_job_schema/)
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
