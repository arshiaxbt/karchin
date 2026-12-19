// The original source controls stay untouched. A new source discards all overrides.
function createIntake({$,msg,fa,node,parse,withoutLinks,splitSkills,digits,changed}) {
  const sections={
    header:['سربرگ',''],summary:['خلاصه','Summary'],objective:['هدف شغلی','Objective'],
    experience:['سوابق شغلی','Work Experience'],
    skills:['مهارت‌ها','Skills'],learning:['در حال یادگیری','Learning'],
    education:['تحصیلات','Education'],projects:['پروژه‌ها','Projects'],
    certifications:['گواهی‌ها','Certificates'],languages:['زبان‌ها','Languages'],other:['سایر','Other']
  };
  const names=Object.keys(sections),fields=['prole','pskills','pyears','pcity','plevel'];
  const touched=new Set();
  let original='',raw='',data={},modified=false,timer,dirty=false;
  for(const name of names){
    const label=node('label',sections[name][0],'field');
    const box=node('textarea',null);
    box.id='kc-section-'+name;box.dir='auto';box.spellcheck=false;box.autocomplete='off';
    box.rows=name==='experience'?5:3;box.maxLength=400000;
    label.append(box);$('sectionFields').append(label)
  }
  function computeSummary(fileName=''){
    const role=String($('prole').value??'').trim();
    const skills=splitSkills(String($('pskills').value??''));
    const skillCount=skills.length;
    const yearsRaw=String($('pyears').value??'').trim();
    const years=yearsRaw?Number(digits(yearsRaw)):(data.years??null);
    const city=String($('pcity').value??'').trim();
    const wordCount=raw?(raw.match(/[\p{L}\p{N}]+/gu)||[]).length:0;
    const quality=!wordCount?'empty':(role&&skillCount>=3&&(wordCount>=35||years!==null)||role&&skillCount>=4&&wordCount>=15)?'strong':((role||skillCount>=2)&&wordCount>=5)?'good':'sparse';
    const label=[fileName,skillCount?fa(skillCount)+' مهارت':wordCount?fa(wordCount)+' واژه':'',role].filter(Boolean).join(' · ');
    return {role,skills,skillCount,years:Number.isFinite(years)?years:null,city,wordCount,quality,label}
  }
  function draw(){
    const a=data,language={fa:'فارسی',en:'انگلیسی',mixed:'فارسی و انگلیسی'}[a.language];
    const fieldsNow={prole:a.role||'',pskills:(a.skills||[]).join('، '),pyears:a.years??'',pcity:a.city||'',plevel:a.seniority||''};
    for(const id of fields)if(!touched.has(id))$(id).value=fieldsNow[id];
    msg('extraction',[language,a.approximateYears&&!touched.has('pyears')?'سابقه تقریبی است':'',...(a.warnings||[])].filter(Boolean).join(' · '));
    msg('readout',raw?[$('prole').value.trim()||'عنوان نامشخص',fa(splitSkills($('pskills').value).length)+' مهارت'].join(' · '):'');
    const ranges=a.intervals||[];
    msg('dates',raw?(ranges.length?'بازه‌ها · '+ranges.map(v=>[v.role,v.start+' تا '+v.end,v.approximate?'تقریبی':''].filter(Boolean).join(' ')).join('، '):'بازهٔ دقیق نیست؛ سابقه را وارد کن.'):'');
    msg('unconfirmed',[a.negated?.length?'نفی شده · '+a.negated.join('، '):'',a.learning?.length?'در حال یادگیری · '+a.learning.join('، '):''].filter(Boolean).join(' · '));
    $('restore').hidden=!modified&&!touched.size;
    msg('sectionNote',modified?'ویرایش بخش‌ها جایگزین نسخهٔ اصلی شد.': '')
  }
  function reset(body){
    clearTimeout(timer);dirty=false;touched.clear();modified=false;original=raw=body;
    data=body?parse(body):{};
    for(const name of names)$('section-'+name).value=data.sections?.[name]||'';
    if(body&&!names.some(name=>$('section-'+name).value))$('section-header').value=body;
    $('sections').open=false;
    msg('originalText','');$('original').open=false;
    draw();
    if(!body)return data;
    const s=computeSummary();
    return {...data,wordCount:s.wordCount,quality:s.quality}
  }
  function rebuild(){
    clearTimeout(timer);
    if(!dirty)return;
    const en=data.primaryLanguage==='en';
    raw=names.map(name=>{
      const content=withoutLinks($('section-'+name).value).trim();
      const heading=name==='header'?'':sections[name][en?1:0];
      return content?[heading,content].filter(Boolean).join('\n'):''
    }).filter(Boolean).join('\n\n');
    data=raw?parse(raw):{};
    dirty=false;draw()
  }
  $('original').ontoggle=()=>msg('originalText',$('original').open?original:'');
  function edit(event){
    const id=event.target.id.slice(3);
    if(fields.includes(id)){
      touched.add(id);$('restore').hidden=false;
      msg('readout',[$('prole').value.trim()||'عنوان نامشخص',fa(splitSkills($('pskills').value).length)+' مهارت'].join(' · '))
    }else if(id.startsWith('section-')){
      modified=dirty=true;clearTimeout(timer);
      timer=setTimeout(rebuild,300)
    }else return;
    changed()
  }
  function reparse(){
    touched.clear();
    if(dirty)rebuild();else{data=raw?parse(raw):{};draw()}
    msg('sectionNote','پروفایل دوباره از متن خوانده شد.')
  }
  function current(){
    rebuild();
    const s=computeSummary();
    const p={...data,wordCount:s.wordCount,quality:s.quality};
    if(touched.size){
      const years=$('pyears').value.trim();
      Object.assign(p,{role:$('prole').value.trim(),skills:splitSkills($('pskills').value),
        years:years?Number(digits(years)):null,city:$('pcity').value.trim(),seniority:$('plevel').value,
        fieldEdits:[...touched],edited:true})
    }
    return p
  }
  return {reset,edit,current,reparse,summary:(fileName='')=>{rebuild();return computeSummary(fileName)},text:()=>{rebuild();return raw},clear:()=>reset('')}
}

// Only vocabulary constants can leave the page. Never serialize the profile or a job object.
function createSemantic({$,msg,fa,clean,roleIndex,canonicalSkillIndex,paint}){
  const roles=new Map(roleIndex.flatMap(([,items])=>items.map(([s])=>[clean(s),s])));
  const skills=new Map(canonicalSkillIndex);
  let key='',payload=null,active=null,scores=null,catalog=new Set();
  function reset(){
    active?.abort();active=null;scores=null;payload=null;key='';catalog.clear();
    $('semanticOpt').disabled=false;$('semanticReset').hidden=true;
    $('semantic').hidden=true;$('semantic').open=false;
    msg('semanticTerms','');msg('semanticStatus','')
  }
  // Match by stable public ID. No shortlist, query text or filters leave the page.
  function prepare(jobs,p,target){
    if(!p||document.documentElement.dataset.kcSemantic!=='enabled'){reset();return null}
    const role=roles.get(clean(target||p.role||''))||'';
    const blocked=new Set([...(p.learning||[]),...(p.negated||[])].map(x=>skills.get(clean(x))));
    const terms=[...new Set((p.skills||[]).map(x=>skills.get(clean(x))).filter(s=>s&&!blocked.has(s)))].slice(0,10);
    const ids=jobs.map(j=>j.publicId).filter(Boolean);
    if((!role&&!terms.length)||!ids.length){reset();return null}
    const next={consent:true,role,skills:terms,scope:'all'};
    const nextKey=JSON.stringify([next,target,ids]);
    if(nextKey!==key){
      reset();key=nextKey;payload=next;catalog=new Set(ids);
      $('semantic').hidden=false;
      msg('semanticTerms',[role,terms.join('، ')].filter(Boolean).join(' · '))
    }
    return scores
  }
  function parseScores(result){
    const {total,indexed,pending,scores:items}=result;
    if(![total,indexed,pending].every(n=>Number.isSafeInteger(n)&&n>=0)||
       total!==indexed+pending||!Array.isArray(items)||items.length!==indexed)
      throw Error('unavailable');
    const seen=new Set(),usable=new Map();
    for(const entry of items){
      if(!entry||typeof entry.id!=='string'||!entry.id||seen.has(entry.id)||
        !Number.isFinite(entry.similarity)||entry.similarity<0||entry.similarity>1)
          throw Error('unavailable');
      seen.add(entry.id);
      if(catalog.has(entry.id))usable.set(entry.id,entry.similarity)
    }
    if(!indexed)throw Error('indexing');
    if(!usable.size)throw Error('stale');
    return usable
  }
  $('semanticOpt').onclick=()=>run(false);
  async function run(automatic){
    if(document.documentElement.dataset.kcSemantic!=='enabled'||!payload||active||scores||$('semantic').hidden||!$('semantic').open)return;
    const body=payload;
    const ctrl=new AbortController();active=ctrl;
    const timeout=setTimeout(()=>ctrl.abort(),10000);
    $('semanticOpt').disabled=true;$('semanticReset').hidden=false;
    msg('semanticReset','لغو بررسی');if(!automatic)$('semanticReset').focus({preventScroll:true});msg('semanticStatus','در حال بررسی شباهت معنایی…');
    try{
      const response=await fetch('/api/semantic',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        referrerPolicy:'origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctrl.signal});
      const result=await response.json();
      if(active!==ctrl||body!==payload)return;
      if(ctrl.signal.aborted||!response.ok||result?.ok!==true)throw Error(result?.reason||'unavailable');
      scores=parseScores(result);
      const note=result.pending?' '+fa(result.pending)+' آگهی در حال آماده‌سازی است.':'';
      const drift=result.indexed!==scores.size||result.total!==catalog.size?' فهرست تغییر کرده؛ آگهی‌ها را به‌روز کن.':'';
      const fallback=scores.size<catalog.size?' بقیه با تطبیق عادی.':'';
      msg('semanticStatus','شباهت معنایی روی '+fa(scores.size)+' از '+fa(catalog.size)+' آگهی اعمال شد.'+note+drift+fallback);
      msg('semanticReset','بازگشت به ترتیب عادی');
      paint()
    }catch(error){
      if(active!==ctrl||body!==payload)return;
      const why=ctrl.signal.aborted||error.message==='timeout'?'مهلت بررسی تمام شد.':error.message==='limited'?'سهمیه فعلاً تمام است.':error.message==='indexing'?'آگهی‌ها در حال آماده‌سازی‌اند.':error.message==='stale'?'فهرست آگهی‌ها تغییر کرده.':'بررسی معنایی در دسترس نیست.';
      scores=null;msg('semanticStatus',why+' ترتیب عادی حفظ شد.');
      $('semanticOpt').disabled=false;
      if(document.activeElement===$('semanticReset'))$('semanticOpt').focus({preventScroll:true});
      $('semanticReset').hidden=true
    }finally{
      clearTimeout(timeout);if(active===ctrl)active=null
    }
  };
  $('semanticReset').onclick=()=>{
    active?.abort();active=null;scores=null;
    $('semanticOpt').disabled=false;$('semanticReset').hidden=true;
    msg('semanticStatus','ترتیب عادی فعال شد.');paint();$('semanticOpt').focus()
  };
  function searchApproved(){
    // The pre-search button explicitly covers both steps. Never replay it
    // when the profile, catalog or target subsequently changes.
    if(!payload||active||scores||$('semantic').hidden)return;
    $('semantic').open=true;
    return run(true)
  }
  return {reset,prepare,searchApproved}
}

// Consent applies to one run only. Capture only the allowlisted plan, not
// text fields. Invalidating a source immediately cancels an outstanding run.
function createDiscovery({$,msg,getPlan,ready,done}){
  let plan=null,active=null;
  function cancel(){
    active?.abort();active=null;
    $('discoverOpt').disabled=false;
    $('discoverStop').hidden=true;
    msg('discoverStatus','')
  }
  function clear(){
    cancel();plan=null;$('discover').hidden=true;msg('discoverTerms','')
  }
  function preview(){
    clear();
    if(document.documentElement.dataset.kcDiscover!=='enabled')return;
    plan=getPlan();
    if(!plan)return;
    $('discover').hidden=false;
    msg('discoverTerms',plan.terms.join('\n'))
  }
  $('discoverStop').onclick=()=>{
    cancel();msg('discoverStatus','تحلیل متوقف شد.');$('discoverOpt').focus()
  };
  $('discoverOpt').onclick=async()=>{
    if(!plan||active||$('discover').hidden||document.documentElement.dataset.kcDiscover!=='enabled'||!ready())return;
    const current=getPlan();
    if(!current||JSON.stringify(current.body)!==JSON.stringify(plan.body)){preview();return}
    const ctrl=new AbortController();active=ctrl;
    const timeout=setTimeout(()=>ctrl.abort(),12000);
    $('discoverOpt').disabled=true;$('discoverStop').hidden=false;
    msg('discoverStatus','در حال بررسی مسیرهای شغلی…');
    let outcome={failed:true,description:'تحلیل در دسترس نبود؛ جست‌وجوی عادی انجام شد.'};
    try{
      const response=await fetch('/api/discover',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        referrerPolicy:'origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(current.body),signal:ctrl.signal});
      const result=await response.json();
      if(ctrl.signal.aborted)throw Error('timeout');
      const report=response.ok&&current.read(result);
      if(report)outcome=report;
      else if(result?.reason==='insufficient')outcome.description='شواهد کافی نیست؛ جست‌وجوی عادی انجام شد.';
      else if(result?.reason==='limited')outcome.description='سهمیه کافی نیست؛ جست‌وجوی عادی انجام شد.'
    }catch{
      if(ctrl.signal.aborted)outcome.description='مهلت تمام شد؛ جست‌وجوی عادی انجام شد.'
    }finally{
      clearTimeout(timeout)
    }
    if(active!==ctrl)return;
    cancel();
    if(!ready()||JSON.stringify(getPlan()?.body)!==JSON.stringify(current.body)){preview();return}
    done(outcome)
  };
  return {clear,preview,cancel}
}
export { createIntake, createSemantic, createDiscovery }
