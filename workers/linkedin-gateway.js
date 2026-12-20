const careerJson = r => /^application\/json(?:;\s*charset=utf-8)?$/i.test(r.headers.get('content-type') || '')
async function readCareerJson(r, max) {
  if (!r.body || !careerJson(r) || Number(r.headers.get('content-length')) > max) throw Error()
  const reader = r.body.getReader()
  const bytes = new Uint8Array(max)
  let n = 0
  try {
    for (;;) {
      const {done, value} = await reader.read()
      if (done) break
      if (n + value.length > max) throw Error()
      bytes.set(value, n)
      n += value.length
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal:true }).decode(bytes.subarray(0,n)))
}

// This endpoint is inert without an explicitly approved private Service Binding.
// Neither the request nor the response may select the destination or supply a URL.
async function handleLinkedIn(request, env = {}) {
  const respond = (status, body = {}) => Response.json(body, { status, headers: {
    'Cache-Control': 'no-store, private', 'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin'
  } })
  const provider = env.KC_LINKEDIN_PROVIDER
  const key = env.KC_LINKEDIN_KEY
  if (env.KC_LINKEDIN_APPROVAL !== 'licensed-ir-v1' ||
      typeof provider !== 'string' || !/^[\p{L}\p{M}\p{N} .،,()_-]{3,100}$/u.test(provider) || !provider.trim() ||
      typeof key !== 'string' || !/^[\x21-\x7e]{32,256}$/.test(key) ||
      typeof env.KC_LINKEDIN_SERVICE?.fetch !== 'function' ||
      typeof env.KC_LINKEDIN_LIMIT?.limit !== 'function') return respond(404)

  const url = new URL(request.url)
  if (url.protocol !== 'https:' || url.pathname !== '/api/linkedin' || url.search) return respond(400)
  if (request.method === 'GET') return respond(200, { provider })
  if (request.method !== 'POST') return respond(405)
  if (request.headers.get('origin') !== url.origin ||
      (request.headers.has('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin')) return respond(403)
  if (!careerJson(request)) return respond(415)

  let input
  try { input = await readCareerJson(request, 1536) } catch { return respond(400) }
  if (input?.consent !== 'self-summary-v1' || input.provider !== provider) return respond(403)
  const id = input.id
  if (Object.keys(input).length !== 3 || typeof id !== 'string' ||
      !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]{0,119}$/u.test(id)) return respond(400)

  // Do not forward visitor IPs, browser credentials, incoming headers or full URLs.
  const ctrl = new AbortController()
  const stop = () => ctrl.abort()
  if (request.signal.aborted) return respond(408)
  request.signal.addEventListener('abort', stop, {once:true})
  const timer = setTimeout(stop, 8500)
  try {
    const limit = await env.KC_LINKEDIN_LIMIT.limit({key:request.headers.get('cf-connecting-ip') || 'anonymous'})
    if (!limit.success) return respond(429)
    if (ctrl.signal.aborted) return respond(504)
    const reply = await env.KC_LINKEDIN_SERVICE.fetch('https://adapter.invalid/v1/linkedin/summary', {
      method:'POST', redirect:'error', signal:ctrl.signal,
      headers:{Authorization:'Bearer ' + key, 'Content-Type':'application/json', 'Cache-Control':'no-store'},
      body:JSON.stringify({id, consent:input.consent, provider})
    })
    if (reply.status === 404 || reply.status === 403) return respond(422)
    if (reply.status !== 200 || reply.redirected) return respond(502)
    const data = await readCareerJson(reply, 24576)
    if (ctrl.signal.aborted) return respond(504)
    if (data?.id !== id || data.permitted !== true || !Array.isArray(data.positions) ||
        data.positions.length > 15 || !Array.isArray(data.skills) || data.skills.length > 50) return respond(502)
    // Emit only short occupation/skill labels and dates. Never relay raw provider text.
    const term = value => {
      if (typeof value !== 'string' || !value.trim() || value.length > 100 ||
          !/^[\p{L}\p{M}\p{N}\u200c +#.,،()&_-]+$/u.test(value) ||
          value.replace(/[^\p{N}]/gu,'').length >= 7 ||
          /\b(?:www\.|[a-z0-9-]+\.(?:ir|com|org|io|co|app|dev|me|ai|edu|gov)\b)/i.test(value)) throw Error()
      return value.trim()
    }
    const date = value => {
      if (value == null || value === '') return ''
      if (typeof value !== 'string' || !/^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(value)) throw Error()
      return value
    }
    const positions = data.positions.map(p => {
      const start = date(p.start), end = p.end === 'present' ? 'present' : date(p.end)
      if (start && end && end !== 'present' && (end.length === 4 ? end + '-12' : end) < start) throw Error()
      return {title:term(p.title), start, end}
    })
    const skills = [...new Set(data.skills.map(term))]
    if (!positions.length && !skills.length) return respond(422)
    return respond(200, {positions, skills})
  } catch {
    return respond(ctrl.signal.aborted ? 504 : 502)
  } finally {
    clearTimeout(timer)
    request.signal.removeEventListener('abort', stop)
  }
}

// Offline mapping example for the separately deployed private service. Never
// called by the public HTTP handler. Permission must be checked independently.
function mapCoreEmployee(record, id) {
  if (!id || record?.is_deleted !== 0 || record.professional_network_canonical_shorthand_name !== id ||
      !Array.isArray(record.experience)) throw Error('Unusable or ambiguous record')
  const date = (year, month) => {
    if (!Number.isInteger(year) || year < 1900 || year > 2099) return ''
    return String(year) + (Number.isInteger(month) && month >= 1 && month <= 12 ? '-' + String(month).padStart(2,'0') : '')
  }
  const positions = record.experience
    .filter(x => typeof x?.position_title === 'string' && x.position_title.trim())
    .sort((a,b) => (a.order_in_profile ?? Infinity) - (b.order_in_profile ?? Infinity))
    .slice(0,15)
    .map(x => ({
      title:x.position_title.trim(), start:date(x.date_from_year, x.date_from_month),
      end:x.active_experience === 1 ? 'present' : date(x.date_to_year, x.date_to_month)
    }))
  // Inferred and historical skills are not evidence of current proficiency.
  return { id, positions, skills:[] }
}

export { handleLinkedIn, mapCoreEmployee }
