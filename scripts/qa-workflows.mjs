// Public portfolio and acceptance fixtures. No remote browser assets or accounts.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { sampleFeed } from './fixtures.js'

function syntheticData() {
  const feed = sampleFeed()
  const analyst = feed.jobs.at(-1)
  feed.jobs = ['آزمایشی آبی', 'نمونهٔ سپید', 'آزمایشی سبز'].map((company, i) => ({
    ...analyst, company, title:'Data Analyst', city:i===1?'شیراز':'تهران',
    url:'https://jobs.example.org/mock/'+i,
    lastSeen:new Date(Date.now() - (1+i)*3600000).toISOString(),
    workMode:['remote','onsite','hybrid'][i], remote:[true,false,null][i],
    skills:['SQL','Tableau'], requiredSkills:['SQL','Tableau'], preferredSkills:[],
    compensation:i ? {min:28000000,max:35000000,currency:'IRT',period:'month'} : null
  }))
  return feed
}

async function scenario(browser, origin, width, height) {
  assert.equal(origin,'http://127.0.0.1:8787')
  const mobile = width < 600
  const context = await browser.newContext({
    viewport:{width,height}, isMobile:mobile, hasTouch:mobile, locale:'fa-IR',
    serviceWorkers:'block', reducedMotion:'reduce', colorScheme:'light'
  })
  const errors = []
  const feed = syntheticData()
  await context.route('**/*', route => {
    const req = route.request()
    const {hostname} = new URL(req.url())
    if (req.method() === 'GET') {
      if (req.url() === origin+'/api/jobs') return route.fulfill({ json: feed })
      if (req.url() === origin+'/') return route.continue()
      if (req.url() === origin+'/favicon.ico' || ['fonts.googleapis.com','fonts.gstatic.com'].includes(hostname)) return route.abort()
    }
    errors.push('Unexpected request outside the synthetic page and fixed fixture path')
    return route.abort()
  })
  const page = await context.newPage()
  page.on('pageerror', () => errors.push('Unhandled page error'))
  page.setDefaultTimeout(5200)
  const el = key => page.locator('#kc-' + key)
  const first = el('list').locator('article').first()
  const activate = locator => mobile ? locator.tap() : locator.press('Enter')
  const begin = async () => {
    const response = page.waitForResponse(r => r.url() === origin + '/api/jobs')
    await page.goto(origin)
    await response
    await page.waitForFunction(() => document.querySelector('#kc-city')?.options.length > 1)
    await page.evaluate(() => document.fonts.ready)
  }
  async function fits(stage) {
    const layout = await page.evaluate(() => {
      const shown = [...document.querySelectorAll('button, input, select, summary')].filter(e => e.checkVisibility() &&
        e.clientWidth > 0 && !e.closest('[hidden],.kc-decisionframe') && e.getClientRects().length)
      return {
        scroll: document.documentElement.scrollWidth,
        clipped: shown.filter(e => e.matches('button,summary') && e.scrollWidth > e.clientWidth + 4 &&
          e.scrollHeight > e.clientHeight + 4).length
      }
    })
    assert.ok(layout.scroll <= width + 1 && !layout.clipped, stage+' '+width+' '+JSON.stringify(layout))
  }
  const record = 'Data Analyst\nتجربه کاری\nبا SQL زمان گزارش را ۲۰ درصد کاهش دادم.\nKCExampleMarker'
  async function picture(name, anchor) {
    // All four views use the same synthetic context. No file, pasted note or live URL is allowed.
    assert.equal(page.url(), origin + '/')
    assert.deepEqual(errors, [])
    const candidate = name === 'review' ? record : ''
    assert.equal(await el('text').inputValue(),candidate)
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('input[type=file]')].every(e=>!e.files.length) &&
      !document.querySelector('#kc-preview').value && !document.body.innerText.includes('KCPrivateWorkflow')))
    if (anchor) await anchor.evaluate(e => {
      e.scrollIntoView({block:'start',behavior:'instant'})
      window.scrollBy(0,-24)
    })
    const session = await context.newCDPSession(page)
    const { data } = await session.send('Page.captureScreenshot', { format:'webp', quality:87, fromSurface:true })
    await session.detach()
    const image = Buffer.from(data, 'base64')
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
    assert.ok(image.length > 2500)
    await writeFile('dist/'+name+'.webp',image)
    if (name.startsWith('board') && process.env.GITHUB_REF === 'refs/heads/feature/karchin-workflows') {
      console.log('::group::Public synthetic board preview')
      for (let i=0; i<data.length; i+=2048) console.log('DEMO-'+name+' '+data.slice(i,i+2048))
      console.log('::endgroup::')
    }
  }
  const quick = async () => {
    await el('quickrole').fill('Data Analyst')
    if (mobile) await activate(el('go'))
    else await el('quickrole').press('Enter')
    await first.waitFor()
    assert.equal(await el('list').locator('article').count(), 3)
    assert.equal(await el('text').inputValue(), '')
  }
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('karchin-workspace-1')||'{}').tracks?.[0])
  try {
    await begin()
    await fits('home')
    const box = await el('quickrole').boundingBox()
    assert.ok(box && box.y >= 0 && box.y + box.height <= height)
    if (width === 1280) await picture('desktop')
    await quick()
    await fits('results')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kc-heading')
    if (width === 390) await picture('mobile')
    for (let i=0; i<3; i++) await activate(el('list').locator('article').nth(i).locator('.kc-compare'))
    await activate(el('compare'))
    const grid = el('decision')
    await grid.waitFor()
    const columns = grid.locator('th[scope="col"]')
    assert.ok(await columns.count() >= 3)
    for (const j of feed.jobs) assert.ok((await grid.innerText()).includes(j.company))
    await fits('comparison')
    await activate(grid.locator('.kc-uncompare').first())
    assert.equal(await grid.locator('.kc-uncompare').count(), 2)
    await activate(el('back'))
    await first.waitFor()
    await activate(el('home'))
    await activate(el('clear'))
    assert.equal(await el('quickrole').inputValue(), '')
    console.log('Workflow QA quick entry, three-way comparison, remove, clear', width)

    await begin()
    await activate(el('textbtn'))
    if (!await el('text').isVisible()) await el('tab-text').press('Enter')
    await el('text').fill(record)
    await activate(el('go'))
    await first.waitFor()
    const details = first.locator('details.extra')
    if (!await details.evaluate(d => d.open)) await activate(details.locator('summary').first())
    await activate(first.locator('.kc-checkcv'))
    const proof = first.locator('.kc-reviewhost .kc-review')
    await proof.waitFor()
    assert.match(await proof.innerText(), /زمان گزارش/)
    assert.match((await proof.locator('[data-status="missing"]').allTextContents()).join(' '), /Tableau/i)
    await fits('posting review')
    if (width === 390) await picture('review', proof)
    if (!await el('evaluate').evaluate(d => d.open)) await activate(el('evaluate').locator('summary').first())
    await el('outsiderole').fill('Data Analyst')
    await el('outside').fill('SQL reporting, Tableau and Power BI')
    await el('outsidemust').fill('SQL, Tableau')
    await activate(el('inspect'))
    const external = el('reviewexternal').locator('.kc-review')
    await external.waitFor()
    assert.match((await external.locator('.kc-review-evidence').allTextContents()).join(' '), /زمان گزارش/)
    assert.match((await external.locator('[data-status="missing"]').allTextContents()).join(' '), /Tableau/i)
    await external.locator('.kc-review-note').fill('KCPrivateWorkflow')
    const [download] = await Promise.all([
      page.waitForEvent('download'), activate(external.locator('.kc-review-export'))
    ])
    const exported = await readFile(await download.path(), 'utf8')
    assert.match(exported, /KCPrivateWorkflow/)
    assert.doesNotMatch(exported, /زمان گزارش|KCExampleMarker/)
    await download.delete()
    await fits('external review')
    await activate(el('home'))
    await el('quickrole').fill('Data Analyst')
    await activate(el('go'))
    await first.waitFor()
    if (!await el('evaluate').evaluate(d => d.open)) await activate(el('evaluate').locator('summary').first())
    await activate(el('inspect'))
    assert.equal(await external.locator('.kc-review-note').inputValue(),'KCPrivateWorkflow')
    await activate(el('home'))
    if (!await el('text').isVisible()) await el('tab-text').press('Enter')
    await el('text').fill('Data Analyst with new experience in Excel and Power BI.')
    assert.equal(await el('outside').inputValue(), '')
    assert.equal(await el('outsidemust').inputValue(), '')
    assert.equal(await el('list').locator('article').count(), 0)
    await activate(el('clear'))
    assert.ok(!await page.evaluate(() => [...document.querySelectorAll('.kc-review')].some(node =>
      node.textContent.includes('زمان گزارش') || node.querySelector('textarea')?.value.includes('KCPrivateWorkflow'))))
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify([localStorage,sessionStorage])), /KCExampleMarker|KCPrivateWorkflow/)
    console.log('Workflow QA evidence, missing qualification, private notes and reset', width)

    await begin()
    await activate(el('desk'))
    const work = el('workspace')
    const click = label => activate(work.getByRole('button',{name:label,exact:true}).first())
    await click('ثبت یا ویرایش وضعیت')
    await work.locator('select').first().selectOption('2')
    await work.locator('input[type=date]').last().fill('2037-01-03')
    await click('ذخیره در مرورگر')
    const board = work.locator('[data-board]')
    const card = board.locator('[data-board-card]')
    await card.first().waitFor()
    const before = await saved()
    assert.equal(before.stage,2)
    await fits('board')
    if (width === 1280) await picture('board', board)
    await card.locator('[data-board-stage]').selectOption('3')
    assert.equal((await saved()).stage,2)
    await activate(card.locator('[data-board-move]'))
    assert.equal((await saved()).stage,3)
    assert.equal(await card.getAttribute('data-board-card'),'3')
    await activate(board.locator('[data-board-undo]'))
    assert.deepEqual(await saved(),before)
    await board.locator('[data-board-search]').fill('KCNeverMatches')
    assert.equal(await board.locator('[data-board-card]:visible').count(),0)
    await activate(board.locator('[data-board-reset]'))
    await card.waitFor()
    await fits('restored board')
    console.log('Workflow QA tracker, explicit stage change, undo and filters',width)
    assert.ok(before.facts.city)
    const revisedTitle = 'Senior Data Analyst توسعه C++ (B2B) ۲'
    for (const row of feed.jobs) { row.city = 'کرمان'; row.title = revisedTitle }
    await begin()
    await activate(el('desk'))
    const changes = work.locator('details[data-job-changes]').first()
    await activate(changes.locator('summary'))
    const evidence = await changes.innerText()
    assert.ok(evidence.includes(before.facts.city) && evidence.includes('کرمان'))
    assert.deepEqual(await saved(),before)
    const header = card.locator('h3').first()
    assert.ok((await header.innerText()).includes(before.city))
    assert.doesNotMatch(await header.innerText(), /کرمان|Senior/)
    await activate(changes.locator('[data-accept-changes]'))
    const after = await saved()
    assert.equal(after.facts.city,'کرمان')
    assert.equal(after.facts.title,revisedTitle)
    assert.equal(after.city,before.city)
    assert.equal(after.title,before.title)
    assert.match(await header.innerText(), /کرمان/)
    assert.match(await header.innerText(), /Senior Data Analyst/)
    assert.match(await card.innerText(), /هنگام ثبت درخواست/)
    const fields = 'bdi[dir="auto"]'
    assert.deepEqual(await header.locator(':scope > '+fields).allTextContents(),
      [revisedTitle, before.company, 'کرمان'])
    assert.deepEqual(await card.locator('p').filter({hasText:'هنگام ثبت درخواست'}).locator(':scope > '+fields).allTextContents(),
      [before.title, before.company, before.city])
    const tech = header.locator('bdi[dir=ltr]')
    assert.equal(await tech.textContent(),'C++')
    assert.equal(await tech.evaluate(node=>getComputedStyle(node).direction),'ltr')
    for (const term of [before.city, 'کرمان','Senior']) {
      await board.locator('[data-board-search]').fill(term)
      assert.equal(await card.count(),1)
    }
    await activate(board.locator('[data-board-reset]'))
    assert.equal(after.stage,before.stage)
    assert.equal(after.follow,before.follow)
    await fits('acknowledged change')
    const picker = work.getByLabel('انتخاب آگهی، نشان‌شده‌ها در ابتدای فهرست')
    const option = await picker.locator('option').evaluateAll((choices,current) =>
      choices.find(c => c.value !== current)?.value, after.saveKey)
    assert.ok(option)
    await picker.selectOption(option)
    await click('ثبت یا ویرایش وضعیت')
    await work.locator('select').first().selectOption('2')
    await click('ذخیره در مرورگر')
    assert.equal(await card.count(),2)
    // Accessible names must preserve visible text and disambiguate the two records.
    const distinct = new Set()
    for (const item of await card.all()) {
      const parts = await item.locator('h3 > bdi[dir=auto]').allTextContents()
      assert.equal(parts.length,3)
      const contextName = parts.join(' · ')
      distinct.add(contextName)
      const stage = item.getByRole('combobox',{name:'انتقال به مرحله برای '+contextName,exact:true})
      assert.equal(await stage.count(),1)
      for (const label of ['ویرایش','حذف','ثبت مرحله']) {
        const control = item.getByRole('button',{name:label+' برای '+contextName,exact:true})
        assert.equal((await control.textContent()).trim(),label)
      }
    }
    assert.equal(distinct.size,2)
    console.log('Board labels and isolated current and original fields passed',width)
    const boxes = await card.evaluateAll(nodes => nodes.map(n => {
      const r = n.getBoundingClientRect()
      return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]
    }))
    assert.equal(boxes[0][1] === boxes[1][1], !mobile)
    console.log('Workflow QA two cards at width', width, boxes)
    await fits('paired cards')
    if (!mobile) await picture('board-pair', board)
    assert.deepEqual(errors,[])
    console.log('Workflow QA changed city with review, saved application state preserved', width)
  } finally { await context.close() }
}

export async function checkWorkflows(browser, origin) {
  const failures = []
  for (const [width,height] of [[360,800],[390,844],[1280,900]]) {
    try { await scenario(browser,origin,width,height) }
    catch (error) {
      console.error('Workflow QA failed',width,String(error).slice(0,480),error.stack?.split('\n').filter(l=>l.includes('/qa-workflows.mjs:')).join(' '))
      failures.push(error)
    }
  }
  if (failures.length) throw new AggregateError(failures,'Workflow integration failed')
}
