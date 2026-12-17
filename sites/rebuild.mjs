// Karchin reader · standalone rebuild for a registered server-backed Site.
import { copyFile, mkdir } from 'node:fs/promises'
const base = import.meta.url
await mkdir(new URL('./dist/server/', base), { recursive: true })
await copyFile(new URL('./karchin-worker.mjs', base), new URL('./dist/server/index.js', base))
