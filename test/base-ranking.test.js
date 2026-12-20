import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import primary from '../dist/worker.js'
import sites from '../dist/server/index.js'

test('neither build ships browser ranking, sample CV, local analysis or model credentials', async () => {
  for (const file of ['web/ai.js', 'test/ai.test.js']) assert.equal(existsSync(file), false)
  const forbidden = /KARCHIN_AI\b|semanticEngine|createAI\b|aiReason|LanguageModel\b|kc-(?:semantic-toggle|smartwrap|aimodule|aisummary|aistop)|transformers\.js|onnxruntime/
  for (const file of ['dist/worker.js','dist/server/index.js']) {
    assert.equal(forbidden.test(readFileSync(file, 'utf8')), false, file)
  }
  for (const app of [primary, sites]) {
    const response = await app.fetch(new Request('https://preview.example.org/'), {})
    assert.equal(response.status, 200)
    assert.match(response.headers.get('cache-control'), /no-store/)
    const html = await response.text()
    assert.equal(forbidden.test(html), false)
    assert.doesNotMatch(html, /data-kc-semantic="enabled"/)
    assert.doesNotMatch(html, /@cf\/baai\/bge-m3|\.AI\.run\(/)
    assert.doesNotMatch(html, /function (?:parseResumeProfile|rank|roastResume|analyzeProfile)\(|kc-(?:sample|roast-usesample)|GROQ_API_KEY|GEMINI_API_KEY|OPENROUTER_API_KEY/)
    for (const marker of ['function askCloud(', 'kc-file', 'kc-roast-modal', 'kc-go']) {
      assert.ok(html.includes(marker), marker)
    }
  }
})
