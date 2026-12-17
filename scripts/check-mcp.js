// Official TypeScript SDK, stateless Streamable HTTP, signed-out public tools only.
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const endpoint = new URL('https://karchin.arshiaxbt.workers.dev/mcp')
const transport = new StreamableHTTPClientTransport(endpoint, {
  fetch: async (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
    assert.ok(url.href === endpoint.href)
    const headers = new Headers(init?.headers)
    assert.ok(!headers.has('authorization') && !headers.has('cookie'))
    const response = await fetch(input, { ...init, credentials: 'omit', redirect: 'error' })
    assert.equal(response.headers.has('set-cookie'), false)
    return response
  }
})
const client = new Client({ name: 'karchin-ci', version: '1.0.0' })

async function invoke(name, args) {
  const result = await client.callTool({ name, arguments: args })
  assert.ok(!result.isError && result.content?.[0]?.type === 'text')
  assert.ok(result.structuredContent && typeof result.structuredContent === 'object')
  console.log('Verified SDK read-only call', name)
  return result.structuredContent
}

async function check() {
  await client.connect(transport)
  assert.ok(client.getServerCapabilities()?.tools)
  const { tools } = await client.listTools()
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
}

// Response payloads may include arbitrary third-party text. Keep them out of CI logs.
try {
  await check()
} catch (error) {
  console.error('Public MCP SDK verification failed', error.name, error.code ?? '')
  process.exitCode = 1
} finally {
  await client.close()
}
