import { createServer } from 'node:http'
import site from '../dist/worker.js'
import { cloudFixture } from './cloud-fixture.js'
import { sampleFeed } from './fixtures.js'

import { existsSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { staticAssets } from './pdf-assets.js'

let assetDB
if (existsSync('dist/pdf-assets.sql')) {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('dist/pdf-assets.sql', 'utf8'))
  assetDB = staticAssets(db)
}
if (process.env.KARCHIN_OFFLINE === '1') {
  if (!assetDB) throw Error('Prepare PDF.js before testing offline')
  globalThis.fetch = async () => { throw Error('No outbound fetch in offline preview') }
}

const origin = 'http://127.0.0.1:8787'
const env = { ...(process.env.KARCHIN_CLOUD_TEST==='1'?cloudFixture():{}), FEED: { fetch: async () => Response.json(sampleFeed()) } }

createServer(async (incoming, outgoing) => {
  try {
    const options = { method: incoming.method, headers: incoming.headers }
    if (incoming.method === 'POST') {
      const chunks = []
      let size = 0
      for await (const chunk of incoming) {
        size += chunk.length
        if (size > 65536) {
          outgoing.writeHead(413)
          outgoing.end()
          return
        }
        chunks.push(chunk)
      }
      options.body = Buffer.concat(chunks)
    }
    const request = new Request(origin + incoming.url, options)
    const isModule = assetDB && new URL(request.url).pathname.startsWith('/assets/pdf')
    const response = await site.fetch(request, isModule ? { ...env, OWNER_DB: assetDB } : env)
    outgoing.writeHead(response.status, Object.fromEntries(response.headers))
    outgoing.end(Buffer.from(await response.arrayBuffer()))
  } catch {
    outgoing.writeHead(500)
    outgoing.end()
  }
}).listen(8787, '127.0.0.1', () => console.log('Synthetic jobs at', origin))
