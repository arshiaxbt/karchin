import test from 'node:test'
import assert from 'node:assert/strict'
import { handleLinkedIn, mapCoreEmployee } from '../workers/linkedin-gateway.js'
import { createLinkedIn, kcTidyCareer, kcPairHistory, kcProfileId } from '../web/linkedin.js'
import { readResume } from '../web/resume.js'

const id = 'karchin-qa-fictitious-00000000'
const provider = 'Synthetic service - Test'
const address = 'https://www.linkedin.com/in/' + id + '/'
const origin = 'https://karchin.example'
const url = origin + '/api/linkedin'
const payload = {id,provider,consent:'self-summary-v1'}
const request = (body = payload, extra = {}) => new Request(url, {
  method:'POST', headers:{origin,'content-type':'application/json',...extra},
  body:JSON.stringify(body)
})
function fixture() {
  const calls = []
  const record = {
    professional_network_canonical_shorthand_name:id, is_deleted:0,
    experience:[{ position_title:'مهندس داده', date_from_year:2024, date_from_month:4, active_experience:1,
      company_name:'EXCLUDED', description:'EXCLUDED' }],
    full_name:'EXCLUDED', historical_skills:['EXCLUDED'], inferred_skills:['EXCLUDED']
  }
  const env = {
    KC_LINKEDIN_APPROVAL:'licensed-ir-v1', KC_LINKEDIN_PROVIDER:provider,
    KC_LINKEDIN_KEY:'t'.repeat(40),
    KC_LINKEDIN_LIMIT:{limit:async () => ({success:true})},
    KC_LINKEDIN_SERVICE:{fetch:async (endpoint, options) => {
      calls.push([endpoint, options])
      const mapped = mapCoreEmployee(record, JSON.parse(options.body).id)
      return Response.json({...mapped, permitted:true, email:'EXCLUDED', skills:['Python','SQL','SQL']})
    }}
  }
  return {env,calls,record}
}

test('all deployment gates fail closed, with no contact', async () => {
  const {env,calls} = fixture()
  for (const name of Object.keys(env)) {
    const off = {...env, [name]:undefined}
    for (const req of [new Request(url),request()]) {
      const res = await handleLinkedIn(req,off)
      assert.equal(res.status,404)
      assert.match(res.headers.get('cache-control'),/no-store/)
    }
  }
  assert.equal(calls.length,0)
})

test('no indirect fetches or spoofed inputs, no consent reuse across providers', async () => {
  const {env,calls} = fixture()
  for (const input of [
    request({...payload, consent:false}), request({...payload,provider:'Old name'}),
    request({...payload,url:'https://example.invalid/'}),request({...payload,id:'a%2Fb'}),
    request({...payload,id:'a'.repeat(2000)}),request({...payload,id:'../profile'}),
    request(payload, {origin:'https://other.example'}), request(payload, {'sec-fetch-site':'cross-site'}),
    request(payload, {'content-type':'text/plain'}), new Request(url+'?test=1')
  ]) assert.ok((await handleLinkedIn(input,env)).status >= 400)
  env.KC_LINKEDIN_LIMIT.limit = async () => ({success:false})
  assert.equal((await handleLinkedIn(request(),env)).status,429)
  assert.equal(calls.length,0)
  assert.equal(kcProfileId('https://linkedin.com.evil.example/in/test'), '')
  assert.equal(kcProfileId('https://www.linkedin.com/in/one%2ftwo'), '')
})

test('only minimal fields pass through and no arbitrary redirect, provider error, or wrong subject escapes', async () => {
  const {env,record} = fixture()
  const summary = mapCoreEmployee(record,id)
  assert.deepEqual(summary,{id,positions:[{title:'مهندس داده',start:'2024-04',end:'present'}],skills:[]})
  assert.throws(() => mapCoreEmployee({...record,is_deleted:1},id))
  assert.throws(() => mapCoreEmployee(record,'other'))
  const valid = {...summary,permitted:true}
  for (const response of [
    Response.redirect('https://example.invalid/'), Response.json({...valid,id:'other'}),
    Response.json({...valid,permitted:false}), Response.json({...valid,skills:['hello@example.invalid']}),
    Response.json({...valid,positions:[{title:'مهندس',start:'2024-01',end:'2023'}]}),
    Response.json({...valid,raw:'EXCLUDED'.repeat(4000)}), new Response('EXCLUDED')
  ]) {
    env.KC_LINKEDIN_SERVICE.fetch = async () => response
    const result = await handleLinkedIn(request(),env)
    assert.ok(result.status >= 400)
    assert.equal(await result.text(),'{}')
  }
})

test('paired original CSV exports merge in either order and detect conflicting owners', async () => {
  const skills = new File(['Name\nPython\nSQL'], 'Skills.csv',{type:'text/csv'})
  const positions = new File(['Title,Company Name,Started On,Finished On,Public Profile URL\nData Engineer,Demo,2020,2023,' + address], 'Positions.csv',{type:'text/csv'})
  for (const pair of [[skills,positions],[positions,skills]]) {
    const result = await kcPairHistory(pair,readResume,address)
    assert.match(result.text,/Data Engineer[\s\S]*Python، SQL/)
    assert.doesNotMatch(result.text,/linkedin\.com|karchin-qa/)
    assert.deepEqual(result.ownerLinks,[address])
  }
  await assert.rejects(kcPairHistory([skills,positions],readResume,address.replace(id,'incorrect')))
  await assert.rejects(kcPairHistory([skills,skills],readResume,address))
  assert.equal(kcTidyCareer('Follow\nData Engineer\nData Engineer\nShow more\nexample@example.invalid\n' + address + '\nSQL'), 'Data Engineer\nSQL')
})

// Exercise the actual client and gateway together with a minimal DOM and no network.
function mount(marker) {
  const nodes = {}
  const doc = {documentElement:{dataset:{kcLinkedin:marker}},createElement() {
    return {ownerDocument:doc,append(el){ if (el.id) nodes[el.id.slice(3)] = el },focus(){},setAttribute(){}}
  }}
  let current = address
  const accepted = []
  const link = createLinkedIn({container:doc.createElement(),getAddress:()=>current,
    setText:(s,meta)=>{accepted.push([s,meta]);return true},getText:()=> 'Data Engineer', readResume})
  return {link,nodes,accepted,change:()=>{current = address.replace(id,'other')}}
}

test('client to Worker with synthetic binding, isolated preview, consent reset and local mode', async t => {
  const {env,calls} = fixture()
  const requests = []
  t.mock.method(globalThis,'fetch',async (path, init) => {
    requests.push([path,init])
    const req = new Request(origin + path,{...init,headers:{...init.headers,origin}})
    return handleLinkedIn(req,env)
  })
  const local = mount('')
  await local.link.refresh()
  assert.equal(local.nodes.linkremote.hidden,true)
  local.nodes.linktidy.onclick()
  assert.equal(local.nodes.linkdraft.value,'Data Engineer')
  assert.equal(requests.length,0)
  const {link,nodes,accepted,change} = mount('enabled')
  await link.refresh()
  assert.equal(nodes.linkremote.hidden,false)
  await nodes.linkfetch.onclick()
  assert.equal(requests.length,1)
  assert.equal(requests[0][1].body,undefined)
  assert.equal(calls.length,0)
  nodes.linkpermission.checked = true
  nodes.linkpermission.onchange()
  await nodes.linkfetch.onclick()
  assert.equal(requests.length,2)
  assert.equal(requests[1][1].credentials,'omit')
  assert.equal(requests[1][1].referrerPolicy,'no-referrer')
  assert.equal(calls.length,1)
  assert.equal(calls[0][0],'https://adapter.invalid/v1/linkedin/summary')
  assert.equal(calls[0][1].redirect,'error')
  assert.deepEqual(JSON.parse(calls[0][1].body),payload)
  assert.equal(nodes.linkpermission.checked,false)
  assert.equal(accepted.length,0)
  assert.match(nodes.linkdraft.value,/مهندس داده.*2024-04.*اکنون[\s\S]*Python، SQL$/)
  assert.doesNotMatch(nodes.linkdraft.value,/EXCLUDED|karchin-qa|linkedin\.com/)
  nodes.linkdraft.value = 'Verified text'
  nodes.linkaccept.onclick()
  assert.deepEqual(accepted,[['Verified text',{ownerLinks:[address]}]])
  nodes.linkpermission.checked = true
  const pending = nodes.linkfetch.onclick()
  change()
  await link.refresh()
  await pending
  assert.equal(nodes.linkdraft.value,'')
  assert.equal(nodes.linkdraftwrap.hidden,true)
  assert.equal(nodes.linkpermission.checked,false)
  link.reset()
  assert.equal(nodes.linkremote.hidden,true)
})

test('built Worker gates the page flag and routes profile consent to a private binding only', async t => {
  const {default:site} = await import('../dist/worker.js')
  const network = t.mock.method(globalThis,'fetch',async () => { throw Error('Unexpected network in local test') })
  const {env,calls} = fixture()
  const flag = /<html\b[^>]*\bdata-kc-linkedin=["']enabled["']/i
  const disabled = {...env,KC_LINKEDIN_KEY:undefined}
  const page = config => site.fetch(new Request(origin + '/'),config).then(r=>r.text())
  assert.doesNotMatch(await page(disabled),flag)
  assert.equal((await site.fetch(request(),disabled)).status,404)
  const html = await page(env)
  assert.match(html,flag)
  assert.ok(!html.includes(env.KC_LINKEDIN_KEY))
  const config = await site.fetch(new Request(url),env)
  assert.equal(config.status,200)
  assert.deepEqual(await config.json(),{provider})
  assert.equal(calls.length,0)
  const response = await site.fetch(request(),env)
  assert.equal(response.status,200)
  assert.match(response.headers.get('cache-control'),/no-store/)
  assert.deepEqual(await response.json(),{
    positions:[{title:'مهندس داده',start:'2024-04',end:'present'}],skills:['Python','SQL']
  })
  assert.equal(calls.length,1)
  assert.equal(network.mock.callCount(),0)
})

const publicURL=origin+'/api/public-career'
const publicBody={id,consent:'self-wikidata-v1'}
async function lookup(body=publicBody,headers={},success=true) {
  const {default:site}=await import('../dist/worker.js')
  const req=new Request(publicURL,{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:JSON.stringify(body)})
  return site.fetch(req,{KC_AI_LIMIT:{limit:async()=>({success})}})
}
const careerRow={
  person:{value:'http://www.wikidata.org/entity/Q1234'},kind:{value:'employer'},
  itemLabel:{'xml:lang':'en',value:'Example'},roleLabel:{'xml:lang':'fa',value:'تحلیلگر داده'},
  start:{value:'2020-02-01T00:00:00Z'},privateField:{value:'never relay'}
}
const records=rows=>Response.json({results:{bindings:rows}},{headers:{'Content-Type':'application/sparql-results+json;charset=utf-8'}})

test('public career requires exact consent, valid ID, same origin and rate limit before any network call',async t=>{
  let count=0
  t.mock.method(globalThis,'fetch',async()=>{count++;throw Error()})
  for(const body of [{id},{...publicBody,consent:true},{...publicBody,id:'https://example.org/'},
    {...publicBody,id:'x" } UNION {'},{...publicBody,extra:'x'},{...publicBody,id:'x'.repeat(1025)}])
    assert.equal((await lookup(body)).status,400)
  assert.equal((await lookup(publicBody,{origin:'https://other.invalid'})).status,403)
  assert.equal((await lookup(publicBody,{'content-type':'text/plain'})).status,415)
  assert.equal((await lookup(publicBody,{},false)).status,429)
  assert.equal(count,0)
})

test('fixed Wikidata POST returns only role, employer, known years and the source identifier',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    calls.push({url,init})
    return records([careerRow,careerRow])
  })
  const r=await lookup(publicBody,{cookie:'secret',authorization:'secret'})
  assert.equal(r.status,200)
  assert.match(r.headers.get('cache-control'),/no-store/)
  assert.deepEqual(await r.json(),{qid:'Q1234',text:'سمت تحلیلگر داده | کارفرما Example | از 2020'})
  assert.equal(calls.length,1)
  const {url,init}=calls[0]
  assert.equal(url,'https://query.wikidata.org/sparql')
  assert.equal(init.redirect,'manual')
  assert.equal(init.method,'POST')
  assert.doesNotMatch(JSON.stringify(init),/secret|linkedin\.com/)
  const q=new URLSearchParams(init.body).get('query')
  assert.ok(q.includes('wdt:P6634 "'+id+'"'))
  assert.match(q,/FILTER NOT EXISTS .*other/)
})

test('public career rejects ambiguous identities and insufficient or unavailable records',async t=>{
  const replies=[
    records([]),records([careerRow,{...careerRow,person:{value:'http://www.wikidata.org/entity/Q23'}}]),
    records([{...careerRow,roleLabel:null}]),records([{...careerRow,kind:{value:'occupation'}}]),
    records([{...careerRow,end:{value:'2010-03-01T00:00:00Z'}}]),
    Response.redirect('https://example.org/'),new Response(null,{status:429}),records([{'huge':'x'.repeat(66000)}])
  ]
  t.mock.method(globalThis,'fetch',async()=>replies.shift())
  for(const code of [404,404,404,404,404,503,429,503]){
    const res=await lookup()
    assert.equal(res.status,code)
    assert.deepEqual(await res.json(),{})
  }
})
