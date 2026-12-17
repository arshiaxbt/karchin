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
 const words=s.match(/(?<![a-z0-9_])(?:python|golang|go|java(?:script)?|typescript|node\.?js|react(?:\.js)?|next\.?js|vue(?:\.js)?|angular|django|flask|html|css|linux|bash|aws|azure|git(?:lab|hub|flow)?|power\s?bi|excel|word|office|sql|postgresql|oracle|mysql|mongodb|redis|docker|kubernetes|tcp\/ip|tls|dns|https|kafka|rabbitmq|ceph|ansible|saltstack|prometheus|grafana|elk|ci\/cd|machine learning|data science|pytorch|tensorflow|pandas|nlp|figma|ui|ux|seo|crm|clv|csat|kpi|churn|retention|accounting|financial modeling|reporting|forecasting|negotiation|php|laravel|swift|kotlin|android|c\+\+|c#|\.net|jira)(?![a-z0-9_])/gi)||[];
 for(const [rx,k] of [[/لینوکس/,'linux'],[/پایتون/,'python'],[/گولنگ/,'golang'],[/اکسل/,'excel'],[/آفیس/,'office'],[/داکر/,'docker'],[/کوبرنتیز/,'kubernetes'],[/یادگیری ماشین/,'machine learning'],[/تحلیل داده/,'تحلیل داده'],[/(?:مدل سازی|مدلسازی) مالی/,'مدل‌سازی مالی'],[/گزارشگری مالی/,'گزارشگری مالی'],[/ارزش گذاری/,'ارزش‌گذاری'],[/صورت های مالی/,'تحلیل صورت‌های مالی'],[/حسابداری/,'حسابداری'],[/خزانه داری/,'خزانه‌داری'],[/تامین مالی/,'تأمین مالی'],[/فروش/,'فروش'],[/پشتیبانی فنی/,'پشتیبانی فنی'],[/بازاریابی/,'بازاریابی'],[/مذاکره/,'مذاکره'],[/عیب یابی/,'عیب‌یابی'],[/شبکه/,'شبکه'],[/مستندسازی/,'مستندسازی'],[/برنامه نویسی/,'برنامه‌نویسی'],[/توسعه برنامه های دسکتاپ/,'desktop development'],[/سمت کلاینت/,'client-side development']])if(rx.test(s))words.push(k);
 return [...new Set(words.map(k=>k.toLowerCase()==='go'?'golang':k.toLowerCase().replace('powerbi','power bi')))].slice(0,18);
}
function factual(job,raw,meta={},evidenceSource='posting'){
 const title=normalizeFacts(job.title), lines=jobLines(raw);
 const pos=new Set(),pre=new Set(),skills=new Set(),alts=[];
 let section='',minYears=null,maxYears=null;
 const numeric=t=>t.replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b|(?:یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده)(?= سال)/gi,k=>String(1+Math.max('one two three four five six seven eight nine ten'.split(' ').indexOf(k),'یک دو سه چهار پنج شش هفت هشت نه ده'.split(' ').indexOf(k))));
 for(const line of lines){
 if(/^(?:benefits|perks|what we offer|compensation|our offer|about us|فرآیند|مزایای|مزایا|درباره (?:ما|شرکت)|شرایط رفاهی|نحوه ارسال|فرایند|امکانات رفاهی|تسهیلات|آگهی های مشابه|سایر فرصت)/.test(line)){section='ignore';continue}
 if(line.length<90&&/^(?:required qualifications|what you need|minimum requirements|requirements|required skills|must.have|شایستگی ها و مهارت های مورد نیاز|الزامات|مهارت های مورد نیاز|شرایط احراز|نیازمندی ها|مهارت های ضروری|شرایط لازم|تخصص های مورد نیاز)/.test(line)){section='required';if(line.endsWith(':')||!line.includes(':'))continue}
 if(line.length<65&&/^(?:nice.to.have|bonus|preferred qualifications|preferred skills|اولویت ها|مهارت های ترجیحی|مزیت های تخصصی)/.test(line)){section='preferred';if(!line.includes(':')||line.endsWith(':'))continue}
 if(section==='ignore')continue;
 if(line.length<70&&/^(?:شرح شغل|مسئولیت|وظایف|responsibilities|what you.ll do|شرح وظایف|درباره این موقعیت|description)/.test(line)){section='context';continue}
 if(/(?:بیمه تکمیلی|بیمه درمان|وام بانکی|حقوق و مزایا|ناهار|سرویس رفت و آمد|health insurance|no experience|not required|نیاز نیست|لازم نیست|الزامی نیست|بدون نیاز به|آموزش رایگان|عدم نیاز)/.test(line))continue;
 const preferred=section==='preferred'||/ترجیح|امتیاز محسوب|مزیت محسوب|امتیاز مثبت|nice.to.have|a plus|preferred|bonus|optional/.test(line);
 const required=!preferred&&(section==='required'||/مسلط به|تسلط به|دانش کافی|الزامی|must have|required|proficien|تجربه کار با|حداقل/.test(line));
 if(!preferred&&/تجربه|سابقه|experience/.test(line)){
 const years=numeric(line).match(/(?:حداقل\s*|minimum(?: of)?\s*|at least\s*|^|\s)(\d{1,2})\s*(?:(\+)|(?:تا|to|[-–])\s*(\d{1,2}))?\s*(?:سال|years?\b)/i);
 if(years&&+years[1]<=35&&!/حداکثر|at most|up to|age|سن\s|تاسیس|our company/.test(line)&&(required||years[2]||years[3]||/minimum|at least/.test(line))){
 if(minYears===null){minYears=+years[1];maxYears=years[3]&&+years[3]<=40&&+years[3]>=minYears?+years[3]:null}
 }
 }
 for(const part of line.split(/[;؛]/)){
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
 for(const t of pre)pos.delete(t);
 for(const a of alts)for(const t of a)pos.delete(t);
 const months=meta.experienceRequirements?.monthsOfExperience;
 if(Number.isInteger(months)&&months>=0&&months<=420)minYears=months/12;
 const seniority=/\bintern(?:ship)?\b|کارآموز/.test(title)?'intern':/\bjunior\b|جونیور|تازه کار/.test(title)?'junior':/\bsenior\b|ارشد/.test(title)?'senior':/\bmid.level\b|میانی/.test(title)?'mid':null;
 const h=normalizeFacts([meta.employmentType,meta.employment_type,meta.job_type,meta.working_days,lines.slice(0,6).join(' ')].join(' '));
 const full=/full[ _-]?time|تمام وقت/.test(h),part=/part[ _-]?time|پاره وقت/.test(h);
 const employmentType=full===part?null:full?'full-time':'part-time';
 const sal=meta.baseSalary,value=sal?.value;
 let compensation=null;
 if(sal&&value&&/^(IRR|IRT|USD|EUR)$/.test(sal.currency)&&/^(HOUR|DAY|WEEK|MONTH|YEAR)$/.test(value.unitText)){
 const min=value.minValue??value.value,max=value.maxValue??value.value;
 if(Number.isFinite(min)&&Number.isFinite(max)&&min>0&&max>=min)compensation={min,max,currency:sal.currency,period:value.unitText.toLowerCase()};
 }
 const modeValue=normalizeFacts([meta.workplace,meta.workplace_type,meta.workplace_type_code,meta.jobLocationType].join(' '));
 const modeLine=lines.slice(0,7).find(v=>/workplace|نوع همکاری|تمام وقت|پاره وقت|محل کار/.test(v))||'';
 const workMode=modeValue.includes('hybrid')||/\bhybrid\b|هیبرید/.test(modeLine)?'hybrid':meta.jobLocationType==='TELECOMMUTE'||modeValue==='remote'||/دورکاری|\bremote\b/.test(modeLine)&&!/بدون|عدم|not remote|نیست/.test(modeLine)?'remote':/on[ _-]?site/.test(modeValue)?'onsite':null;
 const postedAt=asDate(meta.datePosted||meta.published_at);
 return {evidenceVersion:2,evidenceSource,requiredSkills:[...pos].slice(0,20),preferredSkills:[...pre].slice(0,20),alternativeSkillGroups:alts.slice(0,5),skills:[...skills].slice(0,25),requirements:{minYears,maxYears,seniority,employmentType},compensation,workMode,postedAt:postedAt&&Date.parse(postedAt)<=Date.now()?postedAt:null};
}
function asDate(d){const t=Date.parse(d);return Number.isFinite(t)?new Date(t).toISOString():null}

export { factual, asDate, normalizeFacts }
