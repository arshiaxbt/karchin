// Run after scripts/build.js from the Karchin repository root.
import { lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import app from '../dist/worker.js'
import { manifest } from '../scripts/pdf-assets.js'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const read = path => readFile(join(root, path), 'utf8')
const flags = new Map()
for (let i = 2; i < process.argv.length; i += 2) {
  const option = process.argv[i], value = process.argv[i + 1]
  if (!['--project-id', '--target'].includes(option) || flags.has(option) || !value || value.startsWith('--')) {
    throw Error('Expected --target <dedicated site directory> and optional --project-id <site id>')
  }
  flags.set(option, value)
}
if (flags.has('--project-id') && !flags.has('--target')) throw Error('Provide a separate --target directory for the Site')
const response = await app.fetch(new Request('https://preview.example.org/'), {})
if (!response.ok) throw Error('Cannot read the public page from the assembled Worker')
const page = (await response.text())
  .replace('<div class="kc-intake" id="kc-intake">','<a class="action" href="https://karchin.arshiaxbt.workers.dev/" rel="noopener noreferrer">تحلیل رزومه در کارچین</a> <a class="browse-link" href="/results">همهٔ آگهی‌ها</a><div class="kc-intake" id="kc-intake" hidden>')
  .replace("function openRoastModal(targetJob=null,trigger=null){", "function openRoastModal(targetJob=null,trigger=null){location.assign('https://karchin.arshiaxbt.workers.dev/review');return;")
  .replace(/<html\b/i, '<html data-kc-sites="true"')
  .replace(/@import\s+url\(['"]https:\/\/fonts\.googleapis\.com[^)]+\);?/gi, '')
  .replace(/<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/gi, '')
  .replaceAll('href="/mcp-guide"', 'href="https://karchin.arshiaxbt.workers.dev/mcp-guide" rel="noopener noreferrer"')
  .replaceAll('href="/pricing"', 'href="https://karchin.arshiaxbt.workers.dev/pricing" rel="noopener noreferrer"')
if (!page.includes('data-kc-sites="true"') || !page.includes('id="kc-start"') ||
    /data-kc-(?:linkedin|semantic|discover)="enabled"|__Host-karchin-admin|KC_SESSION_KEY|OWNER_DB/.test(page)) {
  throw Error('Expected a standalone public page with the profile and cloud matching gateways disabled')
}
const license = await read('docs/licenses/pdfjs.txt')
const fontLicense = await read('docs/licenses/vazirmatn-ofl.txt')
const fontB64 = (await readFile(join(root, 'web/assets/vazirmatn.woff2'))).toString('base64')
const digests = manifest.map(([name, hash]) => ['/assets/' + name, hash])
let code = await read('sites/worker.js')
for (const [marker, value] of [
  ["/* KARCHIN_PAGE */ ''", page], ["/* KARCHIN_LICENSE */ ''", license],
  ["/* KARCHIN_FONT_LICENSE */ ''", fontLicense], ["/* KARCHIN_FONT_B64 */ ''", fontB64],
  ['/* KARCHIN_DIGESTS */ []', digests]
]) {
  if (code.split(marker).length !== 2) throw Error('Missing or duplicate reader slot')
  code = code.replace(marker, () => JSON.stringify(value))
}

async function info(path) {
  try { return await lstat(path) }
  catch (e) { if (e.code !== 'ENOENT') throw e }
}
async function directory(path) {
  const stats = await info(path)
  if (!stats) await mkdir(path)
  else if (!stats.isDirectory()) throw Error('Expected a directory, not a link or file')
}
async function generated(path, content) {
  const stats = await info(path)
  if (stats && (!stats.isFile() || stats.nlink !== 1 || !(await readFile(path, 'utf8')).startsWith('// Karchin reader ·'))) {
    throw Error('Refusing to replace unrelated Site files')
  }
  await writeFile(path, content, { flag: stats ? 'w' : 'wx' })
}

const local = join(root, 'dist', 'server')
await directory(local)
await generated(join(local, 'index.js'), code)
console.log('Built the standalone Sites Worker in dist/server/index.js')
if (flags.has('--target')) {
  const target = resolve(flags.get('--target'))
  const inside = (base, child) => {
    const path = relative(base, child)
    return path === '' || (path !== '..' && !path.startsWith('..' + sep))
  }
  if (inside(root, target)) throw Error('The Site must live outside the public checkout')
  await directory(target)
  const dest = await realpath(target)
  if (inside(await realpath(root), dest)) throw Error('Choose a dedicated external Site directory')
  const config = join(dest, '.openai')
  const file = join(config, 'hosting.json')
  await directory(config)
  const id = flags.get('--project-id')
  const stats = await info(file)
  if (!stats) {
    if (!id || !/^[A-Za-z0-9_-]{1,160}$/.test(id)) throw Error('A registered Site ID is required for a new manifest')
    await writeFile(file, JSON.stringify({ project_id: id }, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  } else {
    if (!stats.isFile()) throw Error('Expected an ordinary hosting manifest')
    const current = JSON.parse(await readFile(file, 'utf8'))
    if (typeof current.project_id !== 'string' || !current.project_id || 'static' in current ||
        (id && current.project_id !== id)) throw Error('Expected a matching server-backed Site manifest')
  }
  await directory(join(dest, 'dist'))
  await directory(join(dest, 'dist', 'server'))
  await generated(join(dest, 'karchin-worker.mjs'), code)
  await generated(join(dest, 'build-karchin.mjs'), await read('sites/rebuild.mjs'))
  await generated(join(dest, 'dist', 'server', 'index.js'), code)
  console.log('Standalone source and output ready in the separate Site directory')
}
