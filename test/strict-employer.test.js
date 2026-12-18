import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { indexedEmployer, currentEmployerIndex, currentEmployerDetail } from '../workers/strict.js'

const row = { id: 125, method: 'strict', source: 'demo', name: 'Example', url: 'https://work.example/jobs' }
const target = row.url + '/qaxasd'
const title = 'کارشناس تحلیل داده'
const job = { '@type': 'JobPosting', title, url: target, hiringOrganization: { name: row.name } }
const index = '<div class="js-filter-item"><h3>' + title + '</h3><a href="/jobs/qaxasd">مشاهده</a></div>'
const hints = currentEmployerIndex(row, index, () => true)

test('Only scoped indexed employer cards can support strict listings', () => {
  assert.equal(indexedEmployer(row), true)
  assert.equal(indexedEmployer({ ...row, method: 'held' }), false)
  assert.equal(indexedEmployer({ ...row, id: 12345 }), false)
  assert.equal(hints.get(target), title)
  assert.equal(currentEmployerIndex(row, index, () => false).size, 0)
  for (const link of ['https://elsewhere.example/jobs/qaxasd', '/apply-without-job', '/jobs/qaxasd#apply', '/jobs/qaxasd?u=1', '/jobs/abc%2Fdef']) {
    assert.equal(currentEmployerIndex(row, index.replace('/jobs/qaxasd', link), () => true).size, 0)
  }
  for (const html of ['<!--' + index + '-->', '<template>' + index + '</template>', index.replace(title, title + ' منقضی')]) {
    assert.equal(currentEmployerIndex(row, html, () => true).size, 0)
  }
})

const ts = '2026-12-01T00:00:00.000Z'
const daysAgo = days => new Date(Date.parse(ts) - days * 86400000).toISOString()
const schema = { ...job, datePosted: daysAgo(180), directApply: true }
const doc = '<h1>' + title + '</h1><a href="/jobs/qaxasd/apply">درخواست استخدام</a>'
const form = '<h2>' + title + '</h2><form method="post"><input type="email">' +
  '<input type="file" name="resume"><button type="submit">ارسال رزومه</button></form>'
const calls = []
async function inspect({ card = index, body = doc, listing = schema, application = form,
  permit = () => true, indexStatus = 200, applyStatus = 200 } = {}) {
  calls.length = 0
  return currentEmployerDetail(row, body, target, ts, {
    allowed: permit, pause: async () => {}, extracted: () => [listing],
    read: async url => {
      calls.push(url)
      assert.ok(url === row.url || url === target + '/apply')
      return url === row.url ? { text: card, status: indexStatus } : { text: application, status: applyStatus }
    }
  })
}

test('Exact live job + application proof includes day 180, keeps original date, only rechecks older jobs', async () => {
  const proof = await inspect()
  assert.deepEqual(calls, [row.url, target + '/apply'])
  assert.deepEqual(proof, { href: target, title, posted: schema.datePosted })
  for (const change of [{ datePosted: daysAgo(180.001) }, { datePosted: daysAgo(90) }, { datePosted: null },
    { datePosted: 'bad' }, { directApply: false }, { url: target + 'x' }, { validThrough: daysAgo(1) },
    { title: 'Talent pool' }, { title: 'حسابدار' }, { hiringOrganization: null }]) {
    assert.equal(await inspect({ listing: { ...schema, ...change } }), undefined)
    assert.equal(calls.length, 0)
  }
})

test('Employer rechecks reject missing, expired, disabled, stale and foreign evidence', async () => {
  for (const body of [doc.replace('qaxasd', 'xyzabc'), doc + ' آگهی منقضی شده',
    doc.replace('<a ', '<a aria-disabled="true" '), doc.replace('/jobs/qaxasd/apply', '/apply-without-job'),
    doc.replace('/jobs', 'https://other.invalid/jobs'), '<!--' + doc + '-->']) {
    assert.equal(await inspect({ body }), undefined)
    assert.equal(calls.length, 0)
  }
  for (const path of ['/jobs', '/jobs/qaxasd', '/jobs/qaxasd/apply']) {
    assert.equal(await inspect({ permit: p => p !== path }), undefined)
    assert.equal(calls.length, 0)
  }
  for (const card of ['', index.replace(title, 'سایر مشاغل'), index.replace('qaxasd', 'abcabc')]) {
    assert.equal(await inspect({ card }), undefined)
    assert.deepEqual(calls, [row.url])
  }
  assert.equal(await inspect({ indexStatus: 500 }), undefined)
  assert.equal(await inspect({ applyStatus: 302 }), undefined)
  for (const application of ['', form.replace(title, 'Another opening'), form.replace('<form ', '<form action="/jobs/others/apply" '),
    form.replace('type="file"', 'disabled type="file"'), form.replace('type="submit"', 'disabled type="submit"'),
    form.replace('<input type="email">', ''), form + ' Position closed', '<template>' + form + '</template>']) {
    assert.equal(await inspect({ application }), undefined)
  }
})

test('Employer form with a script-driven submit control still requires an enabled POST application', async () => {
  const scripted = form.replace('<form ', '<form class="form-box js-apply-form" ')
    .replace('type="submit"', 'type="button" class="js-apply-job-button"')
    .replace('<input type="email">', '<div class="js-personal-information"><input type="text"><input type="text"></div>')
  assert.equal((await inspect({ application: scripted })).posted, schema.datePosted)
  for (const application of [scripted.replace('post', 'get'), scripted.replace('js-apply-form', 'other-form'),
    scripted.replace('<button ', '<button disabled '), scripted.replace('js-apply-job-button', 'unrelated')]) {
    assert.equal(await inspect({ application }), undefined)
  }
})

test('An exact primary h2 is accepted only when the page has no h1', async () => {
  const role = doc.replaceAll('h1', 'h2')
  assert.equal((await inspect({ body: role })).posted, schema.datePosted)
  for (const body of ['<h1>Another role</h1>' + role, role + '<h1>Another role</h1>',
    '<h2>Another role</h2>' + role, '<h1></h1>' + role, role.replaceAll('h2', 'h3')]) {
    assert.equal(await inspect({ body }), undefined)
    assert.equal(calls.length, 0)
  }
})

test('Only the observed empty employer slot can precede the template role heading', async () => {
  const slot = '<h1 class="f-s-30 medium-font"></h1>'
  const role = doc.replace('<h1>', '<h2 class="f-s-22 medium-font display-inline-block">').replace('</h1>', '</h2>')
  assert.equal((await inspect({ body: slot + role })).posted, schema.datePosted)
  for (const body of [slot.replace('</h1>', 'Another role</h1>') + role, slot + '<h1></h1>' + role,
    slot + role.replace('f-s-22', 'f-s-26'), slot.replace('f-s-30', 'other') + role,
    slot + '<h2>Another role</h2>' + role]) {
    assert.equal(await inspect({ body }), undefined)
    assert.equal(calls.length, 0)
  }
})

test('Title-free forms must post to the same job with all ATS fields and no role conflicts', async () => {
  const ats = '<form class="js-apply-form" method="post" action="/jobs/qaxasd/apply">' +
    '<div class="js-personal-information"><input type="email"><input type="file"></div>' +
    '<button type="button" class="js-apply-job-button">ارسال رزومه</button></form>'
  assert.equal((await inspect({ application: ats })).posted, schema.datePosted)
  assert.equal((await inspect({ application: ats.replace(' action="/jobs/qaxasd/apply"', '') })).posted, schema.datePosted)
  for (const application of [ats.replace('qaxasd', 'xxzzcc'), ats.replace('"/jobs/qaxasd/apply"', '/other'), ats.replace('/jobs/qaxasd/apply', '/apply'),
    ats.replace('js-personal-information', 'any'), ats.replace('js-apply-form', 'other'),
    ats.replace('js-apply-job-button', 'other'), ats.replace('<button ', '<button disabled '),
    ats.replace('<button ', '<button formaction="/other" '), '<base href="https://elsewhere.invalid">' + ats,
    '<h2>Another role</h2>' + ats, '<h1>Another role</h1>' + ats, '<div data-job-title="Other"></div>' + ats,
    ats + ats, ats.replace('post', 'get'), ats.replace('type="file"', 'type="hidden"')]) {
    assert.equal(await inspect({ application }), undefined)
  }
})

test('Built sync parser retains original posting date and reconfirms proof URL and job identity', async () => {
  const bundled = readFileSync('dist/sync.js', 'utf8').replace(/export default [^;]+;?\s*$/, 'parseDetail')
  const parse = runInNewContext(bundled, { URL, TextEncoder })
  const html = data => doc + '<script type="application/ld+json">' + JSON.stringify(data) + '</script>'
  const proof = await inspect()
  assert.equal(parse(row, html(schema), target, ts, proof).posted, schema.datePosted)
  for (const item of [undefined, { ...proof, title: 'حسابدار' }, { ...proof, href: target + '/other' }, { ...proof, posted: daysAgo(99) }]) {
    assert.throws(() => parse(row, html(schema), target, ts, item), /old_or_undated/)
  }
  assert.throws(() => parse(row, html({ ...schema, validThrough: daysAgo(5) }), target, ts, proof), /invalid_or_expired/)
  assert.throws(() => parse(row, html(schema) + ' آگهی منقضی', target, ts, proof), /closed/)
})
