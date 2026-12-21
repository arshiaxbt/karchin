import { mkdir, readFile, writeFile } from 'node:fs/promises'

const read = path => readFile(path, 'utf8')
const footerLinks = (await read('web/footer-links.html')).trim()
const withFooter = html => html.replace('<!-- KARCHIN_FOOTER_LINKS -->', () => footerLinks)
const pageStyles = await read('web/folio-pages.css')
const page = async name => withFooter(await read('web/' + name + '.html')).replace('/* KARCHIN_FOLIO_PAGES */', () => pageStyles)
let app = withFooter(await read('web/index.html'))
  .replace('/* KARCHIN_FOLIO_CSS */', await read('web/folio.css'))
  .replace('/* KARCHIN_SUITE_CSS */', await read('web/folio-suite.css'))
  .replace('/* KARCHIN_MENU_CSS */', await read('web/menus.css'))
  .replace('/* KARCHIN_CHECKUP_CSS */', await read('web/checkup.css'))
  .replace('/* KARCHIN_MENUS */', await read('web/menus.js'))
  .replace('/* KARCHIN_NAVIGATION */', await read('web/navigation.js'))
// Reuse the app's header artwork and labels on public documents. The app opens
// views in place, while standalone pages need real links into those views.
const mast = app.match(/<header\b[^>]*\bid="kc-mast"[^>]*>[\s\S]*?<\/header>/)?.[0]
const mastStyle = pageStyles.split('/* KARCHIN_PUBLIC_MAST_STYLE */')[1]?.split('/* END KARCHIN_PUBLIC_MAST_STYLE */')[0]
if (!mast || !mastStyle) throw new Error('Missing public header or styles')
const destinations = { 'kc-home': '/', 'kc-mcp-open': '/connect', 'kc-saved': '/saved' }
const publicMast = mast
  .replace(/ *<a\b[^>]*class="kc-navlink"[^>]*>[^<]*<\/a>\n/g, '')
  .replace(/<button\b([^>]*id="(kc-home|kc-mcp-open|kc-saved)"[^>]*)>([\s\S]*?)<\/button>/g,
    (_, attrs, id, content) => '<a href="' + destinations[id] + '"' + attrs.replace(' type="button"', '') + '>' + content + '</a>')
for (const href of Object.values(destinations)) {
  if (!publicMast.includes('href="' + href + '"')) throw new Error('Missing public header link ' + href)
}
function addPublicMast(source) {
  if (source.split('<!-- KARCHIN_PUBLIC_MAST -->').length !== 2) throw new Error('Missing or repeated public header')
  return source.replace('<!-- KARCHIN_PUBLIC_MAST -->', () => publicMast)
}
// Keep module exports for native tests. Remove them only from inline copies.
async function inline(path) {
  const source = await read(path)
  if (!/\nexport \{[^}]+\}\s*$/.test(source)) throw new Error('Expected final named exports in ' + path)
  return source.replace(/\nexport \{[^}]+\}\s*$/, '')
}
const coreModules = new Set(['resume','linkedin','share-card','motion-engine'])
for (const module of coreModules) {
  const label = 'KARCHIN_' + module.toUpperCase().replace(/[^A-Z0-9]+/g, '_')
  const marker = '/* ' + label + ' */'
  const occurrences = app.split(marker).length - 1
  let source = await inline('web/' + module + '.js')
  if(module==='motion-engine'){
    source=source.replace(/function buildLiveMotionScenario[\s\S]*?(?=function sampleCubicBezier)/,'')
      .replace(/function computeEvidenceTelemetry[\s\S]*?(?=function createMotionEngine)/,'')
      .replace(/  function syncLiveSkills[\s\S]*?(?=  function animateStageTransition)/,'')
      .replace('    syncLiveSkills,','')
  }
  if (occurrences !== 1 || /<\/script/i.test(source)) {
    throw new Error('Check insertion point or script boundary for ' + module)
  }
  const wrapped = '/* BEGIN ' + label + ' */\n' + source + '\n/* END ' + label + ' */'
  app = app.replace(marker, () => wrapped)
}
const matcher = await inline('web/matcher.js')
const slot = '/* KARCHIN_MATCHER */'
const boundary = '/* KARCHIN_ABSORB */'
const [ranking, ingestion] = matcher.split(boundary)
if (!ingestion || app.split(boundary).length !== 2) throw new Error('Missing ingestion slot')
if (app.split(slot).length !== 2 || /<\/script/i.test(matcher)) {
  throw new Error('Check the inline matcher slot and script boundaries')
}

// Include only job-feed helpers. The offline ranking benchmark and résumé
// heuristics are not shipped to either the browser or the public Worker.
const part=(source,from,to)=>{
  const start=source.indexOf(from),end=source.indexOf(to,start)
  if(start<0||end<=start)throw Error('Missing helper boundary '+from)
  return source.slice(start,end)
}
const vocabulary=part(ranking,'const jobs=', 'const nearby=')
const filters=part(ranking,'function matchSkillKey(', 'function assessRequirements(')
const feed=part(ingestion,'const compact=', 'function discoveryPlan(')
const templates = {
  APP: app.replace(slot, () => vocabulary+filters).replace(boundary, () => feed),
  GATE: await page('sign-in'),
  ADMIN: await page('admin')
}
const declarations = Object.entries(templates).map(
  ([key, html]) => 'const ' + key + '=' + JSON.stringify(html) + ';'
)

const shared = '/* KARCHIN_SHARED_RANKER */\n'
const service = '/* KARCHIN_MCP */'
const mcp = await read('workers/mcp.js')
const cloud = [await inline('workers/robots.js'),await inline('workers/job-context.js'),await inline('workers/cloud.js')].join('\n')
const template = withFooter(await read('workers/public.js'))
  .replace('/* KARCHIN_CLOUD */', () => cloud)
  .replace('/* KARCHIN_PUBLIC_HEADER */', () => 'const publicMast=' + JSON.stringify(publicMast) + ', mastStyle=' + JSON.stringify(mastStyle) + ';')
const gatewayMarker = '/* KARCHIN_LINKEDIN_GATEWAY */'
const telegramMarker = '/* KARCHIN_TELEGRAM_BOT */'
const billingMarker = '/* KARCHIN_BILLING */'
if (template.split(gatewayMarker).length !== 2) throw Error('Missing or repeated gateway marker')
if (template.split(telegramMarker).length !== 2 || template.split(billingMarker).length !== 2) {
  throw Error('Missing or repeated v2 worker module marker')
}
const gateway = await inline('workers/linkedin-gateway.js')
const telegramBot = await inline('workers/telegram-bot.js')
const billing = await inline('workers/billing.js')
// The cloud gateway accepts vocabulary from the same dictionary as the local UI.
// Keep these constants inside the gateway scope, outside of the public app string.
const terms = '/* KARCHIN_SEMANTIC_TERMS */'
const semanticSlot = '/* KARCHIN_SEMANTIC_GATEWAY */'
const semantic = await inline('workers/semantic.js')
const bound = ranking.indexOf('const nearby=')
if (bound <= ranking.indexOf('const roleIndex=') || !ranking.includes('const roleIndex=') ||
    semantic.split(terms).length !== 2 || template.split(semanticSlot).length !== 2) {
  throw Error('Check the matcher dictionary and semantic gateway markers')
}
const discovery = await inline('workers/discovery.js')
const evidence = await inline('web/evidence.js')
const discoverySlot = '/* KARCHIN_DISCOVERY */'
const evidenceSlot = '/* KARCHIN_EVIDENCE */'
if (template.split(discoverySlot).length !== 2 || discovery.split(evidenceSlot).length !== 2) {
  throw Error('Check the discovery and shared evidence markers')
}
const worker = template.replace(gatewayMarker, () => gateway)
  .replace(telegramMarker, () => telegramBot)
  .replace(billingMarker, () => billing)
  .replace(discoverySlot, () => discovery.replace(evidenceSlot, () => evidence))
  .replace(semanticSlot, () => semantic.replace(terms, () => ranking.slice(0, bound)))
if (mcp.split(shared).length !== 2 || worker.split(service).length !== 2) {
  throw new Error('Check shared matcher and MCP insertion points')
}
const searchHelpers=part(ranking,'const languageTitles=', 'function roleHints(')
const tools = mcp.replace(shared, () => vocabulary + searchHelpers)
const guide = addPublicMast(await page('mcp-guide'))
const pricingPage = addPublicMast(await page('pricing'))
const pdfLicense = await read('docs/licenses/pdfjs.txt')
const vazirmatnLicense = await read('docs/licenses/vazirmatn-ofl.txt')
const vazirmatnB64 = (await readFile('web/assets/vazirmatn.woff2')).toString('base64')
for (const pageMarker of ['/* KARCHIN_PDF_LICENSE */', '/* KARCHIN_FONT_ASSETS */', '/* KARCHIN_GUIDE */', '/* KARCHIN_PRICING_PAGE */']) {
  if (worker.split(pageMarker).length !== 2) throw new Error('Missing or repeated page marker ' + pageMarker)
}
const routes = worker.replace(service, () => tools)
  .replace('/* KARCHIN_PDF_LICENSE */', () => 'const pdfLicense=' + JSON.stringify(pdfLicense) + ';')
  .replace('/* KARCHIN_FONT_ASSETS */', () => 'const vazirmatnLicense=' + JSON.stringify(vazirmatnLicense) + ';const vazirmatnB64=' + JSON.stringify(vazirmatnB64) + ';')
  .replace('/* KARCHIN_GUIDE */', () => 'const mcpGuide=' + JSON.stringify(guide) + ';')
  .replace('/* KARCHIN_PRICING_PAGE */', () => 'const pricingPage=' + JSON.stringify(pricingPage) + ';')

await mkdir('dist', { recursive: true })
await writeFile('dist/worker.js', [...declarations, routes].join('\n'))
// The sync deployment is a single module. Replace only the named imports
// in the entry file; source adapters have no runtime package dependencies.
let sync = await read('workers/sync.js')
for (const name of ['robots', 'facts', 'markets', 'market-extra', 'extra-publishers', 'strict', 'employer-board']) {
  const declaration = new RegExp("^import \\{[^}\\n]+\\} from '\\./" + name + "\\.js'$", 'm')
  if (!declaration.test(sync)) throw Error('Missing sync import for ' + name)
  const module = await inline('workers/' + name + '.js')
  sync = sync.replace(declaration, () => module)
}
await writeFile('dist/sync.js', sync)
