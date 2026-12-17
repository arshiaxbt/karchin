import { mkdir, readFile, writeFile } from 'node:fs/promises'

const read = path => readFile(path, 'utf8')
const app = await read('web/index.html')
// The two pure modules also run directly in Node tests via their final export list.
async function inline(path) {
  const source = await read(path)
  if (!/\nexport \{[^}]+\}\s*$/.test(source)) throw new Error('Expected final named exports in ' + path)
  return source.replace(/\nexport \{[^}]+\}\s*$/, '')
}
const matcher = await inline('web/matcher.js')
const slot = '/* KARCHIN_MATCHER */'
const boundary = '/* KARCHIN_ABSORB */'
const [ranking, ingestion] = matcher.split(boundary)
if (!ingestion || app.split(boundary).length !== 2) throw new Error('Missing ingestion slot')
if (app.split(slot).length !== 2 || /<\/script/i.test(matcher)) {
  throw new Error('Check the inline matcher slot and script boundaries')
}

const templates = {
  APP: app.replace(slot, () => ranking).replace(boundary, () => ingestion),
  GATE: await read('web/sign-in.html'),
  ADMIN: await read('web/admin.html')
}
const declarations = Object.entries(templates).map(
  ([key, html]) => 'const ' + key + '=' + JSON.stringify(html) + ';'
)

await mkdir('dist', { recursive: true })
await writeFile('dist/worker.js', [...declarations, await read('workers/public.js')].join('\n'))
const sync = await read('workers/sync.js')
const facts = await inline('workers/facts.js')
const source = sync.replace(/^import \{[^}]+\} from '\.\/facts\.js'/, () => facts)
if (source === sync) throw new Error('Missing facts module import')
await writeFile('dist/sync.js', source)
