import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeProfile, discoveryPlan } from '../web/matcher.js'
import { discoverySignals } from '../web/evidence.js'
import { parseResumeProfile } from '../web/bilingual.js'
import { sampleFeed } from '../scripts/fixtures.js'
import { referencePair, hybridOrder } from '../scripts/semantic-reference.mjs'

test('An activity alone retrieves the missing role without adding a title to the CV',()=>{
  const jobs=sampleFeed().jobs.map((j,i)=>({...j,id:'job'+i}))
  const pair=referencePair(jobs)
  for(const [language,cv] of [
    ['fa','سوابق شغلی\nداشبورد طراحی کردم'],
    ['en','Work Experience\nBuilt dashboards']
  ]) {
    const plan=discoveryPlan(parseResumeProfile(cv,{analyzeProfile}),'',discoverySignals)
    assert.deepEqual(plan.body,{consent:true,target:'',role:'',skills:[],signals:['dashboard']})
    const suggestion=plan.read({ok:true,basis:'inferred',role:'data analyst',signals:['dashboard'],evidence:[]})
    const order=hybridOrder(jobs,pair,language,suggestion.role,new Map(),Date.now(),cv)
    assert.equal(order.guidance.ordinaryAnalyst,null)
    assert.equal(order.guidance.guidedAnalyst,1)
    assert.equal(order.guidance.addedByRole,1)
    assert.equal(order.analyst,1)
    assert.equal(order.accountant,null)
    assert.equal(plan.read({ok:false,reason:'insufficient'}),null)
    assert.equal(plan.read({ok:true,basis:'inferred',role:'data analyst',evidence:[],signals:[]}),null)
  }
})
