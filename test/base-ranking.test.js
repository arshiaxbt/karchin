import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import primary from '../dist/worker.js'
import sites from '../dist/server/index.js'

test('both builds serve the shared rules matcher without additional inference code or controls', async () => {
  for (const file of ['web/ai.js', 'test/ai.test.js']) assert.equal(existsSync(file), false)
  const forbidden = /KARCHIN_AI\b|semanticEngine|createAI\b|aiReason|LanguageModel\b|kc-(?:semantic-toggle|smartwrap|aimodule|aisummary|aistop)|تطبیق معنایی/
  for (const file of ['dist/worker.js','dist/server/index.js']) {
    assert.equal(forbidden.test(readFileSync(file, 'utf8')), false, file)
  }
  for (const app of [primary, sites]) {
    const response = await app.fetch(new Request('https://preview.example.org/'), {})
    assert.equal(response.status, 200)
    assert.match(response.headers.get('cache-control'), /no-store/)
    const html = await response.text()
    assert.equal(forbidden.test(html), false)
    for (const marker of ['function rank(', 'kc-ask', 'kc-dailywrap', 'kc-go']) {
      assert.ok(html.includes(marker), marker)
    }
  }
})
