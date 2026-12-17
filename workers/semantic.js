// Optional server-side reranking. A deployment may set the explicit opt-in flag
// only after verifying Workers Free. The binding itself does not attest a plan.
const semanticDictionary = (() => {
  /* KARCHIN_SEMANTIC_TERMS */
  // Static matcher vocabulary only. Neither request text nor jobs are cached.
  const roles = new Map()
  const labels = roleIndex.flatMap(([, pairs]) => pairs).sort((a,b) => b[1].length - a[1].length)
  for (const [label] of labels) roles.set(label.toLowerCase(), label)
  const skills = new Set(canonicalSkillIndex.values())

  function query(input) {
    if (!input || input.consent !== true || Object.keys(input).length !== 4) return null
    const {role, skills: selected, ids} = input
    if (typeof role !== 'string' || role.length > 100 ||
        !Array.isArray(selected) || selected.length > 10 || new Set(selected).size !== selected.length ||
        !selected.every(item => skills.has(item)) ||
        !Array.isArray(ids) || ids.length < 2 || ids.length > 8 || new Set(ids).size !== ids.length ||
        !ids.every(id => typeof id === 'string' && /^kc_[0-9a-f]{16}$/.test(id))) return null
    // Exact aliases only. A normalizer that strips contact details is not a validator.
    const target = roles.get(role.toLowerCase())
    if (role && !target) return null
    const text = [target, ...selected].filter(Boolean).join(', ')
    return text && text.length <= 384 ? text : null
  }

  function posting(job) {
    // Even public titles may contain names, links or unrelated instructions.
    // Output only dictionary entries, never the original field or description.
    const title = clean(job.title)
    const role = labels.find(([, word]) => title.includes(word))?.[0]
    const terms = new Set(role ? [role] : [])
    for (const field of [job.requiredSkills, job.skills]) {
      if (!Array.isArray(field)) continue
      for (const item of field.slice(0, 40)) {
        const label = canonicalSkillIndex.get(clean(item))
        if (label) terms.add(label)
        if (terms.size >= 9) break
      }
      if (terms.size >= 9) break
    }
    return [...terms].join(', ')
  }
  return {query, posting}
})()

function semanticScores(ids, data) {
  if (!Array.isArray(data) || data.length !== ids.length + 1) return null
  const norms = []
  for (const vector of data) {
    if (!Array.isArray(vector) || vector.length !== 1024) return null
    let square = 0
    for (const n of vector) {
      if (!Number.isFinite(n)) return null
      square += n * n
    }
    if (!Number.isFinite(square) || square <= 0) return null
    norms.push(Math.sqrt(square))
  }
  const scores = []
  for (let i = 0; i < ids.length; ++i) {
    let dot = 0
    for (let j = 0; j < 1024; ++j) dot += data[0][j] * data[i + 1][j]
    const similarity = dot / (norms[0] * norms[i + 1])
    if (!Number.isFinite(similarity)) return null
    scores.push({id:ids[i], similarity:Math.round(Math.max(0, Math.min(1, similarity)) * 10000) / 10000})
  }
  return scores
}

async function handleSemantic(req, env, ctx) {
  const reply = (status, body) => respond(JSON.stringify(body), status, {
    'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'private, no-store',
    'Cross-Origin-Resource-Policy':'same-origin'
  })
  const reject = (status, reason) => reply(status, {ok:false, reason})
  const url = new URL(req.url)
  const h = req.headers
  if (req.method !== 'POST') return reject(405,'invalid')
  if (h.get('Origin') !== url.origin ||
      (h.has('Sec-Fetch-Site') && h.get('Sec-Fetch-Site') !== 'same-origin')) return reject(403,'invalid')
  if (url.search || h.has('Authorization') || h.has('Content-Encoding') ||
      !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(h.get('Content-Type') || '')) return reject(400,'invalid')
  if (env.KC_AI_FREE !== 'bge-m3-v1' || typeof env.AI?.run !== 'function' ||
      typeof env.KC_AI_LIMIT?.limit !== 'function' || typeof env.FEED?.fetch !== 'function') {
    return reject(503,'unavailable')
  }
  let timer
  let expired = false
  async function match() {
    // The common bounded JSON reader rejects bodies over 16 KiB, including streams.
    let input
    try { input = await mcpMessage(req) }
    catch (e) { return reject(e === 413 ? 413 : 400,'invalid') }
    const query = semanticDictionary.query(input)
    if (!query) return reject(400,'invalid')
    if (expired || req.signal.aborted) return reject(504,'timeout')
    // A dedicated approximate per-location guard. The Workers Free account
    // allowance remains the hard stop. No raw address is a limiter key.
    const client = h.get('CF-Connecting-IP') || 'unknown'
    const key = await digest('semantic:' + Math.floor(Date.now()/86400000) + ':' + client)
    const grant = await env.KC_AI_LIMIT.limit({key})
    if (grant?.success !== true) return reject(429,'limited')
    if (expired || req.signal.aborted) return reject(504,'timeout')
    const response = await handle(new Request(url.origin + '/api/jobs'), {FEED:env.FEED}, ctx)
    if (!response.ok) return reject(503,'unavailable')
    const {jobs: records} = await response.json()
    const {ids} = input
    const wanted = new Set(ids)
    const found = new Map()
    const now = Date.now()
    for (const job of records) {
      if (!wanted.has(job.id)) continue
      if (found.has(job.id) || publicJobId(job) !== job.id ||
          !(Date.parse(job.lastSeen) > now - 86400000) ||
          (job.expiresAt && !(Date.parse(job.expiresAt) > now))) return reject(409,'stale')
      const row = publicToolRecord(job)
      const text = row && semanticDictionary.posting(row)
      if (!text || text.length > 384) return reject(409,'stale')
      found.set(job.id, text)
    }
    if (found.size !== ids.length) return reject(409,'stale')
    if (expired || req.signal.aborted) return reject(504,'timeout')
    // One batch, no vectors, applicant terms or provider messages in responses.
    const text = [query, ...ids.map(id => found.get(id))]
    const result = await env.AI.run('@cf/baai/bge-m3', {text})
    const scores = semanticScores(ids, result?.data)
    return scores ? reply(200,{ok:true,scores}) : reject(503,'unavailable')
  }
  try {
    const timeout = new Promise(resolve => {
      timer = setTimeout(() => { expired = true; resolve(reject(504,'timeout')) }, 6000)
    })
    return await Promise.race([match(), timeout])
  } catch (e) {
    // No errors are logged or reflected. A bounded wait cannot cancel an
    // already submitted model invocation. Do not retry on quota or overload.
    if (e?.status === 429 || Number(e?.code) === 3036 || /\b3036\b/.test(e?.message || '')) {
      return reject(429,'limited')
    }
    return reject(503,'unavailable')
  } finally { clearTimeout(timer) }
}

export { handleSemantic }
