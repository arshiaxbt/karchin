import { createServer } from 'node:http'
import site from '../dist/worker.js'
import { sampleFeed } from './fixtures.js'

const origin = 'http://127.0.0.1:8787'
const env = { FEED: { fetch: async () => Response.json(sampleFeed()) } }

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
    const response = await site.fetch(request, env)
    outgoing.writeHead(response.status, Object.fromEntries(response.headers))
    outgoing.end(Buffer.from(await response.arrayBuffer()))
  } catch {
    outgoing.writeHead(500)
    outgoing.end()
  }
}).listen(8787, '127.0.0.1', () => console.log('Synthetic jobs at', origin))
