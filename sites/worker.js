// Karchin reader · deploy this Worker by itself. No secrets or bindings.
const page = /* KARCHIN_PAGE */ ''
const pdfLicense = /* KARCHIN_LICENSE */ ''
const files = new Map(/* KARCHIN_DIGESTS */ [])
const origin = 'https://karchin.arshiaxbt.workers.dev'

const common = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': [
    "default-src 'none'", "base-uri 'none'", "form-action 'none'",
    "style-src 'unsafe-inline'", "script-src 'self' 'unsafe-inline'",
    "worker-src 'self' blob:", "connect-src 'self'", "img-src 'self' data:"
  ].join('; ')
}

async function bounded(response, limit) {
  if (!response.body || Number(response.headers.get('content-length')) > limit) throw Error()
  const chunks = []
  let length = 0
  for await (const part of response.body) {
    length += part.byteLength
    if (length > limit) throw Error()
    chunks.push(part)
  }
  const result = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength }
  return result
}

async function resource(path, isJSON) {
  // The request is built from constants. No browser headers, cookies or query are copied.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)
  try {
    const upstream = await fetch(origin + path, {
      method: 'GET', redirect: 'error', credentials: 'omit', signal: controller.signal,
      headers: { Accept: isJSON ? 'application/json' : 'text/javascript' }
    })
    if (upstream.status !== 200 || upstream.redirected) throw Error()
    if (isJSON) {
      if (!/^application\/json\b/i.test(upstream.headers.get('content-type') || '')) throw Error()
      const bytes = await bounded(upstream, 6 * 1024 * 1024)
      const { jobs } = JSON.parse(new TextDecoder().decode(bytes))
      if (!Array.isArray(jobs)) throw Error()
      return JSON.stringify({ jobs })
    }
    const bytes = await bounded(upstream, 2 * 1024 * 1024)
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    if (btoa(String.fromCharCode(...new Uint8Array(hash))) !== files.get(path)) throw Error()
    return bytes
  } finally { clearTimeout(timer) }
}

export default {
  async fetch(request) {
    const { pathname, search } = new URL(request.url)
    const head = request.method === 'HEAD'
    function reply(body, status = 200, type = 'text/plain', extra = {}) {
      return new Response(head ? null : body, {
        status, headers: { ...common, 'Content-Type': type + '; charset=utf-8', ...extra }
      })
    }
    if (!head && request.method !== 'GET') return reply('', 405, 'text/plain', { Allow: 'GET, HEAD' })
    if (pathname === '/') return reply(page, 200, 'text/html')
    if (search) return reply('', 404)
    if (pathname === '/assets/pdfjs-license.txt') return reply(pdfLicense)
    const jobs = pathname === '/api/jobs'
    if (!jobs && !files.has(pathname)) return reply('', 404)
    try {
      const bytes = await resource(jobs ? '/api/jobs' : pathname, jobs)
      return jobs ? reply(bytes, 200, 'application/json') :
        reply(bytes, 200, 'text/javascript', { 'Cache-Control': 'public, max-age=3600' })
    } catch {
      return reply('Public data unavailable', 503)
    }
  }
}
