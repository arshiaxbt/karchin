// Public metadata only. The caller checks source status, robots and response size.
// Never follow an upstream destination URL, fetch profiles or mirror free-form text.
async function marketExtra(source, { request, page = 1 }) {
  if (!Number.isInteger(page) || page < 1 || page > 5) throw Error('market_page')
  const suffix = page > 1 ? '&page=' + page : ''
  const rows = new Map()
  function label(value, limit = 150) {
    if (typeof value !== 'string' || value.length > limit) return ''
    const plain = value.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g,' ').trim()
    if (/[<>@]|(?:https?:|www\.|t\.me\/)|(?:[0-9۰-۹٠-٩][ ()\-\.]*){8}/i.test(plain)) return ''
    return plain
  }
  function date(value) {
    if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d(?:T[\d:.]+(?:Z|[+-]\d\d:\d\d))?$/.test(value)) return null
    const ms = Date.parse(value)
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null
  }
  function names(items, select) {
    if (!Array.isArray(items)) return []
    return [...new Set(items.slice(0,40).map(x => label(select(x),65)).filter(Boolean))].slice(0,20)
  }
  if (source === 'quera') {
    const html = await request('https://quera.org/magnet/jobs?order=new' + suffix, {text:true})
    const meta = /<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script\s*>/i.exec(html)
    if (!meta) throw Error('market_structure')
    const jobs = JSON.parse(meta[1])?.props?.pageProps?.jobs?.edges
    if (!Array.isArray(jobs)) throw Error('market_structure')
    for (const edge of jobs.slice(0,40)) {
      const job = edge?.node
      const id = job?.pk
      if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{2,64}$/.test(id) || job.open === false) continue
      const title = label(job.title), company = label(job.company?.name)
      if (!title || !company) continue
      rows.set(id, {
        title, company, city: label(job.city?.name,80),
        url: 'https://quera.org/magnet/jobs/' + id,
        posted: date(job.publish_time),
        ...(job.offers_remote === true ? {mode:'remote'} : {}),
        skills: names(job.jobtechnology_set, x => x?.technology?.name)
      })
    }
  } else if (source === 'karlancer') {
    const payload = await request('https://www.karlancer.com/api/publics/search/projects?order=newest' + suffix)
    const projects = payload?.data?.data
    if (!Array.isArray(projects)) throw Error('market_structure')
    for (const job of projects.slice(0,50)) {
      const title = label(job?.title)
      if (!title || job.is_expired || typeof job.url !== 'string' || job.url.length > 1500) continue
      let slug
      try { slug = decodeURIComponent(job.url) } catch { continue }
      const match = /^[\p{L}\p{N}\p{M}._\u200c-]{1,230}-([a-z0-9]{6,40})$/iu.exec(slug)
      if (!match || !label(slug,275)) continue
      rows.set(match[1], {
        title, company: '', city: label(job.city,80),
        url: 'https://www.karlancer.com/projects/' + encodeURIComponent(slug),
        posted: date(job.published_at), expires: date(job.hire_deadline),
        ...(job.is_onsite === true ? {mode:'onsite'} : {}),
        skills: names(job.skills, x => x?.name)
      })
    }
  } else throw Error('market_source')
  return [...rows.values()]
}

export { marketExtra }
