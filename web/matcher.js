const jobs=[];
const clean = s => ' '+String(s).normalize('NFKC').replace(/(?:\.NET\b|\bNET\.|دات[‌\s]*نت)/ig,' dotnet ').replace(/(?:#C\b|\bC\s*#)/gi,' csharp ').replace(/C\+\+/gi,' cpp ').replace(/C#/gi,' csharp ').toLowerCase().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/https?:\/\/\S+|www\.\S+|\S+@\S+/g,' ').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[أإآ]/g,'ا').replace(/[ةۀ]/g,'ه').replace(/[\u0640\u064b-\u065f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+های? /g,' ').replace(/ +/g,' ').trim()+' ';
const skillTerms=['SQL','Python','Airflow','ETL','Power BI','Tableau','Metabase','Deep Learning','LLM','RAG','JavaScript','TypeScript','React','Vue','Next.js','Node.js','ASP.NET','C++','C#','PHP','Laravel','Flutter','Swift','iOS','Angular','Django','SEO','QA','Git','Scrum','SAP','AutoCAD','SolidWorks','PowerPoint','WordPress','Linux','Kafka','Redis','Kubernetes','Docker','Java','Android','Kotlin','Figma','Photoshop','Illustrator','Excel','CRM','Google Sheets','PostgreSQL','MongoDB','Oracle','Salesforce','Power BI','VMware','MikroTik','FortiGate','CI/CD','جذب و استخدام','تحلیل مالی','تحلیل داده','مذاکره','تولید محتوا','حسابداری','حقوق و دستمزد','تست نرم‌افزار','سیستم طراحی','شبکه‌های اجتماعی','یادگیری ماشین','گزارش‌گیری','دیجیتال مارکتینگ'];
const skillGroups = [
'CNC|سی ان سی','C#|سی شارپ','C++|سی پلاس پلاس','Machine Learning|یادگیری ماشین|ml','Tableau|تبلو','CI/CD|سی ای سی دی',
'WordPress|وردپرس|ورد پرس','PHP|پی اچ پی','Laravel|لاراول','Flutter|فلاتر','Angular|انگولار','Django|جنگو','Vue|vuejs|ویو جی اس','Next.js|nextjs|نکست جی اس','PostgreSQL|postgres|پستگرس','MongoDB|مونگو دی بی','Git|گیت','Scrum|اسکرام','PowerPoint|پاورپوینت','AutoCAD|اتوکد','Illustrator|ایلاستریتور','تست نرم افزار|software testing','دیجیتال مارکتینگ|digital marketing|بازاریابی دیجیتال','حقوق و دستمزد|payroll','حسابداری|accounting|accountant|حسابدار',
'React|ری اکت|ریکت|reactjs','JavaScript|جاوا اسکریپت|جاوااسکریپت|js','TypeScript|تایپ اسکریپت|ts','SEO|سئو','Node.js|nodejs|نود جی اس','QA|تضمین کیفیت|quality assurance','Go|golang|گو لنگ|گولنگ','Python|پایتون','Kotlin|کاتلین','Android|اندروید','Java|جاوا','Kafka|کافکا','SQL|اس کیو ال|اسکیوال','Airflow|ایرفلو','Kubernetes|کوبرنتیز|کوبرنتس|k8s','Docker|داکر','DevOps|دوآپس|دو اپس|دواپس','Spark|اسپارک','Power BI|powerbi|پاور بی آی|پاوربی آی','Linux|لینوکس','Jetpack Compose|جت پک کامپوز','Microservices|میکروسرویس|microservice','آمار|statistics','رهبری تیم|سرپرستی تیم|team leadership|team lead','معماری نرم‌افزار|software architecture','سیستم‌های توزیع‌شده|distributed systems','جستجوی معنایی|semantic search','یادگیری ماشین|machine learning|ml','طراحی آزمایش|experiment design','LLM|llms|large language models','Excel|اکسل','Word|ورد','Google Sheets|گوگل شیت|گوگل شیتس','Office|آفیس','CRM|مدیریت ارتباط با مشتری','مدیریت پروژه|project management|project manager','مذاکره|negotiation|negotiations','برنامه‌ریزی|planning','فروش|sales|selling','فروش تلفنی|telesales|telemarketing|phone sales','فروش حضوری|فروش میدانی|field sales','مدیریت حساب|account management','تحلیل فروش|sales analysis','توسعه کسب‌وکار|business development','توسعه بازار|market development','گزارش مالی|financial reporting','بازاریابی محصول|product marketing','بازاریابی میدانی|field marketing','جذب مشتری|customer acquisition','حفظ مشتری|retention','تحلیل کمپین|campaign analysis|campaign analytics','تحقیقات بازار|market research','نویسندگی|copywriting|کپی رایتینگ','شبکه‌های اجتماعی|social media|سوشال مدیا|شبکه اجتماعی','پشتیبانی مشتری|customer support|customer service|پشتیبانی مشتریان','بازاریابی رشد|growth marketing','نرخ تبدیل|conversion rate','حسابداری|accountant|accounting|حسابدار','مالیات|tax|taxation','ارزش افزوده|vat','Photoshop|فتوشاپ','Illustrator|ایلوستریتور','InDesign|ایندیزاین','Figma|فیگما','UX|تجربه کاربر|تجربه کاربری|user experience','UI|رابط کاربری|user interface','پژوهش کاربر|user research|ux research|تحقیق کاربر','پروتوتایپ|prototyping|prototype','سیستم طراحی|دیزاین سیستم|design system|design systems','منابع انسانی|human resources|hr|hrbp','گزارش‌گیری|reporting','تنخواه|petty cash','حسابرسی داخلی|internal audit|internal auditor','کنترل داخلی|internal control','ارزیابی ریسک|risk assessment','مدیریت تأمین‌کننده|vendor management|supplier management','قیمت‌گذاری|pricing','تحلیل داده|data analysis|data analytics|آنالیز داده','مدیریت فروش|sales management','زبان انگلیسی|english|انگلیسی','تحلیل مالی|financial analysis','برنامه‌ریزی استراتژیک|strategic planning','اینستاگرام|instagram','تولید محتوا|content creation','تدوین ویدئو|تدوین ویدیو|video editing','برنامه‌ریزی مالی|financial planning','تحلیل سود و زیان|p l analysis','کنترل مالی|financial control','جذب و استخدام|recruitment|recruiting|talent acquisition|جذب نیرو','صدور بلیت|ticketing|صدور بلیط','گردشگری|tourism','مدیریت محصول|product management|product manager','تحلیل قیف|funnel analysis','A/B Testing|ab testing|تست ای بی'
].map(v=>v.split('|'));
const knownTerms=new Set(skillGroups.flat().map(clean));
for(const term of skillTerms)if(!knownTerms.has(clean(term)))skillGroups.push([term]);
const aliases=skillGroups.map(group=>group.map(clean));
const dict=new Map();
for(const group of aliases)for(const v of group)dict.set(v,group);
const roleText="android:اندروید|android|کاتلین|kotlin|Jetpack Compose\nios:برنامه نویس ios|ios developer|swiftui|توسعه دهنده آی او اس\nmobile:برنامه نویس موبایل|توسعه دهنده موبایل|mobile developer|mobile engineer|mobile app|موبایل دولوپر|react native|فلاتر|flutter\nfrontend:فرانت اند|فرانتند|صفحه آرایی وب|frontend|front end|React|reactjs|vue|vuejs|angular|next js|nextjs|ری اکت|ریکت|انگولار\nbackend:بک اند|بکند|سمت سرور|backend|back end|server side|asp net|django|laravel|nodejs|node js|spring boot|جنگو|لاراول|نود جی اس\nfullstack:فول استک|فولستک|تمام پشته|full stack|fullstack|فول استک وب\ndotnet:دات نت|داتنت|dotnet|csharp|asp net\nsoftware:مهندسی نرم افزار|مهندس نرم افزار|توسعه نرم افزار|توسعه دهنده نرم افزار|برنامه نویس|برنامه نویسی|software engineer|software developer|programmer|software development\nqa:تست نرم افزار|آزمون نرم افزار|کنترل کیفیت نرم افزار|تضمین کیفیت نرم افزار|تست اتوماسیون|تستر|تست خودکار|تست دستی|qa|sdet|software testing|quality assurance|test engineer|test automation|software tester|selenium|playwright\nembedded:امبدد|میکروکنترلر|میکرو کنترلر|سیستم نهفته|سیستم تعبیه شده|embedded|firmware|stm32|میکروکنترولر\ndesktop:برنامه نویس دسکتاپ|توسعه دسکتاپ|desktop|ide engineer|توسعه ابزار برنامه نویسی|محیط توسعه یکپارچه\nvision:پردازش تصویر|بینایی ماشین|بینایی کامپیوتر|computer vision|image processing|opencv\ndata:تحلیلگر داده|تحلیل گر داده|تحلیل داده|آنالیز داده|دیتا آنالیست|دیتا انالیست|data analyst|data analytics|data analysis|تحلیلگر دیتا|آنالیست داده|کسب و کار تحلیلی|business analytics\nbi:هوش تجاری|هوش کسب و کار|business intelligence|bi developer|bi analyst|bi engineer|توسعه دهنده bi|کارشناس bi|داده نمایی|گزارش سازی|تحلیل داشبورد\ndataeng:مهندسی داده|مهندس داده|مهندسی دیتا|مهندس دیتا|دیتا انجینیر|data engineering|data engineer|data pipeline|زیرساخت داده|پردازش کلان داده\nscience:دانشمند داده|دانشمند علم داده|علم داده|علوم داده|دیتا ساینس|data scientist|data science\nml:یادگیری ماشین|یادگیری ماشینی|مهندس یادگیری عمیق|machine learning|ml engineer|deep learning|مهندس مدل سازی\nai:هوش مصنوعی|هوش ماشینی|artificial intelligence|ai engineer|applied ai|مهندس ai|برنامه نویس ai|مدل زبانی بزرگ|پردازش زبان طبیعی|nlp engineer\nmlops:پلتفرم یادگیری ماشین|ml platform|mlops|ml ops|استقرار مدل\nquant:کوانت|مالی کمی|تحلیلگر کمی|quantitative|quant analyst|quant researcher\ndba:پایگاه داده|ادمین دیتابیس|دیتابیس|بانک اطلاعاتی|dba|database administrator|database admin|database engineer\nsql:sql developer|توسعه دهنده sql|برنامه نویس sql|توسعه sql\ndevops:دواپس|دواپز|دو اپس|دو اپز|دیواپس|دیو اپس|دیو اپز|دوآپس|devops|dev ops|دِو اُپس|دوآپس\nsre:پایداری سایت|قابلیت اطمینان سایت|پایداری سرویس|مهندس پایداری|sre|site reliability|reliability engineer\ninfra:زیرساخت|زیر ساخت|infrastructure|مهندسی ابر|cloud engineer|platform engineer\nsysadmin:ادمین سیستم|مدیر سیستم|مدیریت سرور|راهبر سیستم|سیستم ادمین|sysadmin|system administrator|systems administrator|system admin|linux administrator\nnetwork:مهندس شبکه|کارشناس شبکه|مدیر شبکه|زیرساخت شبکه|مدیریت شبکه|بهینه سازی شبکه|مهندسی شبکه|شبکه کامپیوتری|network engineer|network specialist|network administrator|network optimization|ccna|ccnp\nsecurity:امنیت اطلاعات|امنیت شبکه|امنیت نرم افزار|امنیت سایبری|عملیات امنیت|امنیت فناوری|امنیت سیستم|cyber security|cybersecurity|information security|security engineer|appsec|soc|siem|تحلیلگر امنیت\nit:فناوری اطلاعات|کارشناس it|it specialist|it support|کارشناس فناوری\ncloudsupport:پشتیبان ابری|پشتیبانی فنی مشتریان خدمات ابری|پشتیبانی ابری|پشتیبانی خدمات ابری|پشتیبانی فنی ابر|cloud support|cloud technical support\nhelpdesk:پشتیبانی فنی|هلپ دسک|هلپدسک|help desk|helpdesk|technical support|service desk|پشتیبان فنی|پشتیبانی نرم افزار|پشتیبان نرم افزار\nproduct:مدیر محصول|مدیریت محصول|مالک محصول|صاحب محصول|کارشناس محصول|پروداکت منیجر|پروداکت اونر|product manager|product owner|product management|مدیر تولید نرم افزار\nux:طراح محصول|طراحی محصول|تجربه کاربری|تجربه کاربر|رابط کاربری|طراحی رابط|ui ux|ux ui|product designer|product design|ux designer|ui designer|ux researcher|user experience\ndesign:گرافیست|طراح گرافیک|طراحی گرافیک|graphic designer|graphic design|creative designer|مدیر هنری|art director\nvideo:ویدیوگرافر|ویدئوگرافر|تدوین ویدیو|تدوینگر|فیلمبردار|videographer|video editor|video production\nproject:مدیریت پروژه|مدیر پروژه|کنترل پروژه|پروژه چابک|pmo|project manager|project management|project control|مدیر طرح\nscrum:اسکرام|scrum master|agile coach|scrum|مدیریت پروژه چابک\nprocess:سیستم ها و روش ها|سیستم و روش|بهبود فرایند|بهبود فرآیند|مدیریت فرایند|مدیریت فرآیند|bpms|process improvement|systems and methods\nbusiness:تحلیل کسب و کار|تحلیلگر کسب و کار|تحلیل گر کسب و کار|business analyst|business analysis|تحلیل کسب وکار\nsystem:تحلیل سیستم|تحلیلگر سیستم|تحلیل گر سیستم|system analyst|systems analyst\nhr:منابع انسانی|سرمایه انسانی|اچ ار|human resources|human resource|hr|hrbp|people operations\nrecruit:جذب و استخدام|استخدام و جذب|جذب نیرو|کارشناس استخدام|جذب استعداد|recruitment|talent acquisition|recruiter|recruiting|headhunter\npayroll:حقوق و دستمزد|محاسبه حقوق|حقوق دستمزد|payroll|جبران خدمات|compensation and benefits\npeople:توسعه سازمانی|مدیریت عملکرد|آموزش سازمانی|organization development|organizational development|learning development|learning and development|performance management\nexecutive:دستیار اجرایی|منشی|مسئول دفتر|مدیر دفتر|دستیار مدیرعامل|office manager|executive assistant|secretary\nadmin:امور اداری|کارمند اداری|کارشناس اداری|office administrator|admin specialist|administrative assistant|administrative officer|امور دفتری\nlegal:کارشناس قراردادها|کارشناس قرارداد|واحد حقوقی|مشاوره حقوقی|کارشناس امور حقوقی|پیگیری دعاوی|مشاور قراردادها|contract specialist|contract manager|legal counsel|کارشناس حقوقی|حقوقی و قرارداد|مدیریت قرارداد|وکیل|مشاور حقوقی|legal|lawyer|contracts specialist\naccounting:حسابداری|حسابدار|دفتر داری|دفترداری|دفاتر قانونی|ثبت اسناد مالی|accountant|accounting|bookkeeping|bookkeeper\nfinance:مدیر مالی|مدیریت مالی|کارشناس مالی|سرپرست مالی|تحلیل مالی|تامین مالی|تأمین مالی|برنامه و بودجه|مالی و اجراییات|financial analyst|financial manager|finance|financial planning|cfo|fp a\ntreasury:خزانه|خزانه داری|treasury|cash management\ninvestment:سرمایه گذاری|بازار سرمایه|اوراق بدهی|تحلیل سهام|معامله گر|securities|investment|portfolio manager|trader\naudit:حسابرسی|حسابرس|internal audit|auditor\nrisk:مدیریت ریسک|ریسک اعتباری|risk|مبارزه با پولشویی|مبارزه با پول شویی|compliance|aml\nsales:فروش|فروشنده|ویزیتور|بازاریاب حضوری|sales|فروشندگی|telesales|telemarketing|بازاریاب تلفنی|کارشناس بازرگانی\nfield:فروش مویرگی|فروش حضوری|ویزیتور|فروش میدانی|field sales|فروش عمده|فروشگاه ها\nphone:فروش تلفنی|بازاریابی تلفنی|بازاریاب تلفنی|telesales|telemarketing|inside sales|phone sales\nclient:مدیریت حساب|اکانت منیجر|مدیر حساب مشتری|مدیر ارتباط با مشتریان|مدیر مشتری|account manager|account management|account executive|key account\nserviceops:Consigner Support|service support\ncall:مرکز تماس|کال سنتر|تماس ورودی|پاسخگویی تلفنی|call center|contact center|تلفن ورودی\nsupport:کارشناس پشتیبانی|مرکز تماس|کال سنتر|کال‌سنتر|پشتیبانی مشتریان|پشتیبان مشتریان|پشتیبانی کاربران|خدمات مشتریان|امور مشتریان|ارتباط با مشتریان|ارتباط با مشتری|مرکز ارتباط|پاسخگویی تلفنی|customer service|customer support|customer care|call center|contact center|customer relations|customer success|پشتیبانی مشتری\ngrowth:بازاریابی رشد|رشد کسب و کار|growth marketing|growth marketer|community growth|growth manager\nmarketing:بازاریابی|مارکتینگ|تبلیغات|marketing|marketing manager|بازاریاب\ncampaign:کمپین|کمپین تبلیغاتی|campaign|partnership|پرفورمنس مارکتینگ|performance marketing\nsocial:شبکه اجتماعی|شبکه های اجتماعی|سوشال مدیا|social media|ادمین اینستاگرام\ncontent:محتوا|نویسنده تبلیغاتی|کپی رایتر|content writer|content marketing|copywriter|content creation\nbrand:برند|branding|brand|مدیر خلاقیت|creative manager\nseo:سئو|seo|search engine optimization|رشد ترافیک وب\nbizdev:توسعه کسب و کار|توسعه بازار|business development|business developer\nlogistics:لجستیک|زنجیره تامین|زنجیره تأمین|حمل و نقل|logistics|supply chain|last mile|supply planning|مدیریت پخش\ndistribution:توزیع|سرپرست پخش|مدیر پخش|distribution|dispatch|last mile|تحویل مرسوله\nfleet:ناوگان|fleet|هماهنگی رانندگان|برنامه ریزی حمل\nwarehouse:انباردار|انبارداری|انبار|انبار دار|warehouse|inventory management\ndriver:راننده|رانندگی|driver|پیک موتوری\nservice:نیروی خدمات|کارمند خدمات|کارگر خدمات|نظافت|خدمات عمومی|general services|cleaner\nmechanic:مهندسی مکانیک|مهندس مکانیک|کارآموز مکانیک|کارآموزی مکانیک|مهندسی مکانيک|mechanical engineering|mechanical engineer|مکانیک صنعتی\nelectric:تکنسین برق|مهندسی برق|مهندس برق|electrical engineer|electrician\nelectronics:الکترونیک|مهندس سخت افزار|طراحی سخت افزار|مدار چاپی|pcb|electronics engineer|hardware engineer\nhardware:سخت افزار|hardware|تعمیرات کامپیوتر\nassembly:مونتاژ کار|مونتاژکار|مونتاژ|assembly|assembler\nproduction:اپراتور تولید|production operator|اپراتور خط تولید\ntechnician:تکنسین فنی|تاسیسات|نگهداری تجهیزات|maintenance technician\noptical:فیبر نوری|fiber optic\ntextile:ریسندگی|بافندگی|نساجی|spinning operator|textile worker|weaving operator|textile production\ndevrel:مدافع توسعه دهندگان|مدافع توسعه|روابط توسعه دهندگان|developer advocate|developer relations|devrel\nquality:کنترل کیفیت|کنترل کیفی|quality control|بازرسی کیفیت|بازرسی محصولات|qc inspector\nmedical:پزشک|physician|doctor|general practitioner|hospitalist\ndental:دندانپزشک|دندان پزشک|dentist\nnurse:پرستار|پرستاری|nurse|nursing\npharma:داروساز|pharmacist\nvet:دامپزشک|veterinarian\ntherapy:فیزیوتراپی|physiotherapist\npsych:روانشناس|psychologist\ncnc:تراشکار CNC|تراش کار CNC|CNC machinist|اپراتور CNC|CNC operator|CNC machining|فرزکار CNC|سی ان سی|CNC\ncto:مدیر ارشد فناوری|مدیر فناوری|مدیر تکنولوژی|cto|chief technology officer\ncore:Core System Engineer|Core Systems Engineer|مهندس سیستم های هسته|مهندس سیستم هسته\nteaching:معلم|آموزگار|دبیر ریاضی|مدرس|teacher|tutor\nfood:آشپز|سرآشپز|شیرینی پز|باریستا|chef|cook|barista\ncivil:مهندس عمران|مهندسی عمران|معمار ساختمان|civil engineer|architectural designer\ntranslate:مترجم|ترجمه|translator|interpreter";
const asWords=x=>clean(x).replace(/ (?:ارشد|سینیور|جونیور|senior|junior|sr|jr|lead|تازه کار) /g,' ');
const asLocation=x=>clean(x).replace(/ /g,'');
const locations={tehran:'تهران',mashhad:'مشهد',isfahan:'اصفهان',esfahan:'اصفهان',tabriz:'تبریز',shiraz:'شیراز',karaj:'کرج',ahvaz:'اهواز',kerman:'کرمان',rasht:'رشت',bandarabbas:'بندرعباس',zahedan:'زاهدان'};
const roleIndex=roleText.split('\n').map(line=>{const [id,desc]=line.split(':');return [id,desc.split('|').map(s=>[s,clean(s)]).sort((a,b)=>b[1].length-a[1].length)]});
const nearby={
 cloudsupport:['helpdesk'],
 qa:[],android:['mobile'],ios:['mobile'],mobile:['android','ios'],
 backend:['dotnet','fullstack'],frontend:['fullstack'],fullstack:['backend','frontend','dotnet'],dotnet:['backend'],
 software:['backend','frontend','fullstack','dotnet','android','desktop'],
 ai:['ml','science','vision'],ml:['ai','mlops','science','vision'],science:['ml','ai','quant'],mlops:['ml','devops','sre'],quant:['science'],
 data:['bi','business'],bi:['data','dataeng'],dataeng:['bi','sql','dba'],sql:['dba','dataeng'],dba:['sql'],
 devops:['sre','infra','sysadmin'],sre:['devops','infra'],infra:['sre','sysadmin','devops','network'],sysadmin:['infra','network','helpdesk'],network:['infra','sysadmin','security'],security:['network'],it:['helpdesk','network','sysadmin'],helpdesk:['it'],
 project:['scrum','process'],scrum:['project'],system:['business','process'],business:['system','process','data'],product:['scrum'],ux:['design'],
 hr:['recruit','people','payroll'],recruit:['hr'],people:['hr'],payroll:['hr','accounting'],executive:['admin'],admin:['executive'],
 accounting:['finance','audit','treasury'],finance:['accounting','treasury','investment'],investment:['finance','quant'],audit:['accounting'],treasury:['finance','accounting'],
 sales:['field','phone','client'],field:['sales'],phone:['sales'],client:['sales','bizdev'],support:['helpdesk','serviceops'],serviceops:['support'],bizdev:['sales','client'],
 marketing:['growth','campaign','social','brand','seo','content'],campaign:['growth','marketing'],brand:['marketing','content'],social:['content','campaign'],content:['social','brand'],growth:['marketing','campaign'],
 logistics:['distribution','fleet','warehouse'],distribution:['logistics','fleet'],fleet:['logistics','distribution'],warehouse:['logistics'],
 hardware:['electronics'],electronics:['hardware','embedded'],embedded:['electronics','hardware'],electric:['technician'],assembly:['electronics']
};
const suggest={
 android:'kotlin|jetpack|android studio',frontend:'react|vue|angular|nextjs|html|css|javascript|typescript',backend:'node js|spring boot|laravel|django|fastapi|rest api|golang|microservices',dotnet:'csharp|asp net|dotnet|entity framework',
 devops:'docker|kubernetes|k8s|ci cd|terraform|ansible|jenkins|helm|gitlab ci|داکر|کوبرنتیز',qa:'selenium|تست نرم افزار|test case|playwright|cypress|postman',design:'photoshop|illustrator|فتوشاپ|ایلوستریتور',ux:'figma|wireframe|prototype|user research|فیگما|پروتوتایپ',
 data:'power bi|powerbi|پاور بی ای|tableau|sql|pandas|داشبورد|داشبوردسازی|تحلیل اماری|داشبورد مدیریتی',dataeng:'spark|hadoop|airflow|kafka|etl',dba:'backup|replication|oracle|database tuning|sql server',ml:'pytorch|tensorflow|scikit learn|keras|مدل سازی اماری',
 accounting:'سپیدار|همکاران سیستم|دفاتر کل|اظهارنامه مالیاتی|مالیات|ارزش افزوده|ثبت سند|مغایرت گیری|دفتر کل|بهای تمام شده',recruit:'مصاحبه شغلی|مصاحبه استخدامی|جذب نیرو|ats|sourcing',
 sales:'جذب مشتری|بازاریابی میدانی|پیگیری مشتری|فروش مویرگی|مذاکره با مشتری|صدور پیش فاکتور|ویزیت مشتری|فروش تلفنی',product:'roadmap|user story|نقشه راه محصول|backlog|product backlog|برنامه ریزی محصول',support:'تیکت|پاسخگویی به تماس|پاسخ به تماس|پاسخگویی به مشتریان|رضایت مشتریان|پاسخ به مشتریان',
 logistics:'مدیریت حمل|برنامه ریزی مسیر|انبارداری|مدیریت توزیع|حمل و نقل|مسیریابی|پخش کالا'
};
const levels8=[['intern','کارآموز|کارآموزی|کار آموز|کار آموزی|intern|internship|trainee'],['junior','junior|jr|جونیور|تازه کار|مبتدی|بدون سابقه'],['mid','میانی|mid level|midlevel|mid'],['senior','senior|sr|سینیور|ارشد'],['lead','لید|lead|سرپرست|supervisor|رئیس|رییس|team lead'],['manager','مدیر|director|head|manager|chief']];
function levelOf(text){
 let match=null,pos=Infinity;
 for(const [value,words] of levels8)for(const item of words.split('|')){const at=text.indexOf(clean(item));if(at>=0&&at<pos){pos=at;match=value}}
 return match
}
function skillsOf(cv){
 const facts=new Map();
 for(const [id,terms] of roleIndex){
   for(const [label,word] of terms){
    const at=cv.indexOf(word);if(at<0)continue;
    const found=facts.get(id);
    if(!found||at<found.pos)facts.set(id,{pos:at,label,term:word.trim(),combo:false})
   }
 }
 if(facts.has('dental')||facts.has('vet'))facts.delete('medical');
  const drop=(field,...others)=>{if(facts.has(field))for(const o of others)facts.delete(o)};
 drop('helpdesk','support');
  drop('devrel','software');
  drop('cloudsupport','helpdesk','support');
  if(facts.has('quality')){
    if(/ (?:نرم افزار|software|تستر|automation|selenium|sdet) /.test(cv))facts.delete('quality');
    else facts.delete('qa');
  }
  if(facts.has('assembly')&&/ (?:لحیم کاری|مونتاژ کار|مونتاژکار|smd|soldering) /.test(cv))drop('assembly','electric','electronics','hardware');
  drop('accounting','sales','field','finance');drop('data','marketing');drop('product','ai','software');
 drop('hr','business');drop('mlops','ml','infra');if(facts.has('driver')&&facts.get('driver').pos<8)drop('driver','distribution');
 if(facts.has('data')&&facts.get('data').pos<20)drop('data','sales','marketing');
 if(facts.has('admin')&&cv.includes(' جذب ')){facts.delete('driver');facts.delete('fleet')}
 if(/ فروشگاه ها /.test(cv)&&!cv.includes(' فروش '))facts.delete('field');
 if(facts.size>1)facts.delete('software');
 return facts
}
function roleHints(cv,roles){
 if(roles.size&&!(roles.size===1&&(roles.has('software')||roles.has('infra'))))return;
 for(const [id,rules] of Object.entries(suggest)){
  const clues=rules.split('|').filter(k=>cv.includes(clean(k)));
  if(clues.length>=2){
   roles.set(id,{pos:cv.indexOf(clean(clues[0])),label:clues.slice(0,2).join(' + '),combo:true});
   roles.delete('software');if(id==='devops'&&clues.length>=3)roles.delete('infra')
  }
 }
}
const generic=/^(?:کارشناس|کارمند|مسئول|امور|متخصص|مدیر|سرپرست|مدیریت|مهندس|مهندسی|تکنسین|مشاور|پروژه|عمومی|استخدام|همکار|تهران|آقا|اقا|خانم|تمام|وقت|حضوری|دورکاری|کاراموز|توسعه|برنامه|نویس|طراحی|نرم|افزار|اموزش|بیمه|امنیت|مشتری|فنی|انجام|تیم|سابقه|سال|مدل|مرتبط|های|گروه|شرکت|سازمانی|محصول|سیستم|پشتیبانی|با|برای|کار|برق|داده|اطلاعات|senior|junior|software|specialist|expert|manager|business|head|developer|engineer|team|lead|officer|the|for|and|intern|assistant|operations|support|design|data|software|product|development|system|systems|platform)$/;
const hardIgnore=/^(?:word|ورد|اکسل|excel|office|microsoft office|powerpoint|پاورپوینت|google sheets|git|طراحی|مشتری|برق|بیمه|توسعه|نگارش|مدیریت|پشتیبانی|امنیت|اموزش|طراح|فنی|نرم افزار|برنامه نویسی|marketing|software|data|design|support|product|financial|کسب و کار|تجربه|گزارش|مهارت)$/;

// Preserve explicit denials and future study separately from demonstrated work.
// Treat a conjunction as a boundary when the next phrase changes intent,
// keeping lists such as "no experience with SQL and Python" together.
const negativeCue=/(?: فاقد | بدون (?:تجربه|تسلط|سابقه|مهارت|اشنایی|دانش)| نه (?!سال )| به جز | غیر از | نمی ?(?:خواهم|خوام|دانم|دونم|پسندم|توانم)| ندارم | نیستم | مدنظر نیست | بلد نیستم | (?:no|not|never|except|excluding|avoid|without|lacking|lack of|don t|do not|can t|cannot) )/;
const studyCue=/(?: یادگیری (?!ماشین |ماشینی |عمیق )| در حال اموزش | می ?اموزم | دارم یاد می ?گیرم | قصد دارم .{0,60} یاد |در حال یاد گرفتن |برنامه دارم .{0,60} یاد | (?:learning (?!development |and development )|studying |want to learn |plan to learn |beginning to learn ))/;
const workCue=/ (?:پیاده سازی|طراحی کردم|ساختم|کار کردم|استفاده کردم|ساخته ام|توسعه دادم|built|developed|delivered|implemented|deployed|maintained|using|used|managed) /;
const listOf=x=>Array.isArray(x)?x.filter(s=>typeof s==='string'&&s.trim()):[];
function cvSegments(raw){
 const good=[],denied=[],study=[],work=[];
 const parts=String(raw??'').normalize('NFKC').slice(0,100000)
   .replace(/(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/\S+|https?:\/\/\S+|\S+@\S+/gi,' ')
   .replace(/\bNET\.(?=\s|$)/gi,' dotnet ')
   .replace(/[\u200c\u200d]/g,' ').replace(/\b(?:machine|deep) learning\b/gi,m=>m.toLowerCase().startsWith('machine')?'یادگیری ماشین':'یادگیری عمیق')
   .replace(/\s+(?=(?:فاقد |بدون (?:تسلط|مهارت|اشنایی|آشنایی|سابقه|تجربه)|در حال (?:یادگیری|آموزش|اموزش)|قصد یادگیری|علاقه مند به یادگیری|(?:with )?(?:no (?:experience|background|knowledge)|not (?:interested|seeking|looking|proficient)|currently learning|without experience|want to learn|planning to learn)\b))/gi,'؛')
   .split(/[\n;؛!؟]+|\.(?=\s|$)|\s+(?:ولی|اما|بلکه|درحالی که|but|however|yet|whereas)\s+/i);
 for(const part of parts){
   // Remove leading sentiment markers from the preceding clause only.
   const chunks=part.split(/(?:[,،]\s*|\s+(?:و|and)\s+)(?=(?:(?:برای|فاقد|قصد|بدون|تمایل|علاقه|نه |اشنا|آشنا|دنبال|فقط|مسلط|دارای|دارم|با |در حال|بلد|به |سابقه|در جستجو|تجربه|مهارت|هدف|no\b|not\b|avoid\b|learning\b|currently\b|seeking\b|looking\b|proficient|experienced|skilled|i |want to|using |built |working )))/i);
   for(const chunk of chunks){
     const lines=chunk.split(/[,،]|\s+(?:و|and)\s+/i);
     const text=clean(chunk);
     const sink=negativeCue.test(text)&&!/^ (?:بدون سابقه|بدون تجربه|no experience) $/.test(text)?denied:studyCue.test(text)?study:good;
     // A suffix denial belongs to its object, not an earlier independent claim.
     while(sink!==good&&lines.length>1){
       const first=clean(lines[0]);
       if(!negativeCue.test(first)&&!studyCue.test(first)&&
          (/ (?:بلدم|اموختم|کارکردم|اشنا|هستم|دارم|مسلط|تجربه|سابقه|کارشناس|مهندس|مدیر|تحلیلگر|analyst|engineer|developer|accountant|proficient|skilled|experienced) /.test(first)||skillsOf(first).size&&/ (?:کار در|تمایل|علاقه|برای|نمی خواهم) /.test(text))){
         good.push(lines.shift());
       }else break;
     }
     const body=sink===good?chunk:lines.join(' ، ');
     sink.push(body);
     if(sink===good&&workCue.test(text))work.push(body);
   }
 }
 return {text:good.join(' ، '),negative:clean(denied.join(' ')),learning:clean(study.join(' ')),work:clean(work.join(' '))};
}
const remoteTerm='(?:دور ?کار(?:ی)?|از راه دور|از خانه|remote|work from home|fully remote)';
const onlyRemote=new RegExp(' (?:فقط|صرفا|تنها|only) (?:کار |همکاری |موقعیت |به صورت |شغل )?'+remoteTerm+' | '+remoteTerm+' (?:only|فقط) ');
function targetIn(text){
 const candidates=[];
 for(const item of text.split(/[،,;\n]/)){
   const s=clean(item);
   const cue=s.match(/ (?:به دنبال|دنبال|در جست ?و?جو[ی]?|شغل هدف|موقعیت (?:هدف|مورد نظر)|عنوان شغلی هدف|علاقه مند به|هدف شغلی|هدفم|شغل دلخواه|فقط|صرفا|خواهان|looking for|seeking|target(?:ing)?(?: role)?|interested in|applying for) (.{1,140})/);
   let part=cue?.[1]||(/ می ?خوا(?:هم|م) /.test(s)?s:'');
   part=part.replace(/ (?:می ?خواهم|می ?خوام|هستم|با سابقه|با تجربه|with experience|with skills|با مهارت) .*/,'').trim();
   if(!part||/^(?:کار |همکاری )?(?:دور ?کاری|از راه دور|تمام وقت|پاره وقت|remote|یادگیری|یادگیری بیشتر|پیشرفت|رشد|a job|job|work|employment|شغل|استخدام|کار|موقعیت مناسب|فرصت شغلی|همکاری|کاراموزی|internship|تهران|کرج|مشابه|همین حوزه|همین زمینه)$/.test(part))continue;
   if(!skillsOf(asWords(part)).size&&/ (?:دورکاری|از راه دور|تمام وقت|پاره وقت|موقعیت|همکاری|remote|یادگیری|مشابه|همین|کاراموزی) /.test(clean(part)))continue;
   if(!skillsOf(asWords(part)).size&&/علاقه مند به|interested in/.test(s))continue;
   if(!Object.values(locations).some(c=>clean(c)===clean(part)))candidates.push(part);
 }
 return candidates.at(-1)||'';
}

// Keep the calendar and month precision. A year-only interval is an
// estimate; overlapping jobs contribute the union of their months.
function careerDates(text){
 const spans=[],counts=[];
 const digits=text.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15));
 let heading='';
 for(const line of digits.split(/[،,;\n]|[.](?=\s|$)|\s+(?:و|and)\s+(?=(?:به مدت )?(?:\d|یک |دو |سه |چهار |پنج |شش |هفت |هشت |نه |ده ))/i)){
   const part=clean(line);
   if(!part.trim())continue;
   const found=[...skillsOf(asWords(part))].sort((a,b)=>a[1].pos-b[1].pos);
   const role=found[0]?.[0]||heading;
   if(found.length)heading=role;
   const words='یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده'.split(' ');
   const num=part.replace(/ (یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|یازده|دوازده) سال /g,(_,w)=>' '+(words.indexOf(w)+1)+' سال ');
   for(const m of num.matchAll(/ (\d{1,2}) (سال(?:ه)?|years?|yrs?) (?!(?:old|سن|سنم|دارم|گی) )/g)){
     if(+m[1]<=60&&(/ (?:سابقه|تجربه|فعالیت|کار|در|experience|exp|working|as|in|مدت) /.test(num)||found.length))counts.push({role,years:+m[1]});
   }
   for(const m of line.matchAll(/(?:^|[^\d])((?:13|14|19|20)\d{2})(?:[\/.](0?[1-9]|1[012])(?!\d))?\s*(?:تا|[-–—]|to)\s*((?:13|14|19|20)\d{2}|اکنون|کنون|حال حاضر|امروز|present|current|now)(?!\d)(?:[\/.](0?[1-9]|1[012])(?!\d))?/gi)){
     const jy=+m[1]<1600,now=new Date();
     const current=now.getUTCFullYear()-(jy?(now.getUTCMonth()<2?622:621):0);
     const end=Number(m[3])||current;
     if(!role||end>current+1||end<+m[1]||end-Number(m[1])>60)continue;
     const month=(y,n)=>Number(y)*12+Number(n||1)-1+(jy?621*12+3:0);
     const from=month(m[1],m[2]),to=Number(m[3])?month(end,m[4]):now.getUTCFullYear()*12+now.getUTCMonth();
     if(to<=from)continue;
     spans.push({from,to,role,start:m[1]+(m[2]?'/'+m[2]:''),end:m[3]+(m[4]?'/'+m[4]:''),approximate:!m[2]||!m[4]});
   }
 }
 return {spans,counts};
}
function experienceFor(history,id){
 const related=r=>!id||r===id||r==='software'&&['frontend','backend','fullstack','dotnet','mobile','android','ios'].includes(id)||
   r==='sales'&&['field','phone','client'].includes(id);
 const spans=history.spans.filter(s=>related(s.role)).sort((a,b)=>a.from-b.from);
 let months=0,end=0;
 for(const s of spans){
   months+=Math.max(0,s.to-Math.max(s.from,end));
   end=Math.max(end,s.to);
 }
 const direct=history.counts.filter(c=>related(c.role)).map(c=>c.years);
 if(direct.length)return {years:Math.max(...direct),approximate:false};
 return {years:months?Math.floor(months/12*10)/10:null,approximate:spans.some(s=>s.approximate)};
}
function cityFor(cv){
 let city='',best=Infinity;
 const cities=new Set([...Object.values(locations),...'یزد ساری اراک قزوین ارومیه همدان قم سنندج بوشهر اردبیل زنجان گرگان کرمانشاه'.split(' '),...jobs.map(j=>j.city).filter(s=>s&&s!=='شهر نامشخص')]);
 for(const [name,value] of [...Object.entries(locations),...[...cities].map(s=>[s,s])]){
   const pos=cv.indexOf(clean(name));
   if(pos>=0&&pos<best){city=value;best=pos}
 }
 return city;
}
// A role objective directs retrieval. Only stated skills in the remaining
// text (or the user's explicit override) qualify as evidence in a draft.
function evidenceOnly(text){
 const focus=/ (?:به دنبال|دنبال|در جست ?و?جوی?|شغل هدف|موقعیت (?:هدف|مورد نظر)|عنوان شغلی هدف|هدف شغلی|هدفم|شغل دلخواه|خواهان|علاقه مند به|متقاضی|looking for|seeking|targeting|target (?:role|position|job)|interested in|applying for|aspiring|aiming for) /;
 return String(text).split(/[،,؛;\n]/).map(part=>{
  const s=clean(part),hit=focus.exec(s);
  if(!hit)return / می ?خوا(?:هم|م) /.test(s)?'':part;
  const rest=s.slice(hit.index+hit[0].length);
  const proof=rest.search(/ (?:مسلط به|تجربه دارم|سابقه دارم|تسلط دارم|من با|i have|i built|i developed|my skills|proficient in|skilled in) /);
  return s.slice(0,hit.index)+(proof>=0?rest.slice(proof):'')
 }).join(' ، ')
}
function profile(raw,forced='',prefs={}){
 const parts=cvSegments(raw);
 const cv=clean(parts.text),focus=clean(forced||targetIn(parts.text));
 const targeted=focus.trim().length>1;
 const jobText=targeted?focus:cv;
 const roles=skillsOf(asWords(jobText));
 roleHints(jobText,roles);
 const primary=[...roles].sort((a,b)=>a[1].pos-b[1].pos)[0];
 const priority=primary?.[1].pos??0;
 const excluded=skillsOf(asWords(parts.negative));
 // Excluding a narrow role should not suppress an explicitly selected broader one.
 for(const id of roles.keys())if(targeted)excluded.delete(id);
 const seniority=prefs.seniority??(levelOf(focus)||levelOf(cv.slice(0,110).replace(/(?:mentoring|منتورینگ|اموزش|training|مدیر مستقیم|گزارش به) .{0,38}/g,' ')));
 const history=careerDates(parts.text);
 if(!history.counts.some(c=>c.role)&&roles.size===1&&!targeted)for(const c of history.counts)c.role=primary[0];
 const yearsFor=id=>prefs.years!==undefined?{years:Number.isFinite(prefs.years)&&prefs.years>=0?prefs.years:null,approximate:false}:experienceFor(history,id);
 const remoteOnly=prefs.remoteOnly??onlyRemote.test(cv);
 const internshipOnly=prefs.internshipOnly??(seniority==='intern'&&(!/ (?:سابقه کاراموزی|internship experience|former intern) /.test(cv)||targeted));
 const override=Array.isArray(prefs.skills);
 const skillsText=override?clean(listOf(prefs.skills).join(' , ')):clean(evidenceOnly(parts.text));
 const blocked=clean(listOf(prefs.excludedSkills).join(' '));
 const has=s=>skillMatch(skillsText,s)&&!skillMatch(blocked,s);
 const denied=s=>skillMatch(blocked,s)||(!override&&skillMatch(parts.negative,s)&&!has(s));
 const exactJob=jobs.find(j=>j.title&&clean(j.title)===jobText);
 const label=exactJob?.title||(targeted?jobText.trim():primary?.[1].label||'');
 return {cv,parts,roles,priority,primary,label,jobText,excluded,seniority,history,yearsFor,has,denied,targeted,
   internshipOnly,remoteOnly,remote:remoteOnly||new RegExp(' '+remoteTerm+' ').test(cv),
   hospitalOnly:/ (?:بیمارستان|hospital) /.test(focus)&&roles.has('medical')};
}
function analyzeProfile(raw){
 const p=profile(raw);
 const read=check=>[...new Set(skillGroups.filter(g=>check(g[0])).map(g=>g[0]))];
 const duration=p.yearsFor(p.primary?.[0]);
 return {role:p.label,skills:read(p.has),years:duration.years,roleYears:duration.years,approximateYears:duration.approximate,
   intervals:p.history.spans.map(({role,start,end,approximate})=>({role:roleIndex.find(([id])=>id===role)?.[1][0][0]||role,start,end,approximate})),
   city:cityFor(p.cv),seniority:p.seniority||'',remoteOnly:p.remoteOnly,internshipOnly:p.internshipOnly,
   negated:read(p.denied),learning:read(s=>skillMatch(p.parts.learning,s)&&!p.has(s))};
}
function skillMatch(cv,skill){
 const k=clean(skill);
 if(!k.trim())return false;
 if(dict.get(k)?.includes(' javascript '))cv=cv.replace(/ (?:node|next|vue|react|express|nuxt) js /g,' ');
 if(dict.get(k)?.includes(' java '))cv=cv.replace(/ جاوا اسکریپت /g,' ');
 if(dict.get(k)?.includes(' word '))cv=cv.replace(/ ورد پرس /g,' ');
 return (dict.get(k)||[k]).some(word=>cv.includes(word))
}
function isRoleSecondary(role,roles,priority){const ev=roles.get(role.id);return ev&&ev.pos-priority>95&&priority<32&&roles.size>1}
function relevantEvidence(hit,title){return hit.filter(x=>!title.includes(clean(x))).length}
function rank(raw,forced='',prefs={}){
 const p=profile(raw,forced,prefs),out=[];
 const {cv,jobText,roles}=p;
 const tokens=new Set(jobText.trim().split(' '));
 const cityWords=new Set(jobs.map(j=>j.city).filter(Boolean).map(asLocation));
 const cityNames=new Set(jobs.map(j=>j.city).filter(c=>c&&c!=='شهر نامشخص'&&cv.includes(clean(c))));
 for(const [e,f] of Object.entries(locations))if(cv.includes(clean(e)))cityNames.add(f);
 for(const j of jobs){
  if(!j.title||j.closed===true||j.expired===true||Date.parse(j.expiresAt)<Date.now())continue;
  if(p.remoteOnly&&(j.workMode==='hybrid'||j.workMode==='onsite'||!(j.remote===true||j.workMode==='remote')))continue;
  if(prefs.city&&clean(j.city)!==clean(prefs.city))continue;
  if(p.hospitalOnly&&!/ (?:بیمارستان|hospital) /.test(clean([j.title,j.company,j.description].join(' '))))continue;
  if(Number.isFinite(prefs.minSalary)&&prefs.minSalary>0){
   const c=j.compensation;
   const ceiling=c?.max??c?.min;
   if(!Number.isFinite(ceiling)||!['IRT','IRR'].includes(c.currency)||c.period!=='month'||ceiling/(c.currency==='IRR'?10:1)<prefs.minSalary)continue;
  }
  const full=clean(j.title),title=asWords(full),jr=skillsOf(title);
  if([...jr.keys()].some(k=>p.excluded.has(k)))continue;
  const exactTitle=full.trim().length>=2&&jobText.includes(full)&&
    (full.trim().includes(' ')||jr.size>0||!generic.test(full.trim())&&!hardIgnore.test(full.trim())&&!cityWords.has(full.trim()));
  let role=null;
  for(const [id,ev] of roles){
   let direct=jr.has(id);
   const near=direct?id:nearby[id]?.find(a=>jr.has(a));
   if(!near)continue;
   const other=jr.get(near);
   const earlier=ev.pos-p.priority<=10;
   const exact=direct&&(jobText.includes(full)||jobText.includes(title));
   const support=[...roles.keys()].filter(k=>jr.has(k)).length;
   const weight=(direct?90:49)+(ev.pos===p.priority?9:0)+Math.min(14,Math.max(0,support-1)*10)+(ev.term===other.term?6:0)+(earlier?15:ev.pos-p.priority>100?-14:0)+(exact?18:0)+(ev.combo?-10:0)+(other.pos<26?5:0);
   if(!role||role.weight<weight)role={id,label:ev.label,target:other.label,direct,weight,combo:ev.combo}
  }
  if(exactTitle&&(!p.targeted||full===jobText||role?.direct)){
   if(!role?.direct)role={label:j.title,target:j.title,direct:true,weight:125};
   role.weight+=full===jobText?42:12;
   if(j.title===String(forced||raw).trim())role.weight+=1;
  }
  if(!role&&p.internshipOnly&&!roles.size&&/^(?:کار ?اموز(?:ی)?|internship|intern|trainee)(?: می ?خواهم)?$/.test(jobText.trim())){
    role={label:jobText.trim(),target:'کارآموزی',direct:true,weight:91};
  }
  if(!role&&!jr.size){
    const distinct=[...new Set(title.trim().split(' ').filter(k=>k.length>2&&!generic.test(k)&&!cityWords.has(k)&&!/^\d+$/.test(k)))];
    const common=distinct.filter(k=>tokens.has(k));
    if((common.length>=2&&common.length>=distinct.length*.5)||(distinct.length===1&&common[0]?.length>=5&&jobText.includes(title))){
     const phrase=common.slice(0,3).join(' ');
     role={label:phrase,target:phrase,direct:true,weight:94}
    }
  }
  const required=listOf(j.requiredSkills),preferred=listOf(j.preferredSkills).filter(s=>!required.includes(s));
  const alternatives=Array.isArray(j.alternativeSkillGroups)?j.alternativeSkillGroups.map(listOf).filter(g=>g.length):[];
  const reqHit=required.filter(s=>p.has(s)),reqGap=required.filter(s=>!p.has(s));
  for(const group of alternatives){
   const matched=group.find(k=>p.has(k));
   if(matched)reqHit.push(matched);else reqGap.push(group.join(' یا '))
  }
  const prefHit=preferred.filter(s=>p.has(s));
  const contextual=listOf(j.skills).filter(k=>!generic.test(clean(k).trim())&&!hardIgnore.test(clean(k).trim())&&!required.includes(k)&&!preferred.includes(k)&&p.has(k));
  const hit=Array.from(new Set([...reqHit,...prefHit,...contextual]));
  if(!role&&!(reqHit.length>=2&&reqHit.length>reqGap.length&&!roles.size&&!p.targeted))continue;
  if(!role)role={label:reqHit.join(' + '),target:'مهارت‌های الزامی',direct:false,weight:55,combo:true};
  if(!role.direct&&(prefs.allowRelated===false||(p.targeted&&!prefs.allowRelated)))continue;
  if(role.direct&&!exactTitle&&isRoleSecondary(role,roles,p.priority)&&!hit.length)continue;
  const adjacentAllowed=['software','backend','frontend','fullstack','dotnet','devops','sre','data','bi','dataeng','mobile','logistics','distribution','fleet','ai','ml','science','marketing','hr','recruit','accounting','finance','security','network','sysadmin','project','scrum','helpdesk','support','sales','phone','field','client'].includes(role.id);
  if(!role.direct&&!role.combo&&!adjacentAllowed&&relevantEvidence(hit,title)===0)continue;
  const relevant=hit.filter(x=>!title.includes(clean(x))&&(!role.label||!clean(role.label).includes(clean(x))));
  const jl=levelOf(clean(j.requirements?.seniority))||levelOf(clean(j.title))||levelOf(clean(j.requirements?.employmentType));
  const sameLevel=jl&&jl===p.seniority;
  const mismatch=!!jl&&!!p.seniority&&!sameLevel;
  const isIntern=jl==='intern'||levelOf(full)==='intern'||levelOf(clean(j.requirements?.employmentType))==='intern',entry=p.seniority==='intern'||p.seniority==='junior';
  const high=['senior','lead','manager'].includes(jl);
  if(p.internshipOnly&&!isIntern)continue;
  if(!role.direct&&((high&&entry)||(isIntern&&!entry)))continue;
  const location=cityNames.has(j.city),remote=p.remote&&(j.remote===true||j.workMode==='remote');
  const {years,approximate:approximateYears}=p.yearsFor(role.id||p.primary?.[0]);
  const min=j.requirements?.minYears,yearsKnown=Number.isFinite(min)&&Number.isFinite(years),short=yearsKnown&&years<min;
  const prefGap=preferred.filter(s=>!p.has(s));
  const conflicts=required.filter(p.denied);
  const evidence=hit.map(skill=>({skill,kind:skillMatch(p.parts.work,skill)?'work':'mention'}));
  const levelAdjustment=sameLevel?14:isIntern&&!entry?-18:high&&entry?-23:high&&years!==null&&years<2?-13:mismatch?-6:0;
  const coverage=reqHit.length+reqGap.length;
  const score=role.weight+(role.direct?0:-3)+(location?12:0)+(remote?12:0)+levelAdjustment+(short?-15:yearsKnown?5:0)+(coverage?(reqHit.length-reqGap.length)*20/coverage:0)+Math.min(6,prefHit.length*3)+Math.min(9,relevant.length*3)+Math.min(8,evidence.filter(e=>e.kind==="work").length*4)-Math.min(18,conflicts.length*9);
  if(score<42)continue;
  out.push({j,role,hit,reqHit,reqGap,prefHit,location,remote,sameLevel,mismatch,jl,score,yearsKnown,short,min,seniority:p.seniority,years,approximateYears,prefGap,conflicts,evidence,exactTitle,targeted:p.targeted});
 }
 const directCount=out.filter(x=>x.role.direct).length;
 return out.filter(x=>x.role.direct||directCount<5||x.hit.length>=2).sort((a,b)=>b.score-a.score||Date.parse(b.j.postedAt||b.j.checkedAt)-Date.parse(a.j.postedAt||a.j.checkedAt))
}
const sample='کارشناس فروش با سه سال تجربهٔ فروش تلفنی، مذاکره و ارتباط با مشتریان در تهران. مسلط به CRM و Excel.';
const validLink=s=>/^(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/[^\s/?#]+\/?(?:[?#]\S*)?$/i.test(s);
const filterJobs=(rows,city,remote)=>rows.filter(({j})=>(!city||j.city===city)&&(!remote||j.remote===true));
/* KARCHIN_ABSORB */const compact=x=>String(x??'').replace(/\s+/g,' ').trim();
const when=t=>Number.isFinite(Date.parse(t))?new Date(t).toLocaleString('fa-IR',{timeZone:'Asia/Tehran',month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'}):'زمان نامشخص';
const uniqueTerms=Array.from(new Set(skillTerms)).map(t=>[t,dict.get(clean(t))||[clean(t)]]);
function absorb(payload){
 if(!Array.isArray(payload.jobs))throw Error();
 const unique=new Map();
 for(const x of payload.jobs){
  let u;
  try{u=new URL(x.url);if(u.protocol!=='https:'||u.password||u.username)continue}catch{continue}
  const key=u.href.replace(/\/$/,'')+(x.applyOnBoard?'|'+[x.company,x.title,x.city].map(clean).join('|'):'');
  if(unique.has(key)||!compact(x.title)||!compact(x.company))continue;
  const title=compact(x.title),description=compact(x.description),normalized=clean(title+' '+description);
  const tags=Array.isArray(x.skills)?x.skills.map(compact).filter(Boolean):[];
  const known=new Set(tags.map(clean));
  for(const [term,patterns] of uniqueTerms){
    if(!known.has(clean(term))&&patterns.some(k=>normalized.includes(k)))tags.push(term);
  }
  const j={employerDisclosed:typeof x.employerDisclosed==='boolean'?x.employerDisclosed:null,sourceEvidence:x.sourceEvidence??null,occupation:compact(x.occupation||''),brand:compact(x.brand||''),title,compensation:x.compensation??null,skillEvidence:Array.isArray(x.skillEvidence)?x.skillEvidence:[],freshness:x.freshness??null,closed:x.closed,expired:x.expired,requiredSkills:x.requiredSkills||[],preferredSkills:x.preferredSkills||[],alternativeSkillGroups:x.alternativeSkillGroups||[],requirements:x.requirements||{},saveKey:x.applyOnBoard?key:u.href,applyOnBoard:!!x.applyOnBoard,company:compact(x.company),url:u.href,city:compact(x.city)||'شهر نامشخص',source:compact(x.sourceName)||u.hostname,checkedAt:x.lastSeen,postedAt:x.postedAt,expiresAt:x.expiresAt,workMode:x.workMode,remote:x.workMode==='hybrid'?null:typeof x.remote==='boolean'?x.remote:null,description,skills:Array.from(new Set(tags))};
  unique.set(key,j)
 }
 return [...unique.values()].sort((a,b)=>Date.parse(b.checkedAt)-Date.parse(a.checkedAt))
}

export { jobs, rank, absorb, filterJobs, analyzeProfile }
