// Public libraries only. Never seed credentials, CVs, or applicant records.
import { createHash } from 'node:crypto'

export const manifest = [
  ['pdf.min.mjs', 'J/wqBXoA+SpDNK0G4X29clmRKVTp+392QAvMpf0ZCpw='],
  ['pdf.worker.min.mjs', 'G6oYRMicgKWyeXyRbnWrKSVL5G2OnLU8tjZNeq2EvjY=']
]
export const hash = data => createHash('sha256').update(data).digest('base64')

export function seedStatements(asset, bytes) {
  const digest = manifest.find(pair => pair[0] === asset)?.[1]
  if (!digest || hash(bytes) !== digest) throw Error('Unrecognized or corrupted PDF.js asset')
  const statements = []
  const partBytes = 98304
  for (let offset = 0, part = 0; offset < bytes.length; offset += partBytes, part++) {
    // These values are fixed asset names, checked SHA-256 and base64. Split each
    // row across two statements to remain below D1's 100 KB statement cap.
    const payload = bytes.subarray(offset, offset + partBytes).toString('base64')
    const first = payload.slice(0, 65536)
    const rest = payload.slice(first.length)
    statements.push(`INSERT OR REPLACE INTO kc_pdf_assets(asset,digest,part,payload) VALUES('${asset}','${digest}',${part},'${first}');`)
    if (rest) statements.push(`UPDATE kc_pdf_assets SET payload=payload||'${rest}' WHERE asset='${asset}' AND digest='${digest}' AND part=${part};`)
  }
  return statements
}

export function staticAssets(db) {
  const query = db.prepare('SELECT part,payload FROM kc_pdf_assets WHERE asset=? AND digest=? ORDER BY part')
  for (const [asset, digest] of manifest) {
    const rows = query.all(asset, digest)
    const bytes = Buffer.concat(rows.map(row => Buffer.from(row.payload, 'base64')))
    if (!rows.every((row, i) => row.part === i) || hash(bytes) !== digest) {
      throw Error('Missing or corrupt PDF.js seed. Prepare the verified assets first.')
    }
  }
  return {
    prepare(sql) {
      if (!/^SELECT part,\s*payload FROM kc_pdf_assets WHERE asset=\? AND digest=\? ORDER BY part$/i.test(sql)) {
        throw Error('The preview allows reads of the static PDF.js assets only')
      }
      return { bind: (asset, digest) => ({ all: async () => ({ results: query.all(asset, digest) }) }) }
    }
  }
}
