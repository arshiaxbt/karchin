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
frontend developer|فرانت اند|توسعه دهنده فرانت اند
backend developer|بک اند|توسعه دهنده بک اند|بک اند دولوپر
full stack|فول استک
android|اندروید
devops|دواپس|دوآپس|دو اپس
qa|تست نرم افزار|تضمین کیفیت نرم افزار
scrum master|اسکرام
ux designer|طراح تجربه کاربری|تجربه کاربری
ui designer|رابط کاربری
human resources|منابع انسانی|سرمایه انسانی
recruiter|جذب و استخدام|کارشناس جذب
content writer|تولید محتوای متنی|محتوا
seo|سئو
social media|شبکه های اجتماعی|سوشال مدیا|ادمین اینستاگرام
salesperson|فروشنده|فروش
telephone sales|فروش تلفنی
customer support|پشتیبانی مشتریان|پشتیبان مشتریان|کارشناس پشتیبانی
marketing|بازاریابی|مارکتینگ
growth marketing|بازاریابی رشد
performance marketing|پرفورمنس مارکتینگ
logistics|لجستیک|زنجیره تامین|زنجیره تأمین
cybersecurity|امنیت سایبری|امنیت اطلاعات
technical support|پشتیبانی فنی|پشتیبان فنی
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
  return {query, posting, publicTerms, discoveryRole, skillLabel:value=>canonicalSkillIndex.get(clean(value)), knownSkill:label=>skills.has(label)}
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
    ++total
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

function packedCosine(value,units,storedNorm) {
  if (typeof value !== 'string' || value.length!==1368 || !Number.isFinite(storedNorm) || storedNorm<=0) return null
  let bytes
  try {
    bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(value) : Uint8Array.from(atob(value), ch=>ch.charCodeAt(0))
  } catch { return null }
  if (bytes.length!==1024) return null
  const v=new Int8Array(bytes.buffer,bytes.byteOffset,1024)
  // Decode each job once. A secondary profession must be able to win even
  // when its embedding points in a different direction from the headline.
  let best=-Infinity,topic=0
  for(let n=0;n<units.length;n++){
    const query=units[n]
    let dot=0
    for (let i=0; i<1024; i+=8) {
      dot+=v[i]*query[i]+v[i+1]*query[i+1]+v[i+2]*query[i+2]+v[i+3]*query[i+3]+
        v[i+4]*query[i+4]+v[i+5]*query[i+5]+v[i+6]*query[i+6]+v[i+7]*query[i+7]
    }
    if(dot>best){best=dot;topic=n}
  }
  const score=best/storedNorm
  if(!Number.isFinite(score))return null
  return {similarity:Math.round(Math.max(0,Math.min(1,score))*10000)/10000,topic}
}

async function sourceRows(db,keys,withData,visit) {
  const all = [...keys.keys()]
  const size=withData?512:1024
  // Keyset inputs come only from the public feed. Shard reads so no single
  // result contains more than 512 compressed vectors (~700 KiB).
  for (let i=0;i<all.length;i+=size) {
    const sql = withData ?
      'SELECT term,vec,norm FROM kc_bge_m3_v1 WHERE term IN (SELECT value FROM json_each(?))' :
      'SELECT term FROM kc_bge_m3_v1 WHERE term IN (SELECT value FROM json_each(?)) AND length(vec)=1368 AND norm>0'
    const {results}=await db.prepare(sql).bind(JSON.stringify(all.slice(i,i+size))).all()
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
// A scheduler can still be finishing when the next one starts. Claim the
// generation read before scanning the packs in the SAME transaction as each
// write. A stale writer violates the NOT NULL constraint and rolls back;
// the next tick resumes from the successful worker's durable rows.
function claimIndex(db,state,swept=state.swept) {
  return db.prepare('UPDATE kc_bge_state_v1 SET generation=CASE WHEN generation=? THEN generation+1 END, swept=? WHERE id=1')
    .bind(state.generation,swept)
}

// Ordinary updates touch one partially filled page and at most one new
// page. Both arrays come from the same primary-key lookups. Never transfer
// an old packed vector page through the Worker just to extend it.
async function appendTerms(db,state,terms,rows,day) {
  const ops=[claimIndex(db,state)]
  if (rows) {
    ops.push(db.prepare("INSERT OR REPLACE INTO kc_bge_m3_v1(term,vec,norm,created) SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),? FROM json_each(?)")
      .bind(day, JSON.stringify(rows)))
  }
  for (let i=0;i<terms.length;) {
    const n=state.count+i
    const part=terms.slice(i,i+192-(n%192))
    ops.push(db.prepare(`INSERT INTO kc_bge_pack_v1(page,terms,payload)
      SELECT ?,json_group_array(j.term),json_group_array(json_array(j.term,j.vec,j.norm))
      FROM json_each(?) AS a CROSS JOIN kc_bge_m3_v1 AS j WHERE j.term=a.value
      ON CONFLICT(page) DO UPDATE SET
        terms=substr(terms,1,length(terms)-1)||','||substr(excluded.terms,2),
        payload=substr(payload,1,length(payload)-1)||','||substr(excluded.payload,2)`)
      .bind(Math.floor(n/192),JSON.stringify(part)))
    i+=part.length
  }
  await db.batch(ops)
  state.count+=terms.length
  state.generation++
}

// Once per UTC day (and on migration or repair), compact only eligible
// terms. The durable table keeps older terms for seven days so a returning
// posting can be restored by key without another model call.
async function refreshPacks(db,state,active,day) {
  const parts=[]
  for (let i=0;i<active.length;i+=1200) parts.push(JSON.stringify(active.slice(i,i+1200)))
  // Bind each JSON array separately below SQLite's string size limit. D1
  // restricts compound SELECTs, so use VALUES for the list of arrays.
  const source='WITH slices(items) AS (VALUES '+parts.map(()=>'(?)').join(',')+'), active(term) AS (SELECT a.value FROM slices CROSS JOIN json_each(slices.items) a) '
  const ops=[claimIndex(db,state,day)]
  if (state.swept!==day) {
    ops.push(db.prepare(source+'DELETE FROM kc_bge_m3_v1 WHERE created < ? AND term NOT IN (SELECT term FROM active)').bind(...parts,day-7))
  }
  ops.push(db.prepare('DELETE FROM kc_bge_pack_v1'),
    db.prepare(source+`INSERT INTO kc_bge_pack_v1(page, terms, payload)
      SELECT bucket, json_group_array(term), json_group_array(json_array(term,vec,norm))
      FROM (
        SELECT (row_number() OVER (ORDER BY term)-1) / 192 AS bucket, j.term AS term, j.vec, j.norm
        FROM kc_bge_m3_v1 j WHERE j.term IN (SELECT term FROM active) AND length(j.vec)=1368 AND j.norm>0
      ) GROUP BY bucket`).bind(...parts))
  await db.batch(ops)
  state.swept=day
  state.generation++
}

async function corpusRows(db,keys,withData,visit,state) {
  if (!keys.size) return
  const size=withData?4:32
  const sql = withData ?
    'SELECT payload AS encoded FROM kc_bge_pack_v1 WHERE page>=? ORDER BY page LIMIT 4' :
    'SELECT page,terms AS encoded FROM kc_bge_pack_v1 WHERE page>=? ORDER BY page LIMIT 32'
  let pages
  // Bound page decoding to roughly 1.3 MiB at a time even after a burst
  // of new terms. All pages come from one D1 batch transaction on refresh.
  const read = offset => db.prepare(sql).bind(offset).all()
  try { pages = (await read(0)).results }
  catch(e) {
    // During a rolling upgrade the first scheduled invocation may not
    // have migrated the database yet.
    if (!/no such table/i.test(String(e.message))) throw e
    if (state) { state.missingTable = true; return }
    return sourceRows(db,keys,withData,visit)
  }
  if (!pages.length && withData) return sourceRows(db,keys,withData,visit)
  for (let offset=size;;offset+=size) {
    for (const {page,encoded} of pages) {
      const items=JSON.parse(encoded)
      if (state) {
        if (page*192!==state.count || !items.length || items.length>192) state.repair=true
        state.count+=items.length
      }
      for (const item of items) {
        const term=withData ? item[0] : item
        const ids=keys.get(term)
        if (ids) visit(withData ? {term,vec:item[1],norm:item[2]} : {term},ids)
      }
    }
    if (pages.length<size) break
    pages=(await read(offset)).results
  }
}

const semanticTablesReady = new WeakSet()
async function ensureSemanticTables(db) {
  if (semanticTablesReady.has(db)) return
  await db.prepare('CREATE TABLE IF NOT EXISTS kc_bge_m3_v1(term TEXT PRIMARY KEY, vec TEXT NOT NULL, norm REAL NOT NULL, created INTEGER NOT NULL) WITHOUT ROWID').run()
  await db.prepare('CREATE TABLE IF NOT EXISTS kc_bge_pack_v1(page INTEGER PRIMARY KEY, terms TEXT NOT NULL, payload TEXT NOT NULL)').run()
  await db.prepare('CREATE TABLE IF NOT EXISTS kc_bge_state_v1(id INTEGER PRIMARY KEY, generation INTEGER NOT NULL, swept INTEGER NOT NULL)').run()
  await db.prepare('INSERT OR IGNORE INTO kc_bge_state_v1 VALUES(1,0,0)').run()
  semanticTablesReady.add(db)
}

let lastTickCorpus = null
async function loadPublicJobs(env) {
  const data = publicData(await readFeed(env, 'jobs'))
  return Array.isArray(data?.jobs) ? data.jobs : []
}

async function buildCorpus(env) {
  lastTickCorpus = null
  if (!corpusAvailable(env)) return
  const db = env.KC_INDEX
  await ensureSemanticTables(db)
  let results
  try {
    ({results}=await db.prepare('SELECT generation,swept FROM kc_bge_state_v1 WHERE id=1').all())
  } catch(e) {
    if (!/no such table/i.test(String(e.message))) throw e
    semanticTablesReady.delete(db)
    await ensureSemanticTables(db)
    ;({results}=await db.prepare('SELECT generation,swept FROM kc_bge_state_v1 WHERE id=1').all())
  }
  const state={...results[0],count:0}
  const jobs = await loadPublicJobs(env)
  await saveJobsSnapshot(db,jobs).catch(()=>console.warn("Public jobs snapshot unavailable"))
  const {keys, total} = corpusTexts(jobs)
  const snapshotEntries = Array.from(keys.entries(), ([t, ids]) => [t, [...ids]])
  if (!keys.size) {
    lastTickCorpus = { feedRef: env.FEED, feedFetch: env.FEED?.fetch, dbRef: db, packTerms: 0, at: Date.now(), total, entries: snapshotEntries }
    return
  }
  const day = Math.floor(Date.now()/86400000)
  const active=[...keys.keys()]
  const returning=[]
  await corpusRows(db,keys,false,row=>keys.delete(row.term),state)
  if (state.missingTable) {
    state.missingTable=false
    semanticTablesReady.delete(db)
    await ensureSemanticTables(db)
    await corpusRows(db,keys,false,row=>keys.delete(row.term),state)
  }
  if (keys.size) await sourceRows(db,keys,false,row=>{
    returning.push(row.term)
    keys.delete(row.term)
  })
  // Avoid repeated compaction when the active set itself exceeds 96 pages.
  if (state.swept!==day || state.repair || returning.length>192 ||
      state.count>Math.max(96*192,active.length+8*192)) {
    await refreshPacks(db,state,active,day)
    state.count=active.length-keys.size
  } else if (returning.length) {
    await appendTerms(db,state,returning,null,day)
  }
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
  for (let i=0;i<pending.length;i+=24) {
    const text=pending.slice(i,i+24)
    const result=await env.AI.run(modelName,{text})
    if (!Array.isArray(result?.data) || result.data.length!==text.length) throw Error('invalid embedding batch')
    const rows = text.map((term,n)=>[term,...packVector(result.data[n])])
    await appendTerms(db,state,text,rows,day)
  }
  lastTickCorpus = { feedRef: env.FEED, feedFetch: env.FEED?.fetch, dbRef: db, packTerms: state.count, at: Date.now(), total, entries: snapshotEntries }
}

async function indexTick(_event, env) {
  try { await buildCorpus(env) }
  catch {
    lastTickCorpus = null
    // Surface a sanitized failure to scheduled-event monitoring. Retry only
    // on the next scheduled invocation, preserving previously stored batches.
    throw Error('Karchin semantic indexing incomplete')
  }
}

async function corpusStatus(req,env,ctx) {
  if (req.method!=='GET') return respond(null,405,{Allow:'GET'})
  if (corpusAvailable(env)) try {
    const snap = lastTickCorpus
    if (snap && snap.feedRef === env.FEED && snap.feedFetch === env.FEED.fetch &&
        snap.dbRef === env.KC_INDEX && Date.now() - snap.at < 5000) {
      const keys = new Map(snap.entries.map(([t, ids]) => [t, [...ids]]))
      const total = snap.total
      let indexed = 0
      const scanState = { count: 0, repair: false }
      await corpusRows(env.KC_INDEX, keys, false, (row, ids) => {
        keys.delete(row.term)
        indexed += ids.length
      }, scanState)
      if (!scanState.missingTable && !scanState.repair && scanState.count === snap.packTerms) {
        return json({ok:true,total,indexed,pending:total-indexed},true)
      }
      lastTickCorpus = null
    }
    const {keys,total}=corpusTexts(await loadPublicJobs(env))
    let indexed=0
    // A daily compaction can move a term across a page boundary between
    // reads. Count the same current posting only once, as in rankCorpus.
    await corpusRows(env.KC_INDEX,keys,false,(row,ids)=>{
      keys.delete(row.term)
      indexed+=ids.length
    })
    return json({ok:true,total,indexed,pending:total-indexed},true)
  } catch {}
  return respond('{"ok":false,"reason":"unavailable"}',503,{'Content-Type':'application/json','Cache-Control':'no-store'})
}

async function rankCorpus(env,records,query,reply,reject,cancelled) {
  const {keys,total}=corpusTexts(records)
  if (!keys.size) return reject(409,'indexing')
  // Only résumé searches use multiple queries and fill index lag. The
  // public semantic endpoint keeps its single-query, read-only contract.
  const resume=Array.isArray(query)
  const text=resume?query:[query]
  const result=await env.AI.run(modelName,{text})
  if (cancelled()) return reject(504,'timeout')
  if(!text.length||result?.data?.length!==text.length)return reject(503,'unavailable')
  const units=[]
  for(const vector of result.data){
    const norm=norm1024(vector)
    if(!norm)return reject(503,'unavailable')
    units.push(Float64Array.from(vector,v=>v/norm))
  }
  const scores=[]
  function visit(row,ids) {
    const best=packedCosine(row.vec,units,row.norm)
    if(!best)return
    keys.delete(row.term)
    for (const id of ids) scores.push(resume?{id,...best}:{id,similarity:best.similarity})
  }
  await corpusRows(env.KC_INDEX,keys,true,visit)
  if(resume&&keys.size&&!cancelled()){
    // The board can change between scheduled ticks. Use existing unpacked
    // vectors first, then embed new public titles in memory. Never write
    // private queries, results or any request-time data into the index.
    try{
      await sourceRows(env.KC_INDEX,keys,true,visit)
      const pending=[...keys.keys()],until=Date.now()+6000
      for(let i=0;i<pending.length&&!cancelled()&&Date.now()<until;i+=24){
        const batch=pending.slice(i,i+24)
        const extra=await env.AI.run(modelName,{text:batch})
        if(extra?.data?.length!==batch.length)break
        for(const [k,term] of batch.entries()){
          const [vec,norm]=packVector(extra.data[k])
          visit({term,vec,norm},keys.get(term))
        }
      }
    }catch{} // Keep scored rows and report actual coverage on quota errors.
  }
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
    lastTickCorpus = null
    const records = await loadPublicJobs(env)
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
