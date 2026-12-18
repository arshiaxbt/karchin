// The session and private Worker path are covered separately in Node.
// This page uses synthetic responses only, including the partial overview.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function checkSourceHealth(browser,origin){
  const html=await readFile('web/admin.html','utf8')
  const template=[
    ['ok','فعال','آگهی تازه'],['retained','قبلی','وضعیت باقی‌مانده'],
    ['error','خطا','دریافت ناموفق'],['untried','جدید','هنوز بررسی نشده']
  ]
  for(const width of [360,1280]){
    const context=await browser.newContext({viewport:{width,height:820},serviceWorkers:'block'})
    const page=await context.newPage()
    page.setDefaultTimeout(5000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    let reads=0
    await context.route('**/*',route=>{
      const url=route.request().url()
      if(url===origin+'/admin')return route.fulfill({contentType:'text/html; charset=utf-8',body:html})
      if(url!==origin+'/admin/api/overview')return route.abort()
      const partial=++reads>1
      const sources=template.map(([status,company,label],i)=>({
        source:'demo'+i,status,company,label,count:partial?null:i<2?1:0
      }))
      return route.fulfill({json:{jobs:[],sources,feedUnavailable:partial}})
    })
    try{
      await page.goto(origin+'/admin')
      const list=page.locator('#sources .src')
      await list.last().waitFor()
      assert.equal(await list.count(),4)
      await page.locator('#sourceState').selectOption('retained')
      assert.equal(await list.count(),1)
      assert.match(await list.first().innerText(),/قبلی/)
      await page.locator('#sourceState').selectOption('')
      await page.locator('#findSource').fill('جدید')
      assert.equal(await list.count(),1)
      assert.match(await list.first().innerText(),/بررسی نشده/)
      await page.locator('#refresh').click()
      await page.waitForFunction(()=>document.querySelector('#note').textContent.includes('نامشخص'))
      assert.match(await list.first().innerText(),/تعداد نامشخص/)
      assert.equal(await page.locator('#export').isDisabled(),true)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
      assert.equal(reads,2)
      assert.deepEqual(errors,[])
      console.log('Private source health filters and unavailable counts passed',width)
    }finally{await context.close()}
  }
}
