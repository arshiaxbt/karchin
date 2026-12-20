/* Keep the original selects as the source of truth for labels, validation
 * and change handlers. A single top-layer picker also serves dynamic cards. */
;(function installChoiceMenus(){
 const app=document.getElementById('karchin');
 if(!app||!('showPopover' in HTMLElement.prototype))return;

 const panel=document.createElement('div');
 panel.id='kc-choice-menu';
 panel.popover='manual';
 panel.dir='rtl';
 panel.innerHTML='<div class="kc-choice-search">'+
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5" stroke-linecap="round"/></svg>'+
  '<input id="kc-choice-query" type="text" role="combobox" aria-controls="kc-choice-list" aria-autocomplete="list" aria-expanded="true" autocomplete="off" spellcheck="false" enterkeyhint="done">'+
  '</div><div id="kc-choice-list" tabindex="-1" role="listbox"></div>'+
  '<p class="kc-choice-empty" role="status" hidden>گزینه‌ای پیدا نشد</p>';
 const head=panel.firstElementChild,query=head.querySelector('input'),list=head.nextElementSibling;
 const empty=panel.lastElementChild;
 let control=null,field=null,active=null,frame=0,searchPrefix='',typedAt=0;
 const optionsObserver=new MutationObserver(()=>{if(control)render()});
 const fold=s=>s.normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک')
  .replace(/[آأإ]/g,'ا').replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15))
  .replace(/[\s‌‍ـً-ْ]/g,'');

 function close(restore=true){
  if(!control)return;
  const previous=control;
  control=null;active=null;
  optionsObserver.disconnect();
  cancelAnimationFrame(frame);frame=0;
  panel.hidePopover();
  panel.remove();
  previous.removeAttribute('aria-expanded');
  previous.removeAttribute('aria-controls');
  if(restore&&previous.isConnected)previous.focus({preventScroll:true});
 }
 function position(){
  if(!control)return;
  const r=control.getBoundingClientRect();
  const v=window.visualViewport;
  const vw=v?.width||document.documentElement.clientWidth;
  const vh=v?.height||document.documentElement.clientHeight;
  const x=v?.offsetLeft||0,y=v?.offsetTop||0;
  if(!r.width||r.bottom<0||r.top>innerHeight){close(false);return}
  const above=r.top-y-16,below=y+vh-r.bottom-16;
  const desired=Math.min(334,list.scrollHeight+head.offsetHeight+empty.offsetHeight+14);
  const up=below<desired&&above>below;
  // A soft keyboard or high zoom can leave no useful space by the anchor.
  const floating=Math.max(above,below)<Math.min(180,desired);
  const span=Math.min(vw-20,Math.max(r.width,head.hidden?192:288));
  const top=floating?y+vh-10:up?r.top-6:r.bottom+6;
  panel.style.width=span+'px';
  panel.style.maxHeight=Math.min(334,floating?vh-20:up?above:below)+'px';
  panel.style.left=Math.max(x+10,Math.min(x+vw-span-10,r.right-span))+'px';
  panel.style.top=(top-(up||floating?panel.offsetHeight:0))+'px';
  panel.dataset.side=up||floating?'above':'below';
 }
 function reposition(e){
  if(!control||frame||e.target===list)return;
  frame=requestAnimationFrame(()=>{frame=0;position()});
 }
 function highlight(row){
  active?.removeAttribute('data-current');
  active=row;
  if(!row){field.removeAttribute('aria-activedescendant');return}
  row.setAttribute('data-current','');
  field.setAttribute('aria-activedescendant',row.id);
  const y=row.offsetTop;
  if(y<list.scrollTop)list.scrollTop=y;
  else if(y+row.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=y+row.offsetHeight-list.clientHeight;
 }
 function render(){
  const target=fold(query.value),items=document.createDocumentFragment();
  let selected=null;
  for(const opt of control.options){
   if(opt.hidden||opt.matches(':disabled')||!fold(opt.label).includes(target))continue;
   const row=document.createElement('div');
   row.id='kc-choice-'+opt.index;
   row.dataset.index=opt.index;
   row.setAttribute('role','option');
   row.setAttribute('aria-selected',String(opt.selected));
   row.textContent=opt.label;
   if(opt.selected)selected=row;
   items.append(row);
  }
  list.replaceChildren(items);
  empty.hidden=!!list.childElementCount;
  position();
  highlight((target?null:selected)||list.firstElementChild);
 }
 function choose(row){
  if(!row||!control)return;
  const select=control,index=Number(row.dataset.index);
  close();
  if(index===select.selectedIndex||!select.options[index])return;
  select.selectedIndex=index;
  select.dispatchEvent(new Event('input',{bubbles:true}));
  select.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function show(select){
  close(false);
  control=select;
  const city=/^kc-city(?:-quick)?$/.test(select.id);
  const title=select.getAttribute('aria-label')||select.labels?.[0]?.firstChild?.textContent?.trim()||'انتخاب';
  head.hidden=!city&&select.length<10;
  field=head.hidden?list:query;
  query.placeholder=city?'جست‌وجوی شهر':'جست‌وجو';
  query.value='';searchPrefix='';
  query.setAttribute('aria-label',query.placeholder);
  list.setAttribute('aria-label',title);
  select.setAttribute('aria-expanded','true');
  select.setAttribute('aria-controls',list.id);
  (select.closest('dialog[open]')||app).append(panel);
  panel.showPopover();
  render();
  if(!control)return;
  field.focus({preventScroll:true});
  optionsObserver.observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','label','hidden']});
 }
 function eligible(el){
  return el instanceof HTMLSelectElement&&app.contains(el)&&!el.multiple&&el.size<2&&
   !el.matches(':disabled')&&!matchMedia('(forced-colors: active)').matches;
 }
 function typeAhead(key){
  if(field===query){query.value=key;render();return}
  const now=performance.now();
  searchPrefix=(now-typedAt<650?searchPrefix:'')+fold(key);
  typedAt=now;
  const row=Array.from(list.children).find(el=>fold(el.textContent).startsWith(searchPrefix));
  if(row)highlight(row);
 }
 query.addEventListener('input',render);
 list.addEventListener('mousedown',e=>e.preventDefault());
 list.addEventListener('click',e=>choose(e.target.closest('[role=option]')));
 app.addEventListener('mousedown',e=>{
  if(e.button===0&&eligible(e.target))e.preventDefault();
 },true);
 app.addEventListener('click',e=>{
  if(!eligible(e.target))return;
  e.preventDefault();
  if(control===e.target)close();else show(e.target);
 },true);
 document.addEventListener('pointerdown',e=>{
  if(control&&control!==e.target&&!panel.contains(e.target))close(false);
 },true);
 document.addEventListener('focusin',e=>{
  if(control&&!panel.contains(e.target))close(false);
 },true);
 window.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  const printable=e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey;
  if(!control){
   if(!eligible(e.target)||!(['Enter',' ','ArrowUp','ArrowDown','F4','Home','End'].includes(e.key)||printable))return;
   e.preventDefault();
   show(e.target);
   if(!control||['Enter',' ','F4'].includes(e.key)||e.altKey)return;
  }
  if(e.key==='Tab'){close();return}
  if(e.key==='Escape'){
   e.preventDefault();e.stopPropagation();close();return;
  }
  if(e.key==='Enter'||(field===list&&e.key===' ')){
   e.preventDefault();choose(active);return;
  }
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();
   const next=e.key==='ArrowDown'?active?.nextElementSibling:active?.previousElementSibling;
   highlight(next||active||list.firstElementChild);
  }else if((field===list||!query.value)&&['Home','End'].includes(e.key)){
   e.preventDefault();highlight(e.key==='Home'?list.firstElementChild:list.lastElementChild);
  }else if(printable&&(field===list||e.target===control)){
   e.preventDefault();typeAhead(e.key);
  }
 },true);
 document.addEventListener('scroll',reposition,true);
 window.addEventListener('resize',reposition);
 window.visualViewport?.addEventListener('resize',reposition);
 window.visualViewport?.addEventListener('scroll',reposition);
 window.addEventListener('popstate',()=>close(false));
 window.addEventListener('pagehide',()=>close(false));
 document.addEventListener('close',e=>{if(control&&e.target.contains(panel))close(false)},true);
})();
