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
  function draw(){
    const a=data,language={fa:'فارسی',en:'انگلیسی',mixed:'فارسی و انگلیسی'}[a.language];
    const fieldsNow={prole:a.role||'',pskills:(a.skills||[]).join('، '),pyears:a.years??'',pcity:a.city||'',plevel:a.seniority||''};
    for(const id of fields)if(!touched.has(id))$(id).value=fieldsNow[id];
    msg('extraction',[language,a.approximateYears&&!touched.has('pyears')?'سابقهٔ مرتبط تقریبی است':'',...(a.warnings||[])].filter(Boolean).join(' · '));
    msg('readout',raw?[$('prole').value.trim()||'عنوان نامشخص',fa(splitSkills($('pskills').value).length)+' مهارت'].join(' · '):'');
    const ranges=a.intervals||[];
    msg('dates',raw?(ranges.length?'بازه‌ها · '+ranges.map(v=>[v.role,v.start+' تا '+v.end,v.approximate?'تقریبی':''].filter(Boolean).join(' ')).join('، '):'بازهٔ مطمئن پیدا نشد. سابقهٔ مرتبط را خودت وارد کن.'):'');
    msg('unconfirmed',[a.negated?.length?'نفی شده · '+a.negated.join('، '):'',a.learning?.length?'در حال یادگیری · '+a.learning.join('، '):''].filter(Boolean).join(' · '));
    $('restore').hidden=!modified&&!touched.size;
    msg('sectionNote',modified?'متن بخش‌ها برای جست‌وجو جایگزین نسخهٔ اصلی شد.':'')
  }
  function reset(body){
    clearTimeout(timer);dirty=false;touched.clear();modified=false;original=raw=body;
    data=body?parse(body):{};
    for(const name of names)$('section-'+name).value=data.sections?.[name]||'';
    if(body&&!names.some(name=>$('section-'+name).value))$('section-header').value=body;
    $('sections').open=false;
    msg('originalText','');$('original').open=false;
    draw();
    return data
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
    msg('sectionNote','عنوان، مهارت و سابقه دوباره از متن خوانده شدند.')
  }
  function current(){
    rebuild();
    const p={...data};
    if(touched.size){
      const years=$('pyears').value.trim();
      Object.assign(p,{role:$('prole').value.trim(),skills:splitSkills($('pskills').value),
        years:years?Number(digits(years)):null,city:$('pcity').value.trim(),seniority:$('plevel').value,
        fieldEdits:[...touched],edited:true})
    }
    return p
  }
  return {reset,edit,current,reparse,text:()=>{rebuild();return raw},clear:()=>reset('')}
}

// Only vocabulary constants can leave the page. Never serialize the profile or a job object.
function createSemantic({$,msg,fa,clean,roleIndex,canonicalSkillIndex,paint}){
  const roles=new Map(roleIndex.flatMap(([,items])=>items.map(([s])=>[clean(s),s])));
  const skills=new Map(canonicalSkillIndex);
  let key='',payload=null,active=null,scores=null;
  function reset(){
    active?.abort();active=null;scores=null;payload=null;key='';
    $('semanticOpt').disabled=false;$('semanticReset').hidden=true;
    $('semantic').hidden=true;$('semantic').open=false;
    msg('semanticTerms','');msg('semanticStatus','')
  }
  function order(rows,p,target,filters){
    if(!p||document.documentElement.dataset.kcSemantic!=='enabled'){reset();return rows}
    const role=roles.get(clean(target||p.role||''))||'';
    const blocked=new Set([...(p.learning||[]),...(p.negated||[])].map(x=>skills.get(clean(x))));
    const terms=[...new Set((p.skills||[]).map(x=>skills.get(clean(x))).filter(s=>s&&!blocked.has(s)))].slice(0,10);
    const top=rows.slice(0,8),ids=top.map(r=>r.j.publicId);
    if((!role&&!terms.length)||ids.length<2||new Set(ids).size!==ids.length||ids.some(x=>typeof x!=='string'||!x)){
      reset();return rows
    }
    const next={consent:true,role,skills:terms,ids};
    const nextKey=JSON.stringify([next,filters,top.map(x=>[x.j.title,x.j.description,x.score,x.pref])]);
    if(nextKey!==key){
      reset();key=nextKey;payload=next;
      $('semantic').hidden=false;
      msg('semanticTerms',[role,terms.join('، '),'شناسهٔ '+fa(ids.length)+' آگهی نخست'].filter(Boolean).join(' · '))
    }
    if(!scores)return rows;
    const bonus=r=>8*scores.get(r.j.publicId);
    const adjusted=top.slice().sort((a,b)=>(b.score+b.pref+bonus(b))-(a.score+a.pref+bonus(a)));
    for(const r of adjusted)r.semantic=true;
    return adjusted.concat(rows.slice(ids.length))
  }
  $('semanticOpt').onclick=async()=>{
    if(document.documentElement.dataset.kcSemantic!=='enabled'||!payload||active||scores||$('semantic').hidden||!$('semantic').open)return;
    const body=payload;
    const ctrl=new AbortController();active=ctrl;
    const timeout=setTimeout(()=>ctrl.abort(),8000);
    $('semanticOpt').disabled=true;$('semanticReset').hidden=false;
    msg('semanticReset','لغو بررسی');$('semanticReset').focus({preventScroll:true});msg('semanticStatus','در حال بررسی شباهت معنایی…');
    try{
      const response=await fetch('/api/semantic',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctrl.signal});
      const result=await response.json();
      if(ctrl.signal.aborted||!response.ok||result?.ok!==true||!Array.isArray(result.scores)||result.scores.length!==body.ids.length||
          !result.scores.every((s,i)=>s?.id===body.ids[i]&&Number.isFinite(s.similarity)&&s.similarity>=0&&s.similarity<=1))
        throw Error(result?.reason||'unavailable');
      if(active!==ctrl||body!==payload)return;
      scores=new Map(result.scores.map(s=>[s.id,s.similarity]));
      msg('semanticStatus','شباهت معنایی برای '+fa(scores.size)+' آگهی در ترتیب لحاظ شد. ممکن است ترتیب ثابت بماند.');
      msg('semanticReset','بازگشت به ترتیب عادی');
      paint()
    }catch(error){
      if(active!==ctrl||body!==payload)return;
      const why=ctrl.signal.aborted||error.message==='timeout'?'مهلت بررسی تمام شد.':error.message==='limited'?'سهمیهٔ بررسی فعلاً در دسترس نیست.':error.message==='stale'?'آگهی‌ها تغییر کرده‌اند.':'بررسی معنایی در دسترس نیست.';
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
    msg('semanticStatus','ترتیب عادی نمایش داده می‌شود.');paint();$('semanticOpt').focus()
  };
  return {reset,order}
}
export { createIntake, createSemantic }
