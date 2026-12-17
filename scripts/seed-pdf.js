import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { manifest, seedStatements, staticAssets } from './pdf-assets.js'

const statements = [await readFile('migrations/owner_db/0002_pdf_assets.sql', 'utf8')]
for (const [asset] of manifest) {
  const bytes = await readFile('node_modules/pdfjs-dist/build/' + asset)
  statements.push(...seedStatements(asset, bytes))
}
const sql = statements.join('\n') + '\n'
const db = new DatabaseSync(':memory:')
try {
  db.exec(sql)
  // Replaying a completed or interrupted seed must reconstruct the same bytes.
  db.exec(sql)
  staticAssets(db)
  const row = db.prepare('SELECT COUNT(*) AS n FROM kc_pdf_assets LIMIT 1').get()
  db.exec('DELETE FROM kc_pdf_assets WHERE part=0')
  let detected = false
  try { staticAssets(db) } catch { detected = true }
  if (!detected) throw Error('Incomplete PDF.js assets should have been rejected')
  console.log('Verified two pinned modules, replay and missing-row detection (' + row.n + ' chunks)')
} finally {
  db.close()
}
await mkdir('dist', { recursive: true })
await writeFile('dist/pdf-assets.sql', sql)
