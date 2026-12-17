// Optional maintainer utility, never loaded by the website.
// بازبینی پیشنهادی ماهانه، فقط پس از بررسی قواعد منبع و دسترسی به خوراک.
// node scripts/review-signals.mjs --review mapna
// node scripts/review-signals.mjs --review systemgroup
// خروجی فقط برای بازبینی است. متن خبر، اطلاعات کارجو یا نام شخص ذخیره نمی‌شود.
// لینک را باز کنید. تاریخ درج‌شده روی صفحه، نام شرکت اصلی، تازگی، ارتباط
// شغلی، اعتبار خبر و اجازهٔ استفاده را بررسی کنید. خلاصهٔ مستقل و برچسب‌ها
// را به kcSignals در web/daily.js اضافه کنید. آزمون نگاشت و انقضا را در
// test/daily.test.js به‌روز کنید. انتشار خودکار یا فراخوانی زمان‌بندی‌شده نداریم.
import assert from 'node:assert/strict'

const feeds=new Map([
  ['mapna',{url:'https://mapnagroup.com/feed/',name:'گروه مپنا',path:/^\/\d+\/[^/]+\/?$/}],
  ['systemgroup',{url:'https://www.systemgroup.net/news/feed/',name:'همکاران سیستم',path:/^\/news\/[^/]+\/?$/}]
])
const topics=[
  [/نیروگاه|برق|توربین/,'برق و انرژی'],
  [/راهکاران|نرم افزا|هوش مصنوعی|ابری|ERP/i,'نرم‌افزار و داده'],
  [/کارخانه|خط تولید|تجهیزات/,'تولید و تجهیزات'],
  [/ریلی|قطار|مترو/,'حمل‌ونقل']
]
function candidates(xml,feed,now=Date.now()){
  if(!/<rss[\s>]/i.test(xml)||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Unexpected RSS document')
  // Inspect only the small header of WordPress RSS items, never description
  // or content. Do not follow links or emit text supplied by the publisher.
  const result=new Map()
  for(const part of xml.split(/<item\s*>/i).slice(1,51)){
    const head=part.slice(0,12000).split(/<(?:description|content:encoded|\/item)\b/i)[0]
    const field=tag=>head.match(new RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>','i'))?.[1]
      .trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/,'$1').trim()||''
    const title=field('title').replace(/[\s\u200c]+/g,' ')
    if(!/راه اندازی|بهره برداری|رونمایی|افتتاح|قرارداد|توسعه خط|آغاز ساخت|کلنگ زنی/.test(title))continue
    if(/تکذیب|توقف|لغو|فسخ|تعطیل/.test(title))continue
    const stamp=field('pubDate')
    if(!/(?:GMT|[+-]\d{4})$/i.test(stamp))continue
    const published=Date.parse(stamp)
    if(!(published<=now && now-published<90*86400000))continue
    let link
    try{link=new URL(field('link'))}catch{continue}
    if(link.origin!==new URL(feed.url).origin||link.username||link.password||link.search||link.hash||
      !feed.path.test(link.pathname)||/%(?:2f|5c|0a|0d)/i.test(link.pathname))continue
    result.set(link.href,{reviewRequired:true,publisher:feed.name,url:link.href,
      publishedUTC:new Date(published).toISOString(),topic:topics.find(([r])=>r.test(title))?.[1]||'نیاز به بررسی موضوع'})
  }
  return [...result.values()]
}
async function read(feed){
  const res=await fetch(feed.url,{redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{Accept:'application/rss+xml, application/xml, text/xml','User-Agent':'Karchin-EditorialReview/1.0'}})
  if(!res.ok||!res.body)throw Error('HTTP '+res.status)
  const decoder=new TextDecoder('utf-8',{fatal:true})
  let bytes=0,xml=''
  for await(const chunk of res.body){
    bytes+=chunk.length
    if(bytes>2000000)throw Error('Feed too large')
    xml+=decoder.decode(chunk,{stream:true})
  }
  return xml+decoder.decode()
}
function selfTest(){
  const feed=feeds.get('mapna'), now=Date.parse('2026-12-17T06:00:00Z')
  const item=(url,days=0,title='راه‌اندازی نیروگاه')=>'<item><title><![CDATA['+title+']]></title><link>'+url+
    '</link><pubDate>'+new Date(now-days*86400000).toUTCString()+'</pubDate></item>'
  const url='https://mapnagroup.com/1/example/'
  const xml='<rss>'+item(url)+item(url)+item(url+'?q=secret')+item('https://example.org/1/path/')+
    item(url.replace('example','old'),90)+item(url.replace('example','future'),-1)+item(url.replace('example','cancel'),1,'فسخ قرارداد')+'</rss>'
  const rows=candidates(xml,feed,now)
  assert.deepEqual(rows,[{reviewRequired:true,publisher:feed.name,url,publishedUTC:new Date(now).toISOString(),topic:'برق و انرژی'}])
  assert.throws(()=>candidates('<!DOCTYPE rss>'+xml,feed,now))
  console.log('Offline checks passed.')
}
const [mode,source,...rest]=process.argv.slice(2)
if(mode==='--self-test')selfTest()
else if(mode==='--review'&&feeds.has(source)&&!rest.length){
  const feed=feeds.get(source)
  console.log(JSON.stringify(candidates(await read(feed),feed),null,2))
}else console.log('No network access. Choose --self-test or --review mapna / --review systemgroup.')
