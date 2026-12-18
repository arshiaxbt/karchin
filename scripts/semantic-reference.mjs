// Compare the same two public occupations before looking at any scores.
import { absorb, clean, jobs as catalog, rank } from '../web/matcher.js'
import { bilingualSections } from '../web/bilingual.js'

export function referencePair(jobs) {
  function pick(pattern) {
    // Prefer a whole title, otherwise take the first bounded phrase in
    // feed order. Exclude accounting software and unrelated substrings.
    const exact = new RegExp('^(?:' + pattern + ')$', 'iu')
    const phrase = new RegExp('(?:^|\\s)(?:' + pattern + ')(?=$|\\s)', 'iu')
    return jobs.find(j=>exact.test(clean(j.title).trim())) ||
      jobs.find(j=>phrase.test(clean(j.title).trim()))
  }
  return {
    analyst:pick('تحلیل ?گر داده|data analyst'),
    accountant:pick('حسابدار|accountant')
  }
}

// Reproduce the no-preferences, signed-out browser path. No application text,
// job IDs, URLs or employer names are included in the returned diagnostics.
export function hybridOrder(jobs, pair, language, role, scores, now=Date.now(), resume='') {
  // On the discovery path an inferred role must never become résumé evidence.
  const raw = resume || role + (language==='fa' ? '\nمهارت‌ها\n' : '\nSkills\n') + 'SQL, Power BI'
  const snapshot = catalog.slice()
  try {
    catalog.splice(0, catalog.length, ...absorb({jobs}))
    const prepared=bilingualSections(raw)
    const compare=(discoveryRole,semanticScores)=>rank(raw,'',{
      remoteOnly:false,prepared,discoveryRole,semanticScores
    }).filter(({j})=>now-Date.parse(j.checkedAt)<86400000 &&
      (!j.expiresAt || Date.parse(j.expiresAt)>now) && !j.closed && !j.expired)
    const position=(rows,job)=>rows.findIndex(r=>r.j.publicId===job?.id)+1 || null
    const results=compare(resume?role:undefined,scores)
    const order={results:results.length, analyst:position(results,pair.analyst), accountant:position(results,pair.accountant)}
    if(resume){
      const ordinary=compare()
      const directed=compare(role)
      const prior=new Set(ordinary.map(r=>r.j.publicId))
      const added=rows=>rows.filter(r=>!prior.has(r.j.publicId)).length
      order.guidance={
        ordinary:ordinary.length,ordinaryAnalyst:position(ordinary,pair.analyst),
        guided:directed.length,guidedAnalyst:position(directed,pair.analyst),
        addedByRole:added(directed),addedInFinal:added(results)
      }
    }
    return order
  } finally {
    catalog.splice(0,catalog.length,...snapshot)
  }
}
