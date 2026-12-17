function normalizeFacts(s) {
 return String(s||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))
 .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\uFEFF]/g,' ').replace(/[ك]/g,'ک').replace(/[يى]/g,'ی').replace(/\s+/g,' ').trim().toLowerCase();
}
function jobLines(raw) {
 return String(raw||'').slice(0,52000).replace(/<(style|script|form|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/ig,'\n')
 .replace(/<\/?(?:p|h[1-6]|li|div|section|ul|br|tr|th|td)\b[^>]*>/gi,'\n').replace(/<[^>]{1,700}>/g,' ')
 .replace(/&(?:nbsp|zwnj|amp);/ig,' ').split(/\n/).map(x=>normalizeFacts(x.replace(/^\s*[-#*•]+\s*/,'').replace(/\*\*/g,''))).filter(x=>x&&x.length<1300).slice(0,250);
}
function skillTerms(s){
 const words=s.match(/(?<![a-z0-9_])(?:python|golang|go|cnc|r(?!\s*&\s*d)|java(?:script)?|typescript|node\.?js|react(?:\.js)?|next\.?js|vue(?:\.js)?|angular|django|flask|html|css|linux|bash|aws|azure|git(?:lab|hub|flow)?|power\s?bi|excel|word|office|sql|postgresql|oracle|mysql|mongodb|redis|docker|kubernetes|tcp\/ip|tls|dns|https|kafka|rabbitmq|ceph|ansible|saltstack|prometheus|grafana|elk|ci\/cd|machine learning|data science|pytorch|tensorflow|pandas|nlp|figma|ui|ux|seo|crm|clv|csat|kpi|churn|retention|accounting|financial modeling|reporting|forecasting|negotiation|php|laravel|swift|kotlin|android|c\+\+|c#|\.net|jira)(?![a-z0-9_])/gi)||[];
 for(const [rx,k] of [[/لینوکس/,'linux'],[/پایتون/,'python'],[/گولنگ/,'golang'],[/اکسل/,'excel'],[/آفیس/,'office'],[/داکر/,'docker'],[/کوبرنتیز/,'kubernetes'],[/یادگیری ماشین/,'machine learning'],[/تحلیل داده/,'تحلیل داده'],[/(?:مدل سازی|مدلسازی) مالی/,'مدل‌سازی مالی'],[/گزارشگری مالی/,'گزارشگری مالی'],[/ارزش گذاری/,'ارزش‌گذاری'],[/صورت های مالی/,'تحلیل صورت‌های مالی'],[/حسابداری/,'حسابداری'],[/خزانه داری/,'خزانه‌داری'],[/تامین مالی/,'تأمین مالی'],[/فروش/,'فروش'],[/پشتیبانی فنی/,'پشتیبانی فنی'],[/بازاریابی/,'بازاریابی'],[/مذاکره/,'مذاکره'],[/عیب یابی/,'عیب‌یابی'],[/شبکه/,'شبکه'],[/مستندسازی/,'مستندسازی'],[/برنامه نویسی/,'برنامه‌نویسی'],[/توسعه برنامه های دسکتاپ/,'desktop development'],[/سمت کلاینت/,'client-side development']])if(rx.test(s))words.push(k);
 return [...new Set(words.map(k=>k.toLowerCase()==='go'?'golang':k.toLowerCase().replace('powerbi','power bi')))].slice(0,18);
}

function salaryFacts(value){
 const text=normalizeFacts(value).replace(/[,٬](?=\d{3}(?:\D|$))/g,'').replace(/٫/g,'.');
 const m=text.match(/(?:حقوق(?: پیشنهادی| ثابت| پایه)?|دستمزد|salary)\s*[:：]?\s*(?:(ماهانه|سالانه|روزانه|ساعتی|هفتگی)\s*[:：]?\s*)?(?:بین|از)?\s*(\d{1,12}(?:\.\d{1,2})?)\s*(میلیون|هزار)?\s*(?:(?:تا|و|[-–])\s*(\d{1,12}(?:\.\d{1,2})?)\s*(میلیون|هزار)?)?\s*(تومان|تومن|ریال|irr\b|irt\b|usd\b|eur\b)(?:\s*(?:در |\/)?(ماهانه|سالانه|روزانه|ساعتی|هفتگی|ماه|سال|روز|هفته|ساعت|month|year|week|day|hour))?/);
 if(!m)return null;
 const mul=x=>x==='میلیون'?1e6:x==='هزار'?1e3:1;
 const min=Number(m[2])*mul(m[3]||m[5]),max=m[4]?Number(m[4])*mul(m[5]||m[3]):min;
 const currency=({تومن:'IRT',تومان:'IRT',ریال:'IRR'})[m[6]]||m[6].toUpperCase();
 const span=m[1]||m[7],period=!span?null:/ماه|month/.test(span)?'month':/سال|year/.test(span)?'year':/هفت|week/.test(span)?'week':/ساعت|hour/.test(span)?'hour':'day';
 if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<=0||max<min||(/^IR/.test(currency)&&min<1000))return null;
 return {min,max,currency,period};
}
function tokensForSkills(f){
 const opt=(f.alternativeSkillGroups||[]).flat();
 return [...new Set([...(f.requiredSkills||[]),...(f.preferredSkills||[]),...opt,...(f.skills||[])])].slice(0,35).map(skill=>({
 skill,kind:f.requiredSkills?.includes(skill)?'required':f.preferredSkills?.includes(skill)?'preferred':opt.includes(skill)?'alternative':'mentioned',source:f.evidenceSource||'job'
 }));
}
// Structured labels can add mentions only. Require one explicitly enabled,
// already validated posting and an independently observed matching title.
function addPostingLabels(skills, raw, meta, job) {
 if(!Array.isArray(meta.skills)||!meta.skills.length||meta.skills.length>64||meta.skills.some(v=>typeof v!=='string'))return;
 if(!job.url||!meta.url||!job.title||normalizeFacts(job.title)!==normalizeFacts(meta.title))return;
 try {
  const absolute=new URL(meta.url,job.url);
  if(absolute.username||absolute.password||absolute.search||absolute.hash||absolute.protocol!=='https:')return;
  if(absolute.href.replace(/\/$/,'')!==job.url.replace(/\/$/,''))return;
 } catch {return}
 const excluded=new Set();
 for(const clause of jobLines(raw).flatMap(line=>line.split(/(?:[؛;!?؟]|[.](?=\s|$))/))){
  if(/not (?:required|needed|mandatory)|no (?:experience|need)|(?:الزامی|نیاز|لازم|ضروری) نیست|بدون نیاز|عدم نیاز/.test(clause)){
   for(const word of skillTerms(clause))excluded.add(word);
  }
 }
 const aliases=new Map([['go','golang'],['powerbi','power bi'],['پایتون','python'],['لینوکس','linux'],['اکسل','excel'],['داکر','docker']]);
 for(const label of meta.skills){
  if(label.length>60||/[<>\r\n]/.test(label))continue;
  const normalized=normalizeFacts(label);
  const exact=aliases.get(normalized)||normalized;
  const terms=skillTerms(normalized);
  if(terms.length===1&&normalizeFacts(terms[0])===exact&&!excluded.has(terms[0]))skills.add(terms[0]);
 }
}

function factual(job,raw,meta={},evidenceSource='posting',allowPostingLabels=false){
 if(allowPostingLabels===true&&typeof raw==='string'){
  raw=raw.replace(/\s+(?:but|اما)\s+(?=\S+\s+(?:(?:is |are )?not (?:required|needed|mandatory)|(?:الزامی|لازم|ضروری) نیست))/gi,'. ');
 }
 const title=normalizeFacts(job.title), lines=jobLines(raw).flatMap(t=>t.split(/(?:[؛;!?؟。]|[.](?=\s|$)|(?:،|,|\s+و\s+|\s+and\s+)\s*(?=(?:ترجیحا|ترجیح|مزیت|optional\b|preferred\b|nice to have|but\s+not\s+required|(?:[\w.+#-]+)\s+(?:الزامی|ضروری|ترجیحی|مزیت|is (?:preferred|required|optional)))))/i).map(v=>v.trim()).filter(Boolean));
 const pos=new Set(),pre=new Set(),skills=new Set(),alts=[];
 let section='',minYears=null,maxYears=null;
 const numeric=t=>t.replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b|(?:یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده)(?= سال)/gi,k=>String(1+Math.max('one two three four five six seven eight nine ten'.split(' ').indexOf(k),'یک دو سه چهار پنج شش هفت هشت نه ده'.split(' ').indexOf(k))));
 for(const line of lines){
 if(/^(?:benefits|perks|what we offer|compensation|our offer|about us|فرآیند|مزایای|مزایا|درباره (?:ما|شرکت)|شرایط رفاهی|نحوه ارسال|فرایند|امکانات رفاهی|تسهیلات|آگهی های مشابه|سایر فرصت)/.test(line)){section='ignore';continue}
 if(line.length<90&&/^(?:required qualifications|what you need|minimum requirements|requirements|required skills|must.have|شایستگی ها و مهارت های مورد نیاز|الزامات|مهارت های مورد نیاز|شرایط احراز|نیازمندی ها|مهارت های ضروری|شرایط لازم|تخصص های مورد نیاز)/.test(line)){section='required';if(line.endsWith(':')||!line.includes(':')&&!skillTerms(line).length)continue}
 if(line.length<65&&/^(?:nice.to.have|bonus|preferred qualifications|preferred skills|اولویت ها|مهارت های ترجیحی|مزیت های تخصصی)/.test(line)){section='preferred';if(line.endsWith(':')||!line.includes(':')&&!skillTerms(line).length)continue}
 if(section==='ignore')continue;
 if(line.length<70&&/^(?:شرح شغل|مسئولیت|وظایف|responsibilities|what you.ll do|شرح وظایف|درباره این موقعیت|description)/.test(line)){section='context';continue}
 if(/(?:بیمه تکمیلی|بیمه درمان|وام بانکی|حقوق و مزایا|ناهار|سرویس رفت و آمد|health insurance|no experience|not required|نیاز نیست|لازم نیست|الزامی نیست|بدون نیاز به|آموزش رایگان|عدم نیاز)/.test(line))continue;
 const preferred=section==='preferred'||/ترجیح|امتیاز محسوب|مزیت|امتیاز مثبت|nice.to.have|a plus|preferred|bonus|optional/.test(line);
 const required=!preferred&&(section==='required'||/مسلط به|تسلط به|دانش کافی|الزامی|ضروری|اجباری|must have|must know|mandatory|required|proficien|تجربه کار با|حداقل/.test(line));
 if(!preferred&&/تجربه|سابقه|experience/.test(line)){
 const years=numeric(line).match(/(?:حداقل\s*|minimum(?: of)?\s*|at least\s*|^|\s)(\d{1,2})\s*(?:(\+)|(?:تا|to|[-–])\s*(\d{1,2}))?\s*(?:سال|years?\b)/i);
 if(years&&+years[1]<=35&&!/حداکثر|at most|up to|age|سن\s|تاسیس|our company/.test(line)&&(required||years[2]||years[3]||/minimum|at least/.test(line))){
 if(minYears===null){minYears=+years[1];maxYears=years[3]&&+years[3]<=40&&+years[3]>=minYears?+years[3]:null}
 }
 }
 const pieces=/\bor\b|\sیا\s/.test(line)?line.split(/\s+(?:و|and|plus|\+)\s+(?!or\b)/i):[line];
 for(const part of pieces){
 const tags=skillTerms(part);
 if(!tags.length||(!required&&!preferred&&section!=='context'))continue;
 for(const t of tags)skills.add(t);
 const alt=/(?:\bor\b| یا |یکی از|یکی (?:از )?زبان)/i.test(part);
 if(alt&&required&&tags.length>1){
 const group=skillTerms(part.split(/\s+(?:و اسکریپت|and familiarity|and experience)/)[0]);
 if(group.length>1&&!/similar|comparable|مشابه|معادل/.test(part))alts.push(group);
 }
 if(alt||!preferred&&/مثل |مانند |نظیر |such as |for example|similar|e\.g\.|مشابه/.test(part))continue;
 for(const tag of tags){if(preferred)pre.add(tag);else if(required)pos.add(tag)}
 }
 }
 for(const t of pos)pre.delete(t);
 for(let i=alts.length-1;i>=0;i--)if(alts[i].some(t=>pos.has(t)))alts.splice(i,1);
 const months=meta.experienceRequirements?.monthsOfExperience;
 if(Number.isInteger(months)&&months>=0&&months<=420)minYears=months/12;
 const seniority=/\bintern(?:ship)?\b|کارآموز/.test(title)?'intern':/\bjunior\b|جونیور|تازه کار/.test(title)?'junior':/\bsenior\b|ارشد/.test(title)?'senior':/\bmid.level\b|میانی/.test(title)?'mid':null;
 const h=normalizeFacts([meta.employmentType,meta.employment_type,meta.job_type,meta.working_days,lines.slice(0,6).join(' ')].join(' '));
 const full=/full[ _-]?time|تمام وقت/.test(h),part=/part[ _-]?time|پاره وقت/.test(h);
 const employmentType=full===part?null:full?'full-time':'part-time';
 const sal=meta.baseSalary,value=sal?.value;
 let compensation=salaryFacts(lines.slice(0,25).join(' '));
 if(sal&&value&&/^(IRR|IRT|USD|EUR)$/.test(sal.currency)){
 const min=value.minValue??value.value,max=value.maxValue??value.value;
 if(Number.isFinite(min)&&Number.isFinite(max)&&min>0&&max>=min)compensation={min,max,currency:sal.currency,period:/^(HOUR|DAY|WEEK|MONTH|YEAR)$/i.test(value.unitText)?value.unitText.toLowerCase():null};
 }
 const modeValue=normalizeFacts([meta.workplace,meta.workplace_type,meta.workplace_type_code,meta.jobLocationType].join(' '));
 const modeLine=lines.slice(0,8).find(v=>/workplace|نوع همکاری|تمام وقت|پاره وقت|محل کار|شیوه همکاری|نوع حضور/.test(v))||'';
 const workMode=modeValue.includes('hybrid')||/\bhybrid\b|هیبرید/.test(modeLine)?'hybrid':meta.jobLocationType==='TELECOMMUTE'||modeValue==='remote'||/دورکاری|\bremote\b/.test(modeLine)&&!/بدون|عدم|not remote|نیست/.test(modeLine)?'remote':/on[ _-]?site/.test(modeValue)||/(?:^|\s)حضوری(?:\s|$)/.test(modeLine)&&!/غیر\s*حضوری|عدم|نیست/.test(modeLine)?'onsite':null;
 if(allowPostingLabels===true)addPostingLabels(skills,raw,meta,job);
 const postedAt=asDate(meta.datePosted||meta.published_at);
 return {evidenceVersion:3,evidenceSource,requiredSkills:[...pos].slice(0,20),preferredSkills:[...pre].slice(0,20),alternativeSkillGroups:alts.slice(0,5),skills:[...skills].slice(0,25),requirements:{minYears,maxYears,seniority,employmentType},compensation,workMode,postedAt:postedAt&&Date.parse(postedAt)<=Date.now()?postedAt:null};
}
function asDate(d){const t=Date.parse(d);return Number.isFinite(t)?new Date(t).toISOString():null}

export { factual, asDate, normalizeFacts, tokensForSkills }
