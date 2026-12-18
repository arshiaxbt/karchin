import test from 'node:test'
import assert from 'node:assert/strict'
import { marketExtra, marketGuest } from '../workers/market-extra.js'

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

test('Karlancer uses only real public project links at /search with a numeric page only', async () => {
  const slug='طرح-آزمایشی-a12k37m'
  const found = await marketExtra('karlancer',{page:3,request:async (url, opts)=>{
    assert.equal(url,'https://www.karlancer.com/search?page=3')
    assert.equal(opts.text,true)
    const invalid = ['../path-a42x11','https://invalid.example/path-b12t33','%2Ffoo-f45s99','%c0','bad?path-f54a21']
    return '<script><a href="/projects/fake-x12trf">Project</a></script>'+
      '<a href="/projects/'+slug+'"><h4>پروژهٔ طراحی</h4>private@example.invalid</a>'+
      '<a href="/projects/'+encodeURIComponent(slug)+'">پروژهٔ طراحی</a>'+
      '<a href="https://invalid.example/projects/example-b22y11">Project</a>'+
      invalid.map(u=>'<a href="/projects/'+u+'">نامعتبر</a>').join('')
  }})
  assert.deepEqual(found,[{title:'پروژهٔ طراحی',url:'https://www.karlancer.com/projects/'+encodeURIComponent(slug),
    city:'',company:''}])
})

test('Public market readers reject unexpected pages and unapproved source names', async () => {
  for (const source of ['quera','karlancer']) {
    if (source==='quera') await assert.rejects(marketExtra(source,{request:async()=>'<html>unavailable</html>'}), /market_structure/)
    else assert.deepEqual(await marketExtra(source,{request:async()=>'<html>unavailable</html>'}),[])
    await assert.rejects(marketExtra(source,{page:1.5}), /market_page/)
  }
  for (const source of ['divar','ponisha','example.invalid']) {
    await assert.rejects(marketExtra(source,{request:()=>assert.fail('unexpected request')}), /market_source/)
  }
})

function rpcEnvelope(result) {
  return JSON.stringify({jsonrpc:'2.0', id:1,
    result:{content:[{type:'text',text:JSON.stringify(result)}]}})
}

test('Market MCP sends only fixed public requests and retains scoped metadata from JSON or SSE', async () => {
  const cases = [
    ['jobinja','iran-jobs','job_jobinja_search_jobs',{sort:'newest'},
      {jobs:[{company:'شرکت نمونه',title:'Data Analyst',url:'https://jobinja.ir/companies/sample/jobs/a123',city:'تهران'}]}],
    ['irantalent','irantalent','it_search_jobs',{},
      {jobs:[{company:{name:'Example'}, title:'Accountant', url:'https://www.irantalent.com/job/accountant/123',work_type:'hybrid'}]}]
  ]
  for (const [source,server,tool,args,data] of cases) {
    const list = data.jobs || data.results
    list[0].description = 'private@example.invalid'
    list.push({...list[0],url:'https://invalid.example/fake'})
    let calls = 0
    const cards = await marketGuest(source,{request:async body=>{
      calls++
      assert.deepEqual(body,{jsonrpc:'2.0',id:1,method:'tools/call',
        params:{name:'call_tool',arguments:{server,tool,arguments:args}}})
      const json = rpcEnvelope(data)
      return source==='jobinja' ? 'event: message\r\ndata: '+json+'\r\n\r\n' : json
    }})
    assert.equal(calls,1)
    assert.equal(cards.length,1)
    assert.equal(cards[0].url,list[0].url)
    assert.equal(JSON.stringify(cards).includes('private'),false)
  }
})

test('Market MCP rejects unknown routes, malformed data, wrong IDs, and upstream refusals', async () => {
  for (const name of ['divar','jobvision','ponisha','constructor','quera','karlancer']) {
    await assert.rejects(marketGuest(name,{request:()=>assert.fail('forbidden')}),/market_source/)
  }
  for (const response of ['bad', '{"jsonrpc":"2.0","id":1,"result":{"isError":true,"jobs":[]}}',
    rpcEnvelope({jobs:[]}).replace('"id":1','"id":5'),rpcEnvelope({error:'quota'})]) {
    await assert.rejects(marketGuest('jobinja',{request:async()=>response}),/market_structure/)
  }
})

test('Project overlays require a unique real heading matching the full project slug', async () => {
  const request = async () => '<h4>ساخت داشبورد</h4><a href="/projects/ساخت-داشبورد-x34y201"></a>' +
    '<h4>طراحی گرافیک</h4><a href="/projects/طراحی-دیگر-j23y777"></a>' +
    '<h4>نمونه مشابه</h4><h4>نمونه مشابه</h4><a href="/projects/نمونه-مشابه-x23y400"></a>'
  const cards = await marketExtra('karlancer',{request})
  assert.equal(cards.length,1)
  assert.equal(cards[0].title,'ساخت داشبورد')
})

test('guest pagination forwards only the actual integer offset and captures totals', async()=>{
  const progress={}
  const rows=await marketGuest('jobinja',{page:33,progress,request:async rpc=>{
    assert.deepEqual(rpc.params.arguments.arguments,{sort:'newest',page:33})
    return rpcEnvelope({page:33,pages:782,found:15628,jobs:[]})
  }})
  assert.deepEqual(rows,[])
  assert.deepEqual(progress,{actual:33,last:782,total:15628,size:0})
  await assert.rejects(marketGuest('jobinja',{page:-1}),/market_page/)
  await assert.rejects(marketGuest('jobinja',{page:501}),/market_page/)
})

test('Quera reports index totals independently of open, named detail candidates',async()=>{
  const progress={}
  const html=page([
    {pk:'abc11',title:'Developer',company:{name:'Example'}},
    {pk:'def22',title:'Developer',company:{name:'Example'},open:false},
    {pk:'ghi33',title:'Analyst'}
  ]).replace('"edges":','"totalCount":37,"edges":')
  const rows=await marketExtra('quera',{page:3,progress,request:async()=>html})
  assert.deepEqual(progress,{total:37,size:3})
  assert.deepEqual(rows.map(x=>x.url),['https://quera.org/magnet/jobs/abc11'])
})

test('guest errors are classified without returning upstream content or treating a refusal as jobs',async()=>{
  for (const [body,reason] of [
    ['','empty'],['<html>captcha</html>','denied'],
    [rpcEnvelope({error:'quota exceeded for sample@example.com'}),'rate'],
    [JSON.stringify({jsonrpc:'2.0',id:1,error:{message:'invalid params'}}),'schema'],
    [JSON.stringify({jsonrpc:'2.0',id:1,result:{isError:true,jobs:[]}}),'rpc'],
    [JSON.stringify({jsonrpc:'2.0',id:1,result:{}}),'payload']
  ]) {
    await assert.rejects(marketGuest('jobinja',{request:async()=>body}),
      error=>error.message==='market_structure_'+reason)
  }
  const packet=JSON.parse(rpcEnvelope({jobs:[],page:2,pages:23}))
  packet.result.structuredContent={}
  const progress={}
  const rows=await marketGuest('jobinja',{page:2,progress,request:async()=>JSON.stringify(packet)})
  assert.deepEqual(rows,[])
  assert.equal(progress.actual,2)
})
