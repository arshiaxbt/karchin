import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {postingContext as context} from '../workers/job-context.js'

const code=readFileSync('dist/worker.js','utf8')+'\nexport {postingContext};'
const {postingContext}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const link='https://www.irantalent.com/job/synthetic-test/123'
const project='https://www.karlancer.com/projects/example-ab12'

test('only public posting URLs are eligible, never query links or redirects',async t=>{
  for(const u of ['http://www.irantalent.com/job/demo/1',link+'?track=1',link.replace('www.','login@www.'),
    link.replace('.com/','.com.example/'),link.replace('.com/','.com:444/'),link.replace('synthetic-test','..%2fother'),
    link.replace('/job/','/admin/'),project.replace('projects','api'), 'https://palvak.com/careers/a/b']){
    assert.equal(context.target(u),undefined)
  }
  assert.equal(context.target(link+'#ignored').href,link)
  const called=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    called.push(url)
    assert.equal(init.redirect,'manual')
    assert.deepEqual(Object.keys(init.headers),['User-Agent'])
    if(url.endsWith('robots.txt'))return new Response('User-agent: *\nDisallow: /job/secret/')
    return new Response(null,{status:302,headers:{location:'https://example.com'}})
  })
  const read=postingContext.reader(new AbortController().signal,{external:0})
  assert.equal(await read({url:link.replace('synthetic-test','secret'),title:'Example'}),'')
  assert.equal(await read({url:link,title:'Example'}),'')
  assert.deepEqual(called,['https://www.irantalent.com/robots.txt',link])
})

test('verified structured role, short project summary and fragment-based role use matching titles',()=>{
  const structured=(title,extra)=>'<script type="application/ld+json">'+JSON.stringify({
    '@type':'JobPosting',title,description:'<p>Build and maintain a customer reporting service. mail@example.org 09123456789</p>',...extra
  })+'</script>'
  const value=context.extract(structured('Reporting'),new URL(link),'Reporting')
  assert.match(value.text,/customer reporting/)
  assert.doesNotMatch(value.text,/@|09123|<p>/)
  assert.equal(context.extract(structured('Other'),new URL(link),'Reporting').text,undefined)
  assert.equal(context.extract(structured('Reporting',{validThrough:'2020-01-01'}),new URL(link),'Reporting').text,undefined)
  const html='<meta name="description" content="طراحی و تولید گزارش فروش محصولات در هر فصل برای مدیریت فروش"><h1>گزارش فروش</h1>'
  assert.match(context.extract(html,new URL(project),'گزارش فروش').text,/محصولات/)
  assert.equal(context.extract(html,new URL(project),'Other').text,undefined)
  const listing='<article><h3>Other</h3><a href="/careers/wrong"></a></article><article><h3>گزارش فروش</h3><a href="/careers/sales"></a></article>'
  assert.equal(context.extract(listing,new URL('https://palvak.com/careers'),'گزارش فروش').link.pathname,'/careers/sales')
})

test('detail requests stop on positive crawl delay, without forwarding user data',async t=>{
  let count=0
  t.mock.method(globalThis,'fetch',async url=>{
    count++
    assert.equal(url,'https://www.karlancer.com/robots.txt')
    return new Response('User-agent: *\nCrawl-delay: 15')
  })
  const read=postingContext.reader(new AbortController().signal,{external:0})
  assert.equal(await read({url:project,title:'Example'}),'')
  assert.equal(count,1)
})
