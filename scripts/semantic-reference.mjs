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
    const results = rank(raw,'',{remoteOnly:false,prepared:bilingualSections(raw),
      discoveryRole:resume?role:undefined,semanticScores:scores})
      .filter(({j})=>now-Date.parse(j.checkedAt)<86400000 &&
        (!j.expiresAt || Date.parse(j.expiresAt)>now) && !j.closed && !j.expired)
    const position = job=>results.findIndex(r=>r.j.publicId===job?.id)+1 || null
    return {results:results.length, analyst:position(pair.analyst), accountant:position(pair.accountant)}
  } finally {
    catalog.splice(0,catalog.length,...snapshot)
  }
}
