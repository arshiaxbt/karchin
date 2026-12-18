import test from 'node:test'
import assert from 'node:assert/strict'
import { referencePair, hybridOrder } from '../scripts/semantic-reference.mjs'
import { sampleFeed } from '../scripts/fixtures.js'

test('reference occupations use whole words, independent of scores',()=>{
  const misleading=[
    {title:'فروش نرم افزار هوش مصنوعی حسابداری'},
    {title:'حسابداری مالی'},
    {title:'Data Analytics'},
    {title:'Senior Metadata Analyst'},
    {title:'Accountants'}
  ]
  assert.deepEqual(referencePair(misleading),{analyst:undefined,accountant:undefined})
  const broad=[{title:'حسابدار ارشد'},{title:'Senior Data Analyst'}]
  assert.deepEqual(referencePair([...misleading,...broad]),{accountant:broad[0],analyst:broad[1]})
  const exact=[{title:'Accountant'},{title:'تحلیل‌گر داده'}]
  assert.deepEqual(referencePair([...broad,...exact]),{accountant:exact[0],analyst:exact[1]})
})

test('the browser ranking still prefers the role with matching evidence when raw cosine favours another occupation',()=>{
  const jobs=sampleFeed().jobs.map((j,i)=>({...j,id:'demo-'+i}))
  const pair=referencePair(jobs)
  const scores=new Map([[pair.analyst.id,0.59],[pair.accountant.id,0.62]])
  for (const [language,role] of [['fa','تحلیلگر داده'],['en','data analyst']]) {
    const order=hybridOrder(jobs,pair,language,role,scores)
    assert.equal(order.analyst,1)
    assert.ok(order.accountant===null||order.accountant>order.analyst)
  }
})
