// Shared with the preview. Only dictionary identifiers and positive evidence
// cross the browser boundary. Never ask a model to generate a fact about a CV.
/* KARCHIN_EVIDENCE */
const discoveryCatalog = (() => {
  const activities=new Map(), profiles=new Map()
  for (const item of discoveryActivities) {
    const {role,roleFa,hint,terms,id}=item
    if (semanticDictionary.discoveryRole(role)!==role || !terms.every(semanticDictionary.knownSkill)) {
      throw Error('Unsupported discovery vocabulary')
    }
    activities.set(id,item)
    if (!profiles.has(role)) profiles.set(role,{role,roleFa,hints:[],terms:new Set()})
    const row=profiles.get(role)
    row.hints.push(hint)
    for (const t of terms) row.terms.add(t)
  }
  return {activities, profiles}
})()

function validateDiscovery(body) {
  if (!body || body.consent!==true || Object.keys(body).length!==5) return null
  const {skills,signals,role,target}=body
  const observed=semanticDictionary.discoveryRole(role)
  const desired=semanticDictionary.discoveryRole(target)
  if (observed===null || desired===null ||
      !Array.isArray(skills) || skills.length>16 || new Set(skills).size!==skills.length ||
      !skills.every(semanticDictionary.knownSkill) ||
      !Array.isArray(signals) || signals.length>8 || new Set(signals).size!==signals.length ||
      !signals.every(id=>discoveryCatalog.activities.has(id))) return null
  return {skills,role,target,observed,desired,tasks:signals.map(id=>discoveryCatalog.activities.get(id))}
}

// Model input descriptions are static catalog values, not the applicant's
// original sentences. Compare competing occupations in a single bounded batch.
// The model orders supported interpretations and cannot invent skills, express
// availability, set years, or substitute another role for an explicit goal.
function discoveryPlan({skills,observed,desired,tasks}) {
  const weak = new Set(['Word','Office','Excel','PowerPoint','Google Sheets','Git','SQL','Python','Jira','Linux','مذاکره','برنامه‌ریزی','CRM','رهبری تیم','زبان انگلیسی'])
  const byRole=new Map(discoveryCatalog.profiles)
  for (const role of [desired,observed]) {
    if (role && !byRole.has(role)) byRole.set(role,{role,hints:[],terms:new Set()})
  }
  const options=[]
  for (const {role,roleFa,hints,terms} of byRole.values()) {
    const evidence=skills.filter(k=>terms.has(k))
    const signals=tasks.filter(x=>x.role===role).map(x=>x.id)
    const supported=signals.length>0 || (evidence.length>=2 && evidence.some(x=>!weak.has(x)))
    const priority = (role===desired ? 100 : 0) + (role===observed ? 50 : 0) + signals.length*12 + evidence.length
    const basis=role===desired ? 'target' : role===observed ? 'observed' : 'inferred'
    options.push({role,roleFa,evidence,signals,priority,basis,
      eligible:desired ? role===desired : supported || role===observed,
      profile:[role,...hints,...[...terms].slice(0,7)].join(', ')})
  }
  if (!options.some(x=>x.eligible)) return null
  const ordered=options.sort((a,b)=>b.priority-a.priority)
  // Keep the strongest supported options and close alternatives. Include
  // contrasting roles to catch generic or ambiguous evidence.
  const selected=ordered.filter(x=>x.priority>0).slice(0,8)
  for (const other of ordered) {
    if (selected.length>=5) break
    if (!selected.includes(other)) selected.push(other)
  }
  const query=[desired||observed,...tasks.map(x=>x.hint),...skills].filter(Boolean).join(', ')
  return {selected,text:[query,...selected.map(x=>x.profile)]}
}

async function discoverProfile(env,query,reply,reject,cancelled) {
  const plan=discoveryPlan(query)
  if (!plan) return reject(422,'insufficient')
  const {selected,text}=plan
  const result=await env.AI.run(modelName,{text})
  if (cancelled()) return reject(504,'timeout')
  const scores=semanticScores(selected.map(x=>x.role),result?.data)
  if (!scores) return reject(503,'unavailable')
  const options=selected.map((x,i)=>({...x,similarity:scores[i].similarity}))
    .sort((a,b)=>b.similarity-a.similarity)
  const [best,second]=options.filter(x=>x.eligible)
  if (!best) return reject(422,'insufficient')
  if (best.basis==='inferred' && (best.similarity<0.5 ||
      best.similarity+0.035<options[0].similarity ||
      (second && best.similarity-second.similarity<0.015))) return reject(422,'insufficient')
  const {basis,roleFa,evidence,signals}=best
  const role=basis==='target'?query.target:basis==='observed'?query.role:best.role
  return reply(200,{ok:true,role,...(basis==='inferred'?{roleFa}:{}),basis,evidence,signals})
}

export { validateDiscovery, discoverProfile }
