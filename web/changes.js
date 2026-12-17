// Public facts only. Storage, deletion and consent live in the tracker.
function changeText(value,limit=160){
  if(typeof value!=='string')return ''
  const s=value.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\u0640\u064b-\u065f]/g,'')
    .replace(/[\s\u200c\u200d]+/g,' ').trim()
  if(!s||s.length>limit||/@|https?:|(?:\d[\s-]*){9}/i.test(s))return ''
  return /نامشخص|اعلام نشده|تعیین نشده|^(?:unknown|n\/a|none|null|undefined|[-–—.]+)$/i.test(s)?'':s
}
function changeNumber(value){
  if(typeof value==='number')return Number.isFinite(value)?value:null
  if(typeof value!=='string'||value.length>35)return null
  const digits=value.trim().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/٫/g,'.')
  if(!/^(?:\d+|\d{1,3}(?:[,٬]\d{3})+)(?:\.\d+)?$/.test(digits))return null
  return Number(digits.replace(/[,٬]/g,''))
}
function changeSalary(c){
  if(!c||typeof c!=='object')return null
  const period=String(c.period||'').trim().toLowerCase()
  if(!['hour','day','week','month','year'].includes(period))return null
  const unit=String(c.currency||'').trim().toUpperCase()
  if(!['IRR','IRT','USD','EUR'].includes(unit))return null
  const min=changeNumber(c.min),max=changeNumber(c.max)
  if(!(min>0&&max>=min&&max<=Number.MAX_SAFE_INTEGER))return null
  const factor=unit==='IRR'?10:1
  return {min:min/factor,max:max/factor,currency:unit==='IRR'?'IRT':unit,period}
}
function captureJobFacts(job){
  if(!job||typeof job!=='object')return {}
  const facts={}
  for(const key of ['title','city']){
    const s=changeText(job[key],key==='city'?80:160)
    if(s)facts[key]=s
  }
  if(['remote','hybrid','onsite'].includes(job.workMode))facts.workMode=job.workMode
  else if(!job.workMode&&job.remote===true)facts.workMode='remote'
  const req=job.requirements||job
  if(['full-time','part-time'].includes(req.employmentType))facts.employmentType=req.employmentType
  const years=changeNumber(req.minYears)
  if(years!==null&&years>=0&&years<=50)facts.minYears=Math.round(years*12)/12
  const pay=changeSalary(job.compensation)
  if(pay)facts.compensation=pay
  if(typeof job.expiresAt==='string'&&/^\d{4}-\d\d-\d\d(?:T|$)/.test(job.expiresAt)&&Number.isFinite(Date.parse(job.expiresAt))){
    facts.expiresAt=new Date(job.expiresAt).toISOString()
  }
  return facts
}

function changedJobFacts(snapshot,current){
  if(!snapshot||!current||current.closed||current.expired)return []
  const old=captureJobFacts(snapshot),now=captureJobFacts(current)
  const words={remote:'دورکار',hybrid:'ترکیبی',onsite:'حضوری','full-time':'تمام‌وقت','part-time':'پاره‌وقت',
    IRT:'تومان',USD:'دلار',EUR:'یورو',hour:'ساعتی',day:'روزانه',week:'هفتگی',month:'ماهانه',year:'سالانه'}
  const labels={title:'عنوان',city:'شهر',workMode:'شیوهٔ حضور',employmentType:'نوع همکاری',
    minYears:'حداقل سابقه',compensation:'حقوق',expiresAt:'مهلت درخواست'}
  const num=n=>n.toLocaleString('fa-IR')
  const format=(k,v)=>{
    if(k==='compensation')return num(v.min)+(v.min===v.max?'':' تا '+num(v.max))+' '+words[v.currency]+' '+words[v.period]
    if(k==='expiresAt')return new Date(v).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'})
    if(k==='minYears')return Number.isInteger(v)?num(v)+' سال':num(Math.round(v*12))+' ماه'
    if(k==='title'||k==='city')return v
    return words[v]
  }
  const changes=[]
  for(const [key,label] of Object.entries(labels)){
    const a=old[key],b=now[key]
    if(a===undefined||b===undefined)continue
    if(key==='compensation'&&(a.currency!==b.currency||a.period!==b.period))continue
    const before=format(key,a),after=format(key,b)
    if(before.toLowerCase()!==after.toLowerCase())changes.push({key,label,before,after})
  }
  return changes
}

function jobChangesControl({track,current,onAccept}){
  if(!track||!current||current.closed||current.expired||current.validated===false)return null
  if(!track.url||track.url!==current.url)return null
  if((track.saveKey||track.url)!==(current.saveKey||current.url))return null
  if((track.applyOnBoard||current.applyOnBoard)&&(!track.saveKey||track.saveKey===track.url))return null
  if(current.expiresAt&&Date.parse(current.expiresAt)<=Date.now())return null
  const checked=current.checkedAt||current.lastSeen
  if(checked&&!(Date.parse(checked)>Date.now()-86400000))return null
  const before=captureJobFacts(track.facts),now=captureJobFacts(current)
  if(!Object.keys(now).length)return null
  const legacy=!Object.keys(before).length
  const changes=changedJobFacts(before,now)
  if(!legacy&&!changes.length)return null
  const element=(tag,text)=>{
    const node=document.createElement(tag)
    node.textContent=text
    return node
  }
  const details=element('details','')
  details.setAttribute('data-job-changes','')
  const summary=element('summary',legacy?'ثبت مشخصات برای مقایسهٔ بعدی':changes.length.toLocaleString('fa-IR')+' تغییر در مشخصات آگهی')
  details.append(summary)
  if(!legacy){
    const list=element('ul','')
    for(const item of changes){
      const li=element('li',item.label+' از ')
      li.append(element('bdi',item.before),' به ',element('bdi',item.after))
      list.append(li)
    }
    details.append(list)
  }
  details.append(element('p',legacy?
    'فقط مشخصات عمومی فعلی مانند شهر، شرایط کار، حقوق و مهلت، همراه این پیگیری در مرورگر ذخیره می‌شود.':
    'این تفاوت‌ها نسبت به آخرین نسخهٔ ثبت‌شده است و ممکن است از اصلاح اطلاعات منبع باشد. با تأیید، فقط موارد بالا مبنای مقایسهٔ بعدی می‌شوند.'))
  const save=element('button',legacy?'ذخیرهٔ مشخصات در مرورگر':'تأیید تغییرات و به‌روزرسانی مقایسه')
  save.type='button'
  save.setAttribute(legacy?'data-start-changes':'data-accept-changes','')
  save.onclick=()=>{
    if(save.disabled)return
    const next=legacy?now:{...before}
    for(const item of changes)next[item.key]=now[item.key]
    save.disabled=true
    if(!onAccept(next))save.disabled=false
  }
  details.append(save)
  return details
}

export { captureJobFacts, changedJobFacts, jobChangesControl }
