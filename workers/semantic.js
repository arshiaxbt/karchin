// Optional server-side reranking. A deployment may set the explicit opt-in flag
// only after verifying Workers Free. The binding itself does not attest a plan.
const semanticDictionary = (() => {
  /* KARCHIN_SEMANTIC_TERMS */
  // Static matcher vocabulary only. Neither request text nor jobs are cached.
  const roles = new Map()
  const labels = roleIndex.flatMap(([, pairs]) => pairs).sort((a,b) => b[1].length - a[1].length)
  for (const [label] of labels) roles.set(label.toLowerCase(), label)
  const skills = new Set(canonicalSkillIndex.values())
  // Only reviewed translations qualify. A role family can include distinct
  // occupations (e.g. product owner and product manager), tools and subjects.
  // Never infer equivalence from membership, partial words or free text.
  const translations = new Map()
  const equivalents = `data analyst|تحلیلگر داده|کارشناس تحلیل داده|کارشناس تحلیلگر داده|تحلیلگر داده‌ها|تحلیل گر داده|دیتا آنالیست|دیتا انالیست|تحلیلگر دیتا|آنالیست داده|تحلیل گر دیتا
data engineer|مهندس داده|مهندس دیتا|دیتا انجینیر
data scientist|دانشمند داده|دانشمند علم داده
business analyst|تحلیلگر کسب و کار|تحلیل گر کسب و کار
business process analyst|تحلیلگر فرایندهای کسب و کار|تحلیلگر فرایند کسب و کار
system analyst|تحلیلگر سیستم|تحلیل گر سیستم
quant analyst|تحلیلگر کمی
bi developer|توسعه دهنده bi
sql developer|توسعه دهنده sql|برنامه نویس sql
software engineer|مهندس نرم افزار
software developer|توسعه دهنده نرم افزار
programmer|برنامه نویس
ios developer|برنامه نویس ios|توسعه دهنده آی او اس|برنامه نویس آی او اس|توسعه دهنده ios
mobile developer|برنامه نویس موبایل|توسعه دهنده موبایل|موبایل دولوپر
frontend developer|توسعه دهنده فرانت اند
backend developer|توسعه دهنده بک اند|بک اند دولوپر
network engineer|مهندس شبکه
network specialist|کارشناس شبکه
network administrator|مدیر شبکه
ai engineer|مهندس ai
product manager|مدیر محصول|پروداکت منیجر
product owner|مالک محصول|صاحب محصول|پروداکت اونر
product designer|طراح محصول
graphic designer|طراح گرافیک|گرافیست
art director|مدیر هنری
industrial designer|طراح صنعتی
project manager|مدیر پروژه
office manager|مدیر دفتر
executive assistant|دستیار اجرایی
secretary|منشی
accountant|حسابدار
financial analyst|تحلیلگر مالی|تحلیل گر مالی
financial manager|مدیر مالی|مدیر امور مالی
lawyer|وکیل
legal counsel|مشاور حقوقی
contract specialist|کارشناس قرارداد|کارشناس قراردادها
storekeeper|انباردار|انبار دار
driver|راننده
physician|پزشک
nurse|پرستار
pharmacist|داروساز
dentist|دندانپزشک|دندان پزشک
psychologist|روانشناس
civil engineer|مهندس عمران
structural engineer|مهندس سازه
mechanical engineer|مهندس مکانیک
electrical engineer|مهندس برق
CNC operator|اپراتور CNC
CNC machinist|تراشکار CNC|تراش کار CNC
teacher|معلم|آموزگار
translator|مترجم
purchasing specialist|کارشناس خرید
purchasing manager|مدیر خرید
copywriter|نویسنده تبلیغاتی|کپی رایتر
production operator|اپراتور تولید
production line operator|اپراتور خط تولید
production worker|کارگر تولید`
  for (const line of equivalents.split('\n')) {
    const [english,...aliases]=line.split('|')
    for (const alias of aliases) {
      if (roles.get(alias.toLowerCase())===alias && roles.get(english.toLowerCase())===english) {
        translations.set(alias,english)
      }
    }
  }


  function query(input) {
    if (!input || input.consent !== true || Object.keys(input).length !== 4) return null
    const {role, skills: selected, ids} = input
    const all = input.scope === 'all'
    if (typeof role !== 'string' || role.length > 100 ||
        !Array.isArray(selected) || selected.length > 10 || new Set(selected).size !== selected.length ||
        !selected.every(item => skills.has(item)) ||
        (all ? ids !== undefined : (!Array.isArray(ids) || ids.length < 2 || ids.length > 8 || new Set(ids).size !== ids.length ||
        !ids.every(id => typeof id === 'string' && /^kc_[0-9a-f]{16}$/.test(id))))) return null
    // Exact aliases only. A normalizer that strips contact details is not a validator.
    const target = roles.get(role.toLowerCase())
    if (role && !target) return null
    // Only the new full index shares the query representation. Leave the
    // previous list-based client and the indexed public postings unchanged.
    const label = all ? (translations.get(target) ?? target) : target
    const text = [label, ...selected].filter(Boolean).join(', ')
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
  function publicTerms(job) {
    const terms = new Set(job.title ? [job.title] : [])
    for (const field of [job.requiredSkills,job.skills]) {
      if (!Array.isArray(field)) continue
      for (let i=0;i<Math.min(40,field.length) && terms.size<9;++i) {
        const label=skills.has(field[i]) ? field[i] : canonicalSkillIndex.get(clean(field[i]))
        if (label) terms.add(label)
      }
    }
    return [...terms].join(', ').slice(0,384)
  }
  function discoveryRole(label) {
    if (typeof label !== 'string' || label.length>100) return null
    if (!label) return ''
    const approved=roles.get(label.toLowerCase())
    return approved ? translations.get(approved) ?? approved : null
  }
  return {query, posting, publicTerms, discoveryRole, knownSkill:label=>skills.has(label)}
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


// Dedicated binding. The queue is the exact set difference between public
// postings and stored inputs. No candidates, employer records or query vectors
// enter D1. A title/skill change produces a different key. Identical texts can
// share one vector across employers and still get separate job scores.
const modelName = '@cf/baai/bge-m3'
function corpusAvailable(env) {
  return env.KC_AI_FREE === 'bge-m3-v1' && typeof env.AI?.run === 'function' &&
    typeof env.KC_AI_LIMIT?.limit === 'function' && typeof env.FEED?.fetch === 'function' &&
    typeof env.KC_INDEX?.prepare === 'function'
}

function corpusTexts(records) {
  const keys = new Map(), now = Date.now()
  let total = 0
  for (const job of records) {
    if (!(Date.parse(job.lastSeen) > now - 86400000) ||
        (job.expiresAt && !(Date.parse(job.expiresAt) > now))) continue
    ++total
    // Include occupations outside the known role vocabulary. Public title
    // only, no body, contact, employer or instructions as embedding inputs.
    const title = safe(job.title, 220).normalize('NFKC')
      .replace(/(?:https?:\/\/|www\.|\S*@)\S+|(?:[+\d۰-۹٠-٩][\d۰-۹٠-٩ \-().]{5,}[\d۰-۹٠-٩])/giu, ' ')
      .replace(/\s+/g,' ').trim()
    const row = publicToolRecord({title,company:''})
    if (!row) continue
    row.skills=job.skills
    row.requiredSkills=job.requiredSkills
    const text = semanticDictionary.publicTerms(row)
    if (!text) continue
    if (!keys.has(text)) keys.set(text,[])
    keys.get(text).push(job.id)
  }
  return {keys,total}
}

function norm1024(v) {
  if (!Array.isArray(v) || v.length !== 1024) return 0
  let sum = 0
  for (let i=0; i<1024; ++i) {
    if (!Number.isFinite(v[i])) return 0
    sum += v[i] * v[i]
  }
  return Number.isFinite(sum) ? Math.sqrt(sum) : 0
}

// Symmetric per-vector int8 quantization. Scaling cancels in cosine.
// Base64 avoids materializing JSON arrays of 1024 numbers on D1 reads.
function packVector(v) {
  if (!norm1024(v)) throw Error('invalid embedding')
  let peak = 0
  for (let i=0; i<1024; ++i) peak = Math.max(peak,Math.abs(v[i]))
  const bytes = new Uint8Array(1024)
  let square=0
  for (let i=0; i<1024; ++i) {
    const n=Math.round(v[i] / peak * 127)
    bytes[i] = n
    square+=n*n
  }
  return [bytes.toBase64 ? bytes.toBase64() : btoa(String.fromCharCode(...bytes)),Math.sqrt(square)]
}

function packedCosine(value,query,storedNorm) {
  if (typeof value !== 'string' || value.length!==1368 || !Number.isFinite(storedNorm) || storedNorm<=0) return null
  let bytes
  try {
    bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(value) : Uint8Array.from(atob(value), ch=>ch.charCodeAt(0))
  } catch { return null }
  if (bytes.length!==1024) return null
  const v=new Int8Array(bytes.buffer,bytes.byteOffset,1024)
  let dot=0
  for (let i=0; i<1024; i+=8) {
    dot+=v[i]*query[i]+v[i+1]*query[i+1]+v[i+2]*query[i+2]+v[i+3]*query[i+3]+
      v[i+4]*query[i+4]+v[i+5]*query[i+5]+v[i+6]*query[i+6]+v[i+7]*query[i+7]
  }
  const score=dot/storedNorm
  return Number.isFinite(score) ? Math.round(Math.max(0,Math.min(1,score))*10000)/10000 : null
}

async function sourceRows(db,keys,withData,visit) {
  const all = [...keys.keys()]
  // Keyset inputs come only from the public feed. Shard reads so no single
  // result contains more than 512 compressed vectors (~700 KiB).
  for (let i=0;i<all.length;i+=512) {
    const sql = withData ?
      'SELECT term,vec,norm FROM kc_bge_m3_v1 WHERE term IN (SELECT value FROM json_each(?))' :
      'SELECT term FROM kc_bge_m3_v1 WHERE term IN (SELECT value FROM json_each(?)) AND length(vec)=1368 AND norm>0'
    const {results}=await db.prepare(sql).bind(JSON.stringify(all.slice(i,i+512))).all()
    for (const row of results) {
      const ids=keys.get(row.term)
      if (ids) visit(row,ids)
    }
  }
}

// Pack many rows in D1 itself. A no-change tick reads only the short
// dictionaries. Query scoring reads a few pages rather than a row per ad.
// The cache contains no job IDs. At request time, intersect against the
// current eligible feed; never return a score for a removed public ID.
async function refreshPacks(db) {
  await db.batch([
    db.prepare('DELETE FROM kc_bge_pack_v1'),
    db.prepare(`INSERT INTO kc_bge_pack_v1(page, terms, payload)
      SELECT bucket, json_group_array(term), json_group_array(json_array(term,vec,norm))
      FROM (
        SELECT (row_number() OVER (ORDER BY term)-1) / 192 AS bucket, term, vec, norm
        FROM kc_bge_m3_v1 WHERE length(vec)=1368 AND norm>0
      ) GROUP BY bucket`)
  ])
}

async function corpusRows(db,keys,withData,visit) {
  if (!keys.size) return
  const sql = withData ?
    'SELECT payload AS encoded FROM kc_bge_pack_v1 WHERE page>=? ORDER BY page LIMIT 4' :
    'SELECT terms AS encoded FROM kc_bge_pack_v1 WHERE page>=? ORDER BY page LIMIT 4'
  let pages
  // Bound page decoding to roughly 1.3 MiB at a time even after a burst
  // of new terms. All pages come from one D1 batch transaction on refresh.
  const read = offset => db.prepare(sql).bind(offset).all()
  try { pages = (await read(0)).results }
  catch(e) {
    // During a rolling upgrade the first scheduled invocation may not
    // have migrated the database yet.
    if (!/no such table/i.test(String(e.message))) throw e
    return sourceRows(db,keys,withData,visit)
  }
  if (!pages.length && withData) return sourceRows(db,keys,withData,visit)
  for (let offset=4;;offset+=4) {
    for (const {encoded} of pages) {
      for (const item of JSON.parse(encoded)) {
        const term=withData ? item[0] : item
        const ids=keys.get(term)
        if (ids) visit(withData ? {term,vec:item[1],norm:item[2]} : {term},ids)
      }
    }
    if (pages.length<4) break
    pages=(await read(offset)).results
  }
}

async function buildCorpus(env) {
  if (!corpusAvailable(env)) return
  const db = env.KC_INDEX
  await db.prepare('CREATE TABLE IF NOT EXISTS kc_bge_m3_v1(term TEXT PRIMARY KEY, vec TEXT NOT NULL, norm REAL NOT NULL, created INTEGER NOT NULL) WITHOUT ROWID').run()
  await db.prepare('CREATE TABLE IF NOT EXISTS kc_bge_pack_v1(page INTEGER PRIMARY KEY, terms TEXT NOT NULL, payload TEXT NOT NULL)').run()
  const {keys}=corpusTexts(publicData(await readFeed(env,'jobs')).jobs)
  if (!keys.size) return
  // Keep through temporary upstream gaps. Drop unused keys after seven days.
  const day = Math.floor(Date.now()/86400000)
  let changed=false
  if (new Date().getUTCHours() === 0 && new Date().getUTCMinutes() < 30) {
    const active = JSON.stringify([...keys.keys()])
    if (active.length < 400000) {
      const removed=await db.prepare('DELETE FROM kc_bge_m3_v1 WHERE created < ? AND term NOT IN (SELECT value FROM json_each(?))').bind(day-7,active).run()
      changed=removed.meta.changes>0
    }
  }
  await corpusRows(db,keys,false,row=>keys.delete(row.term))
  // A prior interrupted refresh may have left complete rows already in
  // the source table. Repack those instead of paying to embed them again.
  if (keys.size) await sourceRows(db,keys,false,row=>{
    changed=true
    keys.delete(row.term)
  })
  // Each tick uses at most 72 embeddings, 9600 bytes total, 3 inference
  // calls. A successful batch commits immediately. No retry loop on quota.
  let budget = 9600
  const pending = []
  for (const term of keys.keys()) {
    const size = enc.encode(term).length
    if (size>budget || pending.length===72) break
    pending.push(term)
    budget-=size
  }
  try {
    for (let i=0;i<pending.length;i+=24) {
      const text=pending.slice(i,i+24)
      const result=await env.AI.run(modelName,{text})
      if (!Array.isArray(result?.data) || result.data.length!==text.length) throw Error('invalid embedding batch')
      const rows = text.map((term,n)=>[term,...packVector(result.data[n])])
      await db.prepare("INSERT OR REPLACE INTO kc_bge_m3_v1(term,vec,norm,created) SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),? FROM json_each(?)")
        .bind(day, JSON.stringify(rows)).run()
      changed=true
    }
  } finally {
    if (changed) await refreshPacks(db)
  }
}

async function indexTick(_event, env) {
  try { await buildCorpus(env) }
  catch {
    // Surface a sanitized failure to scheduled-event monitoring. Retry only
    // on the next scheduled invocation, preserving previously stored batches.
    throw Error('Karchin semantic indexing incomplete')
  }
}

async function corpusStatus(req,env,ctx) {
  if (req.method!=='GET') return respond(null,405,{Allow:'GET'})
  if (corpusAvailable(env)) try {
    const response=await handle(new Request(new URL('/api/jobs',req.url)),{FEED:env.FEED},ctx)
    if (response.ok) {
      const {keys,total}=corpusTexts((await response.json()).jobs)
      let indexed=0
      await corpusRows(env.KC_INDEX,keys,false,(_,ids)=>{indexed+=ids.length})
      return json({ok:true,total,indexed,pending:total-indexed},true)
    }
  } catch {}
  return respond('{"ok":false,"reason":"unavailable"}',503,{'Content-Type':'application/json','Cache-Control':'no-store'})
}

async function rankCorpus(env,records,query,reply,reject,cancelled) {
  const {keys,total}=corpusTexts(records)
  if (!keys.size) return reject(409,'indexing')
  const result=await env.AI.run(modelName,{text:[query]})
  if (cancelled()) return reject(504,'timeout')
  const vector=result?.data?.[0], norm=norm1024(vector)
  if (result?.data?.length!==1 || !norm) return reject(503,'unavailable')
  const unit=new Float64Array(1024)
  for(let i=0;i<1024;i++) unit[i]=vector[i]/norm
  const scores=[]
  await corpusRows(env.KC_INDEX,keys,true,(row,ids)=>{
    keys.delete(row.term)
    const similarity=packedCosine(row.vec,unit,row.norm)
    if (similarity!==null) for (const id of ids) scores.push({id,similarity})
  })
  if (!scores.length) return reject(409,'indexing')
  return reply(200,{ok:true,total,indexed:scores.length,pending:total-scores.length,scores})
}

async function handleSemantic(req, env, ctx, discover=false) {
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
    const query = discover ? validateDiscovery(input) : semanticDictionary.query(input)
    if (!query) return reject(400,'invalid')
    if ((discover || input.scope === 'all') && !corpusAvailable(env)) return reject(503,'unavailable')
    if (expired || req.signal.aborted) return reject(504,'timeout')
    // A dedicated approximate per-location guard. The Workers Free account
    // allowance remains the hard stop. No raw address is a limiter key.
    const client = h.get('CF-Connecting-IP') || 'unknown'
    const key = await digest('semantic:' + Math.floor(Date.now()/86400000) + ':' + client)
    const grant = await env.KC_AI_LIMIT.limit({key})
    if (grant?.success !== true) return reject(429,'limited')
    if (expired || req.signal.aborted) return reject(504,'timeout')
    if (discover) return discoverProfile(env,query,reply,reject,()=>expired || req.signal.aborted)
    const response = await handle(new Request(url.origin + '/api/jobs'), {FEED:env.FEED}, ctx)
    if (!response.ok) return reject(503,'unavailable')
    const {jobs: records} = await response.json()
    if (input.scope === 'all') return rankCorpus(env,records,query,reply,reject,()=>expired || req.signal.aborted)
    // Older pages can still submit a one-time bounded list while rolling out.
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
      timer = setTimeout(() => { expired = true; resolve(reject(504,'timeout')) }, 8000)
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

export { handleSemantic, corpusStatus, indexTick }
