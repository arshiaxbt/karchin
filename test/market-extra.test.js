import test from 'node:test'
import assert from 'node:assert/strict'
import { marketExtra } from '../workers/market-extra.js'

function page(nodes) {
  const edges = nodes.map(node => ({ node }))
  return '<script type="application/json" id="__NEXT_DATA__">' +
    JSON.stringify({props:{pageProps:{jobs:{edges}}}}) + '</script>'
}

test('Quera uses structured employer fields once per id without forwarding external targets or contact data', async () => {
  const job = {
    title:'تحلیلگر داده', company:{name:'شرکت نمونه'}, city:{name:'شیراز'},
    pk:'j_a12', offers_remote:true, publish_time:'2026-12-01T10:00:00+03:30',
    apply_at_url:'https://example.invalid/redirect', description:'private@example.invalid',
    jobtechnology_set: ['SQL','SQL','C++','@contact'].map(name=>({ technology:{name} }))
  }
  const found = await marketExtra('quera',{page:2,request:async (url, opts)=>{
    assert.equal(url, 'https://quera.org/magnet/jobs?order=new&page=2')
    assert.equal(opts.text, true)
    return page([job,job,null,{...job, pk:'../', open:true},{...job,pk:'old12',open:false},
      {...job,pk:'contact1',title:'تماس ۰۹۱۲۱۲۳۴۵۶۷'}])
  }})
  assert.deepEqual(found,[{
    title:'تحلیلگر داده',company:'شرکت نمونه',city:'شیراز',mode:'remote',skills:['SQL','C++'],
    posted:'2026-12-01T06:30:00.000Z',url:'https://quera.org/magnet/jobs/j_a12'
  }])
})

test('Karlancer keeps project identity and skills, omitting unverified remote status and monthly pay', async () => {
  const project = {
    title:'پروژهٔ طراحی',url:'طرح-آزمایشی-a12k37m',is_onsite:false,
    description:'private@example.invalid',skills:[{name:'Figma'}],max_budget:12000000
  }
  const found = await marketExtra('karlancer',{request:async url=>{
    assert.equal(url,'https://www.karlancer.com/api/publics/search/projects?order=newest')
    const invalid = ['../path-a42x11','https://invalid.example/path-b12t33','%2Ffoo-f45s99','%c0','bad?path-f54a21']
    return {data:{data:[project, {...project,url:encodeURIComponent(project.url)},null,
      {...project,is_expired:true,url:'expired-j43v22'}, ...invalid.map(url=>({...project,url}))]}}
  }})
  assert.deepEqual(found,[{title:project.title,url:'https://www.karlancer.com/projects/'+encodeURIComponent(project.url),
    posted:null, expires:null, city:'',company:'', skills:['Figma']}])
})

test('Public market readers reject unexpected pages and unapproved source names', async () => {
  for (const source of ['quera','karlancer']) {
    await assert.rejects(marketExtra(source,{request:async()=>'<html>unavailable</html>'}), /market_structure/)
    await assert.rejects(marketExtra(source,{page:100}), /market_page/)
  }
  for (const source of ['divar','ponisha','example.invalid']) {
    await assert.rejects(marketExtra(source,{request:()=>assert.fail('unexpected request')}), /market_source/)
  }
})
