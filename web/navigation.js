/* In-page navigation. Only public vacancy identifiers and view flags may
 * survive reload. Never serialize a CV, a match explanation or intake fields. */
const pagePaths={start:'/',results:'/results',saved:'/saved',compare:'/compare',history:'/history',review:'/review',share:'/share',connect:'/connect'};
const pageNames={results:'فرصت‌های شغلی',saved:'ذخیره‌شده‌ها',compare:'مقایسه',history:'کنارگذاشته‌ها',connect:'اتصال به AI',review:'بررسی رزومه',share:'کارت اشتراک',job:'آگهی شغلی'};
const originalTitle=document.title;
const dialogs={connect:mcpDialog,share:shareDialog,review:roastDialog};
let routing=false,restoredOrder=null,initialRoute=true,leavingOverlay=false;
const idCache=new WeakMap();
function publicKey(j){
 if(idCache.has(j))return idCache.get(j);
 let id=j.publicId;
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(id||'')){
  // Some older sources have only a canonical application URL.
  let a=2166136261,b=5381;
  for(const c of j.saveKey){const n=c.codePointAt(0);a=Math.imul(a^n,16777619);b=Math.imul(b,33)^n}
  id='legacy-'+(a>>>0).toString(36)+'-'+(b>>>0).toString(36);
 }
 idCache.set(j,id);
 return id;
}
const jobPath=j=>'/job/'+publicKey(j);
function routeName(){
 const path=location.pathname.replace(/\/+$/,'')||'/';
 return path.startsWith('/job/')?'job':Object.keys(pagePaths).find(k=>pagePaths[k]===path)||'start';
}
function routeTitle(view,j){
 document.title=view==='start'?originalTitle:((view==='job'&&j?j.title:pageNames[view])+' | کارچین');
 $('saved').toggleAttribute('data-active',view==='saved');
 $('mcp-open').toggleAttribute('data-active',view==='connect');
}
function compareIds(){
 return selection.map(k=>jobs.find(j=>j.saveKey===k)).filter(Boolean).map(publicKey);
}
function writeRoute(view,j=null,replace=false){
 if(routing)return;
 const url=view==='job'?jobPath(j):pagePaths[view];
 if(!url)return;
 // A dialog may hand off to another (review → share). Closing the
 // second one should lead to the page, without reopening the first.
 const same=location.pathname===url||Object.hasOwn(dialogs,routeName());
 const next={kcView:view,from:replace||same?history.state?.from:location.pathname,
  base:showing,compare:compareIds()};
 if(view==='review'&&j)next.target=publicKey(j);
 try{history[replace||same?'replaceState':'pushState'](next,'',url)}catch{}
 routeTitle(view,j);
}
function rememberList(){
 if(showing!=='results'||routeName()!=='results'||!history.state)return;
 const state={...history.state,compare:compareIds(),limit:max};
 // Reload can restore public IDs on the current page, never the whole
 // résumé-derived semantic ordering or any private discipline labels.
 if(bySimilarity){state.ids=rendered.slice(max-pageSize,max).map(r=>publicKey(r.j));state.limit=pageSize}
 else if(query||restoredOrder)state.ids=rendered.map(r=>publicKey(r.j));
 else delete state.ids;
 // Only selections from public dropdowns go in the address. Free text stays private.
 const params=new URLSearchParams(location.search);
 for(const name of ['city','citywide','citymode','type','sort','haspay'])params.delete(name);
 if(prefs.explicitCity&&prefs.city){
  params.set('city',prefs.city);
  if(prefs.citymode==='prefer')params.set('citymode','prefer');
  if(includeRemoteOrUnknown)params.set('citywide','1');
 }
 if(jobTypeFilter!=='all')params.set('type',jobTypeFilter);
 if(sortMode!=='score')params.set('sort',sortMode);
 if(onlyWithPay)params.set('haspay','1');
 const qs=params.toString();
 try{history.replaceState(state,'','/results'+(qs?'?'+qs:''))}catch{}
}
function rememberComparison(){
 if(routing||!history.state||!jobs.length)return;
 const compare=compareIds();
 if(JSON.stringify(compare)!==JSON.stringify(history.state.compare)){
  try{history.replaceState({...history.state,compare},'')}catch{}
 }
}
function rememberJob(r){
 if(routing)return;
 if(showing==='results')rememberList();
 writeRoute('job',r.j);
}
function leaveOverlay(view){
 if(routing||routeName()!==view)return;
 if(history.state?.from){
  if(!leavingOverlay){leavingOverlay=true;history.back()}
  return;
 }
 writeRoute(showing==='job'?'start':showing,null,true);
}
for(const [view,dlg] of Object.entries(dialogs)){
 dlg.addEventListener('close',()=>{if(!dlg.open)leaveOverlay(view)});
}
detailSheet.addEventListener('close',()=>{
 if(!detailSheet.open&&!isDesktopSplit()&&showing==='results')leaveOverlay('job');
});
function standaloneJob(j){
 place('job',{push:false});
 const box=$('altbody');box.replaceChildren();
 msg('alttitle','جزئیات آگهی');
 if(!j){
  const blank=node('div',null,'folio-empty');
  blank.append(node('h3',net==='loading'?'در حال دریافت آگهی…':net==='offline'?'اتصال برقرار نشد':'این آگهی دیگر در دسترس نیست'));
  if(net!=='loading')blank.append(button('انتخاب رزومه',home,'action'));
  box.append(blank);return;
 }
 const row=rendered.find(r=>r.j.saveKey===j.saveKey)||{j};
 box.append(buildDetailContent(row));
}
function restoreList(state){
 if(!query){
  if(Array.isArray(state.ids))restoredOrder=new Map(state.ids.map((id,i)=>[id,i]));
 }
 if(!bySimilarity)max=Math.max(max,Math.min(Number(state.limit)||pageSize,jobs.length));
 const needsPaint=showing!=='results'||!$('list').children.length||initialRoute;
 place('results',{push:false});
 if(needsPaint){filtersFrom(prefs);syncTypeButtons();paint()}
}
function routeToLocation(){
 let view=routeName();
 const state=history.state||{};
 if(view==='results'&&!query&&!location.search&&!Array.isArray(state.ids)){
  view='start';
  history.replaceState({kcView:view},'','/');
 }
 const was=showing;
 const jobId=location.pathname.split('/')[2];
 const j=view==='job'?jobs.find(item=>publicKey(item)===jobId):null;
 routing=true;
 try{
  for(const el of Object.values(dialogs))if(el.open)el.close();
  if(detailSheet.open&&view!=='job')detailSheet.close();
  if(initialRoute&&state.compare?.length)selection=state.compare.map(id=>jobs.find(x=>publicKey(x)===id)?.saveKey).filter(Boolean).slice(0,3);
  if(view==='start'){
   place('start',{push:false});
   window.scrollTo(0,0);
  }else if(view==='results'){
   if(location.search&&!query){hydratedFromURL=false;hydrateFromURL()}
   restoreList(state);
   const first=rendered[bySimilarity?max-pageSize:0];
   if(was==='results'&&first&&selectedJobKey!==first.j.saveKey){
    selectedJobKey=first.j.saveKey;renderDetailPane(false);
   }
   if(was!=='results')requestAnimationFrame(()=>{prevFocus?.focus?.({preventScroll:true});window.scrollTo(0,prevScroll)});
  }else if(view==='job'){
   if(state.base==='results'&&(query||prefs.role||restoredOrder||rendered.length)){
    restoreList(state);
   }
   const row=showing==='results'&&j&&rendered.find(r=>r.j===j);
   if(!row)standaloneJob(j);
   else{
    selectedJobKey=j.saveKey;
    if(isDesktopSplit())renderDetailPane(true);
    else openDetailSheet(row,[...$('list').querySelectorAll('article')].find(el=>el.dataset.saveKey===j.saveKey)?.querySelector('.folio-position'));
   }
  }else if(Object.hasOwn(dialogs,view)){
   if(state.base==='results'&&showing!=='results')restoreList(state);
   if(view==='connect')openMcpModal($('mcp-open'));
   if(view==='review')openRoastModal(jobs.find(x=>publicKey(x)===state.target)||null);
   if(view==='share'){
    if(rendered.length||query||shareSourceOverride)openShareModal($('sharecard'),shareSourceOverride);
    else{
     place('share',{push:false});msg('alttitle','کارت اشتراک');
     const blank=node('div',null,'folio-empty');
     blank.append(node('h3','برای ساخت کارت، اول رزومه‌ات را اضافه کن.'),button('انتخاب رزومه',home,'action'));
     $('altbody').replaceChildren(blank);
    }
   }
  }else{
   if(was==='results'||was==='start')remember();
   place(view,{push:false});renderAlt();focus('alttitle');
  }
  stats();routeTitle(view,j);
 }finally{routing=false}
}
function initRoutes(){
 if(!initialRoute)return;
 const view=routeName();
 if(!history.state?.kcView){
  try{history.replaceState({kcView:view},'')}catch{}
 }
 if(view==='start')hydrateFromURL();
 else routeToLocation();
 initialRoute=false;
 root.removeAttribute('data-routing');
}
window.addEventListener('popstate',()=>{
 leavingOverlay=false;
 ++searchEpoch;waitingForFeed=null;
 routeToLocation();
});
