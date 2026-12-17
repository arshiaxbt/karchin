// Explicit read-only check of the deployed transport. Never print or persist results.
import assert from 'node:assert/strict'

const endpoint = 'https://karchin.arshiaxbt.workers.dev/mcp'
const protocolVersion = '2025-11-25'
let seq = 0

async function send(method, params, notification = false) {
  const message = { jsonrpc: '2.0', method, params }
  if (!notification) message.id = ++seq
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }
  if (method !== 'initialize') headers['MCP-Protocol-Version'] = protocolVersion
  const response = await fetch(endpoint, {
    method: 'POST', body: JSON.stringify(message), headers,
    redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(20000)
  })
  assert.equal(response.headers.has('set-cookie'), false)
  if (notification) {
    assert.equal(response.status, 202)
    return
  }
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.ok(body.id === message.id && body.jsonrpc === '2.0')
  assert.ok(!body.error && body.result && !body.result.isError, 'Unexpected MCP error for ' + method)
  return body.result
}

async function invoke(name, args) {
  const result = await send('tools/call', { name, arguments: args })
  assert.ok(result.content?.[0]?.type === 'text')
  assert.ok(result.structuredContent && typeof result.structuredContent === 'object')
  console.log('Received read-only MCP response for ' + name)
  return result.structuredContent
}

const server = await send('initialize', {
  clientInfo: { name: 'karchin-ci', version: '1.0' }, protocolVersion, capabilities: {}
})
assert.ok(server.protocolVersion === protocolVersion && server.capabilities.tools)
await send('notifications/initialized', {}, true)
const { tools } = await send('tools/list', {})
assert.ok(tools.length === 5 && tools.every(t => t.annotations?.readOnlyHint === true))
const page = await invoke('search_jobs', { limit: 1 })
assert.ok(page.jobs?.length === 1, 'At least one public listing is needed for details')
const id = page.jobs[0].id
assert.ok(/^kc_[a-f0-9]{16}$/.test(id))
const { job } = await invoke('get_job', { id })
assert.ok(job.id === id && job.url === page.jobs[0].url)
const matches = await invoke('match_jobs', { role: 'Data Analyst', skills: ['SQL'], limit: 2 })
assert.ok(Array.isArray(matches.jobs) && matches.jobs.length <= 2)
const { results } = await invoke('search', { query: 'فروش' })
assert.ok(Array.isArray(results))
const ref = results[0] || page.jobs[0]
assert.ok(/^kc_[a-f0-9]{16}$/.test(ref.id))
const item = await invoke('fetch', { id: ref.id })
assert.ok(item.id === ref.id && item.url === ref.url && typeof item.text === 'string')
console.log('Five public tools checked without credentials, CV or write operations')
