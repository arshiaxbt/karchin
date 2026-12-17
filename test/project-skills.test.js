// Static checks only. The Markdown is data; no agent, shell, YAML extensions or network.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolve, relative, dirname, sep } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const skills = '.agents/skills'
const read = path => readFileSync(resolve(root,path),'utf8')
const lock = JSON.parse(read('docs/skills.lock.json'))

function walk(dir) {
  const paths = []
  for (const entry of readdirSync(resolve(root,dir),{withFileTypes:true})) {
    const path = dir + '/' + entry.name
    assert.ok(!entry.isSymbolicLink(), path)
    if (entry.isDirectory()) paths.push(...walk(path))
    else if (entry.isFile()) paths.push(path)
    else assert.fail(path)
  }
  return paths
}

// Match the Git object ID for each exact file, including the Git blob header.
function blob(path) {
  const file = readFileSync(resolve(root,path))
  return createHash('sha1').update('blob '+file.length+'\0').update(file).digest('hex')
}

test('project skills contain only the reviewed text files and original notices',()=>{
  const expected = Object.keys(lock.files).map(p=>skills+'/'+p).sort()
  assert.deepEqual(walk(skills).sort(),expected)
  const guide=read('docs/README.md')
  for (const [path,sha] of Object.entries(lock.files)) {
    assert.match(path,/^[a-z0-9-]+\/(?:SKILL\.md|references\/[a-z0-9-]+\.md|LICENSE(?:-[a-z0-9-]+)?|NOTICE)$/)
    assert.equal(blob(skills+'/'+path),sha,path)
  }
  for (const {source,commit,entry,notices} of lock.sources) {
    assert.match(commit,/^[0-9a-f]{40}$/)
    assert.ok(guide.includes('https://github.com/'+source+'/blob/'+commit+'/'+entry),source)
    for (const [path,upstreamBlob] of Object.entries(notices)) {
      assert.equal(lock.files[path],upstreamBlob,path)
      if (path.includes('/LICENSE')) {
        const license=read(skills+'/'+path)
        assert.match(license,/Permission is hereby granted/i)
        assert.match(license,/THE SOFTWARE IS PROVIDED/i)
      }
    }
  }
})

test('discoverable skill names, plain frontmatter and local instructions',()=>{
  const names=[...new Set(Object.keys(lock.files).map(p=>p.split('/')[0]))]
  for (const name of names) {
    assert.match(name,/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    assert.ok(name.length<=64)
    const file=skills+'/'+name+'/SKILL.md'
    const content=read(file).replace(/\r\n/g,'\n')
    const header=/^---\nname: ([a-z0-9-]+)\ndescription: ([^\n]+)\n---\n/.exec(content)
    assert.ok(header,file)
    assert.equal(header[1],name)
    assert.match(header[2],/^[A-Za-z][^:#<>\n]{10,1023}$/)
    assert.ok(content.slice(header[0].length).trim().length>80)
    assert.ok(read('docs/README.md').includes('../'+file))
  }
  for (const file of walk(skills).filter(p=>p.endsWith('.md'))) {
    assert.doesNotMatch(read(file), /(?:https?:\/\/|<script\b|\0|^#!|^~~~(?:bash|sh)|^```(?:bash|sh)|\bnpx\s|\bnpm install\b)/im, file)
  }
})

test('Markdown links resolve locally and each skill stays self-contained',()=>{
  const paths=['README.md','README.fa.md',...walk('docs'),...walk(skills),'sites/README.md','evaluation/README.md']
  for (const file of paths.filter(p=>p.endsWith('.md'))) {
    const skill=file.startsWith(skills+'/')
    for (const [,url] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https?:\/\//.test(url)) {
        assert.ok(!skill,file)
        continue
      }
      assert.doesNotMatch(url,/^(?:[a-z]+:|\/|\\)/i)
      const [path,id] = url.split('#')
      const target = path ? resolve(root,dirname(file),decodeURIComponent(path)) : resolve(root,file)
      const local = relative(root,target).split(sep).join('/')
      assert.ok(!local.startsWith('..'),file)
      if (skill) assert.ok(local.startsWith(file.split('/').slice(0,3).join('/')+'/'),file)
      const stat=lstatSync(target)
      assert.ok(!stat.isSymbolicLink(),file)
      if (id) {
        const headings=Array.from(read(local).matchAll(/^#{1,6}\s+(.+)$/gm),m=>
          m[1].trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/\s+/g,'-'))
        assert.ok(headings.includes(decodeURIComponent(id)),file+' '+url)
      }
    }
  }
})
