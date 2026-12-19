// Deterministic, local intent extraction. It drafts settings; the user must approve.
function readIntent(message,previous={},lex={}){
  const n=value=>String(value||'').normalize('NFKC').replace(/\.net\b/gi,' dotnet ').replace(/[\u200c\u200d]/g,' ').replace(/[ك]/g,'ک').replace(/[يى]/g,'ی').replace(/آ/g,'ا').replace(/[\u064b-\u065f]/g,'').replace(/[۰-۹٠-٩]/g,d=>d.charCodeAt(0)&15).replace(/\s+/g,' ').trim().toLowerCase()
  const strip=s=>s.replace(/(?:https?:\/\/|www\.)[^\s]+|[\w.%+-]+@[\w.-]+\.\w+|(?:[+۰-۹٠-٩0-9][۰-۹٠-٩0-9 \-()]{8,})\d\b/ig,' ')
  const raw=strip(String(message||'').slice(0,1500)),text=n(raw)
  const result={role:'',city:'',level:'',mode:'',must:'',exclude:'',contract:'',wage:'',citymode:'prefer',levelmode:'prefer',modemode:'prefer',contractmode:'prefer',skills:[],...previous}
  const patch={},alerts=[]
  const set=(key,v)=>{result[key]=v;patch[key]=v}
  const terms=(data,str=text)=>{
    const src=' '+str.replace(/[،,؛;.:!?؟()[\]"«»]/g,' ').replace(/\s+/g,' ')+' '
    return data.map(([label,phrase])=>{
      const t=n(phrase).replace(/[،,؛;.:!?؟()[\]"«»]/g,' ').replace(/\s+/g,' ')
      return {label,t,pos:t?src.indexOf(' '+t+' '):-1}
    }).filter(x=>x.pos>=0).sort((a,b)=>a.pos-b.pos||b.t.length-a.t.length)
  }
  const defaultRoles=['مدیر محصول','کارشناس فروش تلفنی','کارشناس فروش','تحلیلگر داده','مهندس داده','حسابدار','طراح محصول','مهندس نرم افزار','توسعه دهنده فرانت اند','برنامه نویس اندروید','کارشناس تولید محتوا','کارشناس پشتیبانی','برنامه نویس','دواپس','کارشناس منابع انسانی','عکاس','کارشناس بازاریابی','مدیر پروژه','Data Analyst','Product Manager','Data Engineer','DevOps','Android developer','Frontend developer','Sales','Backend Developer','Accountant']
  const titles=[...defaultRoles,...(lex.roles||[])].filter(s=>s&&s.length>2)
  const titleTerms=[...new Set(titles)].map(s=>[s,s])
  const cityNames=[...'تهران مشهد اصفهان کرج شیراز تبریز اهواز قم کرمانشاه ارومیه رشت زاهدان همدان کرمان یزد اردبیل بندرعباس اراک زنجان سنندج قزوین خرم‌آباد گرگان ساری بجنورد بیرجند شهرکرد یاسوج ایلام سمنان بوشهر کیش قشم عسلویه آبادان کاشان بابل آمل پردیس دزفول'.split(' '),...(lex.cities||[])]
  const cityAliases={tehran:'تهران',mashhad:'مشهد',isfahan:'اصفهان',esfahan:'اصفهان',karaj:'کرج',shiraz:'شیراز',tabriz:'تبریز',ahvaz:'اهواز',ahwaz:'اهواز',qom:'قم',kermanshah:'کرمانشاه',urmia:'ارومیه',oromiyeh:'ارومیه',rasht:'رشت',zahedan:'زاهدان',hamedan:'همدان',hamadan:'همدان',kerman:'کرمان',yazd:'یزد',ardabil:'اردبیل',bandarabbas:'بندرعباس','bandar abbas':'بندرعباس',arak:'اراک',zanjan:'زنجان',sanandaj:'سنندج',qazvin:'قزوین',khorramabad:'خرم‌آباد','khorram abad':'خرم‌آباد',gorgan:'گرگان',sari:'ساری',bojnurd:'بجنورد',birjand:'بیرجند',shahrekord:'شهرکرد','shahre kord':'شهرکرد',yasuj:'یاسوج',ilam:'ایلام',semnan:'سمنان',bushehr:'بوشهر',kish:'کیش',qeshm:'قشم',asaluyeh:'عسلویه',abadan:'آبادان',kashan:'کاشان',babol:'بابل',amol:'آمل',pardis:'پردیس',dezful:'دزفول'}
  const places=[...new Set(cityNames)].map(s=>[s,s]).concat([['بندرعباس','بندر عباس'],['خرم‌آباد','خرم آباد'],['شهرکرد','شهر کرد']],Object.entries(cityAliases).map(([k,v])=>[v,k]))
  const lock=s=>/(?:^|\s)(فقط|تنها|حتما|ضروری|الزامی|اجباری|لازمه|باید|only|must|required)(?:\s|$)/i.test(s)?'must':'prefer'
  const clear=s=>/(?:فرق(?:ی)? ندارد|فرقی نداره|مهم نیست|محدودیت ندارم|حذف کن|لازم نیست|بدون محدودیت|anywhere|no preference)/.test(s)
  const negative=s=>/(?:نمی ?خوام|نمی ?خواهم|نباشد|نباشه|به جز|بجز|غیر از|ممنوع|exclude|except|avoid|not interested in)/.test(s)
  const split=raw.replace(/\.(?=\s|$)/g,'؛').replace(/(بلدم|بلد هستم|دارم|می‌کنم|کردم|نیستم|ندارم)\s+و\s+/g,'$1، ').replace(/\s+و\s+(?=فقط |حتما|ترجیح|حداقل |حضوری|دورکار|در حال یادگیری|دنبال|مسلط)/g,'، ').split(/[؛;\n،,!?؟]+|\s+(?:ولی|اما|بلکه|but|instead of)\s+/i).map(n).filter(Boolean)
  const roleHints=[],roleCorrections=[],excluded=new Set(String(previous.exclude||'').split(/[،,]/).map(x=>x.trim()).filter(Boolean))
  const modifiers=[['remote','دورکاری|دور کار|دورکار|دور کاری|ریموت|از راه دور|remote|work from home'],['hybrid','ترکیبی|هیبرید|هیبریدی|hybrid'],['onsite','حضوری|در محل|on site|onsite|on-site']]
  const levels=[['intern','کاراموز|کاراموزی|کار اموز|intern|internship'],['junior','جونیور|تازه کار|تازه‌کار|مبتدی|junior|entry level'],['mid','میانی|میدلول|مید لول|mid level|mid-level'],['senior','ارشد|سینیور|senior'],['lead','سرپرست|لید|lead'],['manager','سطح مدیر|سطح مدیریت|management level']]
  const contracts=[['full-time','تمام وقت|تماموقت|full time|full-time'],['part-time','پاره وقت|پاره‌وقت|پارهوقت|part-time|part time']]
  const termsFor=groups=>groups.flatMap(([k,aliases])=>aliases.split('|').map(s=>[k,s]))
  const declared=new Map((previous.skills||[]).map(t=>[n(t),t]))
  const tools=Object.entries({
    SQL:'اس کیو ال',Python:'پایتون',CRM:'سی ار ام',Excel:'اکسل',React:'ری اکت',JavaScript:'جاوا اسکریپت',
    TypeScript:'تایپ اسکریپت','Next.js':'نکست جی اس',Vue:'ویو جی اس',Django:'جنگو',Laravel:'لاراول',
    PHP:'پی اچ پی',Flutter:'فلاتر',Go:'گولنگ','C#':'سی شارپ','.NET':'دات نت','SQL Server':'اس کیو ال سرور',
    PostgreSQL:'پستگرس',Kubernetes:'کوبرنتیز',Linux:'لینوکس',SEO:'سئو',WordPress:'وردپرس',
    Illustrator:'ایلوستریتور',AutoCAD:'اتوکد',Java:'جاوا',Kotlin:'کاتلین',Docker:'داکر',Figma:'فیگما',
    Photoshop:'فتوشاپ','Power BI':'پاور بی ای','Machine Learning':'یادگیری ماشین',
    سپیدار:'سپیدار',حسابداری:'حسابداری',فروش:'فروش'
  })
  const extraSkillAliases=[['Next.js','nextjs'],['Vue','ویو'],['Vue','vuejs'],['Go','golang'],['Go','گو لنگ'],['.NET','داتنت'],['SQL Server','mssql'],['PostgreSQL','postgres'],['Kubernetes','k8s'],['Kubernetes','کوبرنتس'],['WordPress','ورد پرس'],['Illustrator','ایلاستریتور'],['سپیدار','sepidar'],['حسابداری','accounting'],['فروش','sales']]
  const skillTerms=tools.flatMap(([t,fa])=>[[t,t],[t,fa]]).concat(extraSkillAliases,(lex.skills||[]).map(s=>[s,s]))
  for(const original of split){
    let part=original.replace(/(?:به جای|بجای) [^ ]+ /,'')
    const forced=lock(part)
    const cities=terms(places,part)
    if(clear(part)&&/شهر|محل|مکان/.test(part))set('city','')
    else if(cities.length){
      if(negative(part)&&cities[0].label===result.city)set('city','')
      else if(!negative(part)){set('city',cities[0].label);set('citymode',forced)}
      if(new Set(cities.map(c=>c.label)).size>1)alerts.push('چند شهر دیدم. شهر اصلی را از کادر شهر مشخص کن.')
    }
    for(const [k,words] of [['mode',modifiers],['level',levels],['contract',contracts]]){
      const found=terms(termsFor(words),part)
      if(!found.length)continue
      if(clear(part)||negative(part)){
        set(k,'');set(k+'mode','prefer')
        if(negative(part))alerts.push('برای حذف یک حالت، نوع مطلوبت را در فهرست انتخاب کن.')
      }else{
        set(k,found[0].label);set(k+'mode',forced)
        if(new Set(found.map(t=>t.label)).size>1){set(k+'mode','prefer');alerts.push('از چند گزینه فقط اولین مورد را ترجیح گذاشتم. آن را بررسی کن.')}
      }
    }
    const desired=/(?:به دنبال|دنبال|در جست ?و?جوی?|به جای|بجای|می ?خوا(?:هم|م)|هدف|عنوان|شغل بعدی|نقش|برم سمت|looking for|seeking|target|instead)/i.test(original)
    const correction=/(?:اصلاح|به جای|بجای|منظورم|منظور من|عوض کن|تغییر بده)/.test(original)
    const rolePart=part.split(/(?:به دنبال|دنبال|در جست ?و?جوی?|شغل بعدی|برم سمت|نقش|looking for|seeking|target role|هدفم|هدف شغلی|عنوان هدف)/i).at(-1)
    const matched=terms(titleTerms,rolePart).filter(t=>!['sql','python','java','kotlin','react','فروشگاه'].includes(n(t.label)))
    if(negative(part)&&!cities.length){
      const token=matched[0]?.label||part.replace(/(?:نمی ?خوام|نمی ?خواهم|نباشد|نباشه|به جز|بجز|غیر از|ممنوع|exclude|except|avoid|not interested in|شغل|کاری|کار )/g,'').trim()
      if(token&&token.length<=60&&!terms(termsFor(modifiers),token).length)excluded.add(token)
    }else if(matched.length&&(!/سابقه|قبلا|فعلا|بودم|کار کردم|currently|previously/.test(part)||desired||!previous.role)){
      const selected=matched[0].label
      if(desired||correction)roleCorrections.push(selected);else roleHints.push(selected)
    }
    const signals=terms(skillTerms,part).filter((v,i,all)=>!all.slice(0,i).some(x=>x.pos+x.t.length>v.pos))
    const seekingSkill=/(?:در اگهی|اگهی.*(?:داشته باشد|داشته باشه|حتما|لازم)|حتما شامل|مهارت لازم|شرط مهارت|must include|requires? |نیاز به)/.test(part)
    const learning=/(?:در حال یادگیری|درحال یادگیری|یاد می ?گیرم|بلد نیستم|ندارم|ندانم|نمی ?دانم|بدون تجربه|مسلط نیستم|learning|not proficient|no experience|فاقد)/.test(part)
    const claims=/(?:بلدم|مسلط|مهارت های من|مهارت من|مهارتم|بلد هستم|سابقه|تسلط|تجربه|کار کردم|اشنایی دارم|کار می ?کنم|i know|proficient|experienced|skills?:|skilled in)/.test(part)
    if(signals.length&&seekingSkill&&!negative(part)&&!learning){set('must',signals[0].label);if(signals.length>1)alerts.push('فقط اولین مهارت را شرط آگهی گذاشتم. آن را بررسی کن.')}
    else if(signals.length&&learning){for(const s of signals)declared.delete(n(s.label));alerts.push('موارد در حال یادگیری یا نفی‌شده را مهارت فعلی حساب نکردم.')}
    else if(signals.length&&claims&&!negative(part))for(const s of signals)declared.set(n(s.label),s.label)
    const money=part.match(/(?:حداقل|کف حقوق|حقوق|درامد)?\s*(\d{1,3}(?:[٫.]\d+)?)\s*(?:میلیون|ملیون|تومن میلیون)(?:\s*(تومان|تومن|ریال))?/)
    if(money&&!/سالانه|دلار|ساعتی/.test(part)){set('wage',String(Math.round(Number(money[1].replace('٫','.'))*(money[2]==='ریال'?100000:1000000))));set('wagemode',/حداقل|کف حقوق|کمتر از/.test(part)?'must':forced)}
    if(clear(part)&&/حقوق|درامد/.test(part))set('wage','')
    if(clear(part)&&/شرط مهارت|مهارت لازم|شرط اگهی/.test(part))set('must','')
    if(clear(part)&&/سطح|ارشدیت/.test(part))set('level','')
    if(clear(part)&&/نوع حضور|دورکاری|حضوری/.test(part))set('mode','')
    if(clear(part)&&/استثنا|حذف عنوان/.test(part))excluded.clear()
  }
  const choice=roleCorrections.at(-1)||roleHints[0]
  if(choice){set('role',choice);if(!previous.role||choice!==previous.role)set('rolemode','must')}
  if(!choice&&!previous.role&&raw===String(message||'').slice(0,1500)&&text.length<70&&!/[@:]/.test(text)&&!Object.keys(patch).length&&!negative(text)&&!declared.size&&/^[\p{L}\s.+#-]+$/u.test(text)&&!/(سلام|کمک|پیدا کن|بلد|نمی|ممنون|بدون|می ?خوا|دنبال)/.test(text))set('role',text)
  if([...excluded].join('، ')!==String(previous.exclude||''))set('exclude',[...excluded].slice(0,6).join('، '))
  if([...declared.values()].join()!==(previous.skills||[]).join())set('skills',[...declared.values()].slice(0,40))
  if(!result.role)alerts.push('برای چه عنوانی جست‌وجو کنم؟ مثلاً «مهندس داده» را بنویس.')
  if(!Object.keys(patch).length&&result.role)alerts.push('تغییر مطمئنی پیدا نکردم. کادرهای زیر را مستقیم اصلاح کن.')
  return {value:result,alerts:[...new Set(alerts)],changed:Object.keys(patch)}
}
function createCoach(opts){
  const root=opts.container
  const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
  const btn=(id,text,act,cls='minor')=>{const b=node('button',text,cls);b.type='button';b.id='kc-'+id;b.onclick=act;return b}
  const ids=new Map(),labels={role:'عنوان شغل بعدی',city:'شهر',mode:'نوع حضور',level:'سطح مطلوب',contract:'نوع قرارداد',wage:'حداقل ماهانه به تومان',must:'مهارت لازم در آگهی',exclude:'کنار گذاشتن عنوان‌های شامل',skills:'مهارت‌هایی که بلدی، با ویرگول'}
  const lists={
    mode:[['','مهم نیست'],['remote','دورکاری'],['onsite','حضوری'],['hybrid','ترکیبی']],
    level:[['','مهم نیست'],['intern','کارآموز'],['junior','تازه‌کار'],['mid','میانی'],['senior','ارشد'],['lead','سرپرست'],['manager','مدیر']],
    contract:[['','مهم نیست'],['full-time','تمام‌وقت'],['part-time','پاره‌وقت']]
  }
  let state={},history=[]
  const question=node('textarea');question.id='kc-asktext';question.dir='auto';question.rows=3
  question.maxLength=1500;question.autocomplete='off';question.spellcheck=false
  question.placeholder='مثلاً تحلیلگر داده در تهران، فقط دورکاری، Python بلدم و فروش نمی‌خواهم.'
  const field=node('label','چه شغلی می‌خواهی؟','field')
  field.htmlFor=question.id
  const reply=node('div',null,'tray');reply.id='kc-understood';reply.setAttribute('role','status')
  const errors=node('p','','error');errors.setAttribute('role','alert');errors.id='kc-coacherror'
  const panel=node('section',null,'coach-review')
  const bottom=node('div',null,'row')
  function drawInput(key,options,aria){
    const input=node(options?'select':'input')
    input.id='kc-intent'+key;input.setAttribute('aria-label',aria)
    if(options)for(const [code,name] of options)input.append(new Option(name,code))
    else{input.type='text';input.autocomplete='off';input.dir='auto';input.spellcheck=false;input.maxLength=key==='skills'?1500:key==='exclude'?180:100}
    if(key==='city')input.setAttribute('list','kc-places')
    if(key==='wage')input.inputMode='numeric'
    ids.set(key,input);return input
  }
  panel.append(node('h3','برداشت من را بررسی کن'),node('p','ضروری یعنی مورد نامشخص یا ناسازگار حذف شود. ترجیحی فقط ترتیب آگهی‌ها را تغییر می‌دهد.','sub'))
  for(const [key,label] of Object.entries(labels)){
    const pref=['role','city','mode','level','contract','wage'].includes(key)
    const row=node('div',null,pref?'pref':'field')
    const main=node('label',label);main.append(drawInput(key,lists[key],label));row.append(main)
    if(pref)row.append(drawInput(key+'mode',[['prefer','ترجیحی'],['must','ضروری']],'اهمیت '+label))
    panel.append(row)
  }
  panel.append(node('p','مهارت فعلی با شرط آگهی فرق دارد. فقط مواردی را تأیید کن که واقعاً بلدی. برای کنار گذاشتن چند عنوان، بین واژه‌ها ویرگول بگذار.','sub'))
  function populate(){
    for(const [key,field] of ids)field.value=key==='skills'?(state.skills||[]).join('، '):state[key]||(key.endsWith('mode')&&key!=='mode'?key==='rolemode'?'must':'prefer':'')
  }
  function current(){
    const fresh={}
    for(const [key,field] of ids)fresh[key]=key==='skills'?field.value.split(/[،,;\n؛]/).map(s=>s.trim()).filter(Boolean):field.value.trim()
    fresh.wage=fresh.wage.replace(/[۰-۹٠-٩]/g,d=>d.charCodeAt(0)&15).replace(/[٬،, ]/g,'')
    return fresh
  }
  function recap(alerts=[]){
    const explain=Object.keys(labels).map(k=>{
      const v=state[k]
      if(!v||!v.length)return ''
      const explicit=lists[k]?.find(([key])=>key===v)?.[1]
      return (k==='skills'?v.length.toLocaleString('fa-IR')+' مهارت فعلی':k==='wage'?'حداقل '+Number(v).toLocaleString('fa-IR')+' تومان':k==='exclude'?'حذف «'+v+'»':k==='must'?'شرط آگهی «'+v+'»':explicit||v)+(state[k+'mode']==='must'&&k!=='role'?' (ضروری)':'')
    }).filter(Boolean)
    const follow=alerts.length?alerts.join(' '):!state.role?'چه عنوان شغلی مدنظرته؟':!state.city&&!state.mode?'ترجیحی برای شهر یا نوع حضور داری؟':!state.skills.length?'با چه ابزار یا مهارتی کار کرده‌ای؟':'اگر چیزی جا افتاده، یک جملهٔ دیگر بنویس یا موارد زیر را اصلاح کن.'
    reply.replaceChildren(node('strong',explain.join(' · ')||'هنوز شرطی مشخص نشده.'),node('p',follow))
  }
  function understand(){
    if(!question.value.trim()){errors.textContent='یک جمله بنویس یا کادرهای زیر را اصلاح و تأیید کن.';return}
    const parsed=readIntent(question.value,current(),opts.lexicon())
    history.push(current());if(history.length>6)history.shift()
    state=parsed.value;populate();recap(parsed.alerts);question.value='';errors.textContent=''
    undo.hidden=!history.length;panel.hidden=bottom.hidden=false
    question.placeholder='اصلاح بعدی، مثلاً «به جای تهران شیراز» یا «دورکاری لازم نیست».'
    reply.scrollIntoView({block:'nearest'})
  }
  const undo=btn('undointent','بازگشت یک مرحله',()=>{if(history.length){state=history.pop();populate();recap();undo.hidden=!history.length}})
  const ask=btn('understand','بررسی جمله',understand,'minor')
  const show=btn('manualintent','تنظیم دستی',()=>{panel.hidden=bottom.hidden=false;ids.get('role').focus()})
  const actions=node('div',null,'row');actions.append(ask,undo,show)
  const title=node('h2','گفت‌وگو دربارهٔ شغل بعدی');title.id='kc-coachtitle'
  const info=node('p','این راهنما با قواعد فارسی و انگلیسی در همین مرورگر کار می‌کند. نام و اطلاعات تماس ننویس. فقط شرط‌های تأییدشده روی پیشنهادها اثر می‌گذارند.','sub')
  function apply(){
    if(question.value.trim()){understand();errors.textContent='جملهٔ آخر را هم بررسی کردم. اگر درست است تأیید کن.';return}
    const value=current()
    if(!value.role&&!value.skills.length&&!opts.hasSource()){
      errors.textContent='عنوان یا دست‌کم یک مهارت وارد کن.';ids.get('role').focus();return
    }
    if(value.wage&&!/^[1-9]\d{0,13}$/.test(value.wage)){errors.textContent='حقوق را با رقم و به تومان وارد کن.';ids.get('wage').focus();return}
    if(Object.values(value).some(v=>/@|https?:\/\/|www\./i.test(String(v)))){errors.textContent='نشانی ایمیل و پیوندها را حذف کن.';return}
    errors.textContent='';opts.apply(value)
  }
  bottom.append(btn('confirmgoal','تأیید و دیدن پیشنهادها',apply,'action'))
  const leave=btn('leavecoach','بازگشت بدون اعمال',opts.cancel)
  root.append(leave,title,info,field,question,actions,reply,panel,errors,bottom)
  function reset(){
    state={};history=[];populate();undo.hidden=true;panel.hidden=bottom.hidden=reply.hidden=true
    question.value='';errors.textContent='';reply.replaceChildren()
  }
  function open(initial={}){
    reset();state={...initial,skills:[...(initial.skills||[])]};populate()
    const has=!!(state.role||state.skills.length||state.city||state.mode)
    panel.hidden=bottom.hidden=!has;reply.hidden=false;recap()
    question.placeholder=has?'مثلاً «به جای تهران شیراز» یا «فقط دورکاری».':'مثلاً تحلیلگر داده در تهران، فقط دورکاری، Python بلدم و فروش نمی‌خواهم.'
    question.focus({preventScroll:true});root.scrollIntoView({block:'start'})
  }
  question.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();understand()}}
  panel.addEventListener('change',()=>{state=current();recap()})
  reset()
  return {open,reset,close:reset}
}
export { readIntent, createCoach }
