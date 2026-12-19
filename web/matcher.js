const jobs=[];
const clean = s => ' '+String(s).normalize('NFKC').replace(/(?:\.NET\b|دات[‌\s]*نت)/ig,' dotnet ').replace(/\bNET\./g,' dotnet ').replace(/(?:#C\b|\bC\s*#)/gi,' csharp ').replace(/C\+\+/gi,' cpp ').replace(/C#/gi,' csharp ').toLowerCase().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/https?:\/\/\S+|www\.\S+|\S+@\S+/g,' ').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[أإآ]/g,'ا').replace(/[ةۀ]/g,'ه').replace(/[\u0640\u064b-\u065f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+های? /g,' ').replace(/ +/g,' ').replace(/کسب ?و ?کار/g,'کسب و کار').replace(/محتوای(?= |$)/g,'محتوا').replace(/سئوی(?= |$)/g,'سئو').trim()+' ';
const skillTerms=['SQL','Python','Airflow','ETL','Power BI','Tableau','Metabase','Deep Learning','LLM','RAG','JavaScript','TypeScript','React','Vue','Next.js','Node.js','ASP.NET','C++','C#','PHP','Laravel','Flutter','Swift','iOS','Angular','Django','SEO','QA','Git','Scrum','SAP','AutoCAD','SolidWorks','PowerPoint','WordPress','Linux','Kafka','Redis','Kubernetes','Docker','Java','Android','Kotlin','Figma','Photoshop','Illustrator','Excel','CRM','Google Sheets','PostgreSQL','MongoDB','Oracle','Salesforce','VMware','MikroTik','FortiGate','CI/CD','جذب و استخدام','تحلیل مالی','تحلیل داده','مذاکره','تولید محتوا','حسابداری','حقوق و دستمزد','تست نرم‌افزار','سیستم طراحی','شبکه‌های اجتماعی','یادگیری ماشین','گزارش‌گیری','دیجیتال مارکتینگ'];
const skillGroups = [
'CNC|سی ان سی','C#|سی شارپ','C++|سی پلاس پلاس','Machine Learning|یادگیری ماشین|ml','Tableau|تبلو','CI/CD|سی ای سی دی',
'WordPress|وردپرس|ورد پرس','PHP|پی اچ پی','Laravel|لاراول','Flutter|فلاتر','Angular|انگولار','Django|جنگو','Vue|vuejs|ویو جی اس','Next.js|nextjs|نکست جی اس','PostgreSQL|postgres|پستگرس','MongoDB|مونگو دی بی','Git|گیت','Scrum|اسکرام','PowerPoint|پاورپوینت','AutoCAD|اتوکد','Illustrator|ایلاستریتور','تست نرم افزار|software testing','دیجیتال مارکتینگ|digital marketing|بازاریابی دیجیتال','حقوق و دستمزد|payroll','حسابداری|accounting|accountant|حسابدار',
'React|ری اکت|ریکت|reactjs','JavaScript|جاوا اسکریپت|جاوااسکریپت|js','TypeScript|تایپ اسکریپت|ts','SEO|سئو','Node.js|nodejs|نود جی اس','QA|تضمین کیفیت|quality assurance','Go|golang|گو لنگ|گولنگ','Python|پایتون','Kotlin|کاتلین','Android|اندروید','Java|جاوا','Kafka|کافکا','SQL|اس کیو ال|اسکیوال','Airflow|ایرفلو','Kubernetes|کوبرنتیز|کوبرنتس|k8s','Docker|داکر','DevOps|دوآپس|دو اپس|دواپس','Spark|اسپارک','Power BI|powerbi|پاور بی آی|پاوربی آی','Linux|لینوکس','Jetpack Compose|جت پک کامپوز','Microservices|میکروسرویس|microservice','آمار|statistics','رهبری تیم|سرپرستی تیم|team leadership|team lead','معماری نرم‌افزار|software architecture','سیستم‌های توزیع‌شده|distributed systems','جستجوی معنایی|semantic search','یادگیری ماشین|machine learning|ml','طراحی آزمایش|experiment design','LLM|llms|large language models','Excel|اکسل','Word|ورد','Google Sheets|گوگل شیت|گوگل شیتس','Office|آفیس','CRM|مدیریت ارتباط با مشتری','مدیریت پروژه|project management|project manager','مذاکره|negotiation|negotiations','برنامه‌ریزی|planning','فروش|sales|selling','فروش تلفنی|telesales|telemarketing|phone sales','فروش حضوری|فروش میدانی|field sales','مدیریت حساب|account management','تحلیل فروش|sales analysis','توسعه کسب‌وکار|business development','توسعه بازار|market development','گزارش مالی|financial reporting','بازاریابی محصول|product marketing','بازاریابی میدانی|field marketing','جذب مشتری|customer acquisition','حفظ مشتری|retention','تحلیل کمپین|campaign analysis|campaign analytics','تحقیقات بازار|market research','نویسندگی|copywriting|کپی رایتینگ','شبکه‌های اجتماعی|social media|سوشال مدیا|شبکه اجتماعی','پشتیبانی مشتری|customer support|customer service|پشتیبانی مشتریان','بازاریابی رشد|growth marketing','نرخ تبدیل|conversion rate','حسابداری|accountant|accounting|حسابدار','مالیات|tax|taxation','ارزش افزوده|vat','Photoshop|فتوشاپ','Illustrator|ایلوستریتور','InDesign|ایندیزاین','Figma|فیگما','UX|تجربه کاربر|تجربه کاربری|user experience','UI|رابط کاربری|user interface','پژوهش کاربر|user research|ux research|تحقیق کاربر','پروتوتایپ|prototyping|prototype','سیستم طراحی|دیزاین سیستم|design system|design systems','منابع انسانی|human resources|hr|hrbp','گزارش‌گیری|reporting','تنخواه|petty cash','حسابرسی داخلی|internal audit|internal auditor','کنترل داخلی|internal control','ارزیابی ریسک|risk assessment','مدیریت تأمین‌کننده|vendor management|supplier management','قیمت‌گذاری|pricing','تحلیل داده|data analysis|data analytics|آنالیز داده','مدیریت فروش|sales management','زبان انگلیسی|english|انگلیسی','تحلیل مالی|financial analysis','برنامه‌ریزی استراتژیک|strategic planning','اینستاگرام|instagram','تولید محتوا|content creation','تدوین ویدئو|تدوین ویدیو|video editing','برنامه‌ریزی مالی|financial planning','تحلیل سود و زیان|p l analysis','کنترل مالی|financial control','جذب و استخدام|recruitment|recruiting|talent acquisition|جذب نیرو','صدور بلیت|ticketing|صدور بلیط','گردشگری|tourism','مدیریت محصول|product management|product manager','تحلیل قیف|funnel analysis','A/B Testing|ab testing|تست ای بی'
].map(v=>v.split('|'));
const knownTerms=new Set(skillGroups.flat().map(clean));
for(const term of skillTerms)if(!knownTerms.has(clean(term)))skillGroups.push([term]);
// Equivalence, not relatedness. A short spelling is accepted only at a token boundary.
// Merge overlapping groups before deciding coverage, including repeated feed aliases.
skillGroups.push(
 ['.NET','dotnet','دات نت','داتنت'],['ASP.NET','asp dotnet','ای اس پی دات نت'],
 ['React','React.js','ری اکت جی اس'],['Vue','Vue.js'],['Node.js','نودجی اس'],
 ['JavaScript','Java Script'],['TypeScript','Type Script'],['Kubernetes','کیوبرنتیز'],
 ['PostgreSQL','postgre sql','پستگرس کیوال'],['MySQL','مای اس کیو ال','مای اسکیوال'],
 ['SQL Server','MSSQL','Microsoft SQL Server','اس کیو ال سرور'],['SQLite','اس کیو لایت'],
 ['HTML','HTML5'],['CSS','CSS3'],['Spring Boot','اسپرینگ بوت'],['FastAPI','فست ای پی آی'],
 ['GraphQL','گراف کیو ال'],['Redis','ردیس'],['AWS','Amazon Web Services'],['Azure','آژور'],
 ['Terraform','ترافورم'],['Ansible','انسیبل'],['Jenkins','جنکینز'],['Grafana','گرافانا'],
 ['GitLab','گیت لب'],['GitHub','گیت هاب'],['Jira','جیرا'],['Selenium','سلنیوم'],
 ['R','زبان آر'],['C','زبان سی'],['Pandas','پانداس'],['NumPy','نامپای'],['DAX','دکس'],
 ['Linux','لینوکس'],['Power BI','پاور بیای','پاوربیای'],['Deep Learning','یادگیری عمیق'],
 ['ثبت اسناد حسابداری','ثبت سند حسابداری','journal entries'],['دفترداری','دفتر داری','bookkeeping'],
 ['سپیدار','Sepidar'],['مغایرت‌گیری بانکی','مغایرت بانکی','bank reconciliation'],
 ['صورت‌های مالی','financial statements'],['بهای تمام‌شده','cost accounting'],
 ['انبارداری','warehouse management'],['کنترل موجودی','inventory control'],
 ['زنجیره تأمین','supply chain'],['خرید و تدارکات','procurement'],
 ['کنترل کیفیت','quality control','QC'],['مونتاژ','assembly'],['جوشکاری','welding'],
 ['ماشینکاری','ماشین کاری','machining'],['نقشه‌خوانی','نقشه خوانی صنعتی','blueprint reading'],
 ['فروش سازمانی','B2B sales','فروش B2B'],['فروش تلفنی','inside sales'],
 ['پشتیبانی مشتری','customer care'],['مدیریت ارتباط با مشتریان','CRM'],
 ['بازاریابی تلفنی','telemarketing'],['فروش حضوری','ویزیتوری'],
 ['طراحی گرافیک','graphic design'],['تولید محتوا','content production'],
 ['پشتیبانی فنی','technical support'],['مصاحبه شغلی','مصاحبه استخدامی','candidate interviewing'],
 ['Nuxt.js','nuxtjs','ناکست'],['Tailwind CSS','tailwind','تیلویند'],['Redux','ریداکس'],
 ['NestJS','nestjs','نست جی اس'],['Express.js','expressjs','اکسپرس جی اس'],
 ['Playwright','پلی رایت'],['Cypress','سایپرس'],['Postman','پستمن'],
 ['Elasticsearch','الستیک سرچ'],['RabbitMQ','ربیت ام کیو'],
 ['Prometheus','پرومتئوس'],['Nginx','انجین ایکس'],['Helm','هلم'],
 ['همکاران سیستم','Rahkaran'],['نرم افزار هلو','حسابداری هلو']
);
const aliases=[],dict=new Map(),canonicalSkillIndex=new Map();
for(const names of skillGroups){
 const group=[...new Set(names.map(clean).filter(k=>k.trim()))];
 const found=group.map(k=>dict.get(k)).find(Boolean);
 const target=found||[];
 if(!found)aliases.push(target);
 const key=found?canonicalSkillIndex.get(found[0]):names[0];
 for(const item of group){
  if(!target.includes(item))target.push(item);
  dict.set(item,target);
  canonicalSkillIndex.set(item,key);
 }
}
function skillKey(value){const key=clean(value);return canonicalSkillIndex.get(key)||key.trim()}
function uniqueSkills(items,skip=new Set(),skKey=skillKey){
 const out=[],seen=new Set(skip);
 for(const label of listOf(items)){
  const key=skKey(label);
  if(!key||seen.has(key))continue;
  seen.add(key);out.push(label.trim());
 }
 return out;
}
const roleText="android:اندروید|android|کاتلین|kotlin|Jetpack Compose\nios:برنامه نویس ios|ios developer|swiftui|توسعه دهنده آی او اس|ios engineer|برنامه نویس آی او اس|توسعه دهنده ios\nmobile:برنامه نویس موبایل|توسعه دهنده موبایل|mobile developer|mobile engineer|mobile app|موبایل دولوپر|react native|فلاتر|flutter\nfrontend:فرانت اند|front end developer|frontend developer|توسعه دهنده فرانت اند|فرانتند|صفحه آرایی وب|frontend|front end|React|reactjs|vue|vuejs|ویو جی اس|angular|next js|nextjs|nuxt|nuxtjs|ناکست|ری اکت|ریکت|انگولار|فرانت|طراح صفحات وب|frontend engineer|web frontend developer\nbackend:بک اند|backend developer|back end developer|توسعه دهنده بک اند|بکند|سمت سرور|backend|back end|server side|asp net|django|fastapi|فست ای پی آی|laravel|nodejs|node js|nestjs|نست جی اس|express js|expressjs|spring boot|جنگو|لاراول|نود جی اس|توسعه دهنده سرور|برنامه نویس سرور|بک اند دولوپر|server side developer\nfullstack:فول استک|فولستک|تمام پشته|full stack|fullstack|فول استک وب\ndotnet:دات نت|داتنت|dotnet|csharp|asp net\nsoftware:مهندسی نرم افزار|مهندس نرم افزار|توسعه نرم افزار|توسعه دهنده نرم افزار|برنامه نویس|برنامه نویسی|software engineer|software developer|programmer|software development|برنامه نویس نرم افزار|کارشناس توسعه نرم افزار|کارشناس نرم افزار|کارشناس برنامه نویسی|software programmer\nqa:تست نرم افزار|آزمون نرم افزار|کنترل کیفیت نرم افزار|تضمین کیفیت نرم افزار|تست اتوماسیون|تستر|تست خودکار|تست دستی|qa|sdet|software testing|quality assurance|test engineer|test automation|software tester|selenium|playwright\nembedded:امبدد|میکروکنترلر|میکرو کنترلر|سیستم نهفته|سیستم تعبیه شده|embedded|firmware|stm32|میکروکنترولر\ndesktop:برنامه نویس دسکتاپ|توسعه دسکتاپ|desktop|ide engineer|توسعه ابزار برنامه نویسی|محیط توسعه یکپارچه\nvision:پردازش تصویر|بینایی ماشین|بینایی کامپیوتر|computer vision|image processing|opencv\ndata:تحلیلگر داده|کارشناس تحلیل داده|کارشناس تحلیلگر داده|تحلیلگر داده‌ها|data reporting analyst|analytics analyst|تحلیل گر داده|تحلیل داده|آنالیز داده|دیتا آنالیست|دیتا انالیست|data analyst|data analytics|data analysis|تحلیلگر دیتا|آنالیست داده|کسب و کار تحلیلی|business analytics|data analytics specialist|متخصص تحلیل داده|تحلیلگر اطلاعات|آنالیزور داده|تحلیل گر دیتا\nbi:هوش تجاری|هوش کسب و کار|business intelligence|bi developer|bi analyst|bi engineer|توسعه دهنده bi|کارشناس bi|داده نمایی|گزارش سازی|تحلیل داشبورد|تحلیل هوش کسب و کار|power bi developer|کارشناس هوش سازمانی\ndataeng:مهندسی داده|مهندس داده|مهندسی دیتا|مهندس دیتا|دیتا انجینیر|data engineering|data engineer|data pipeline|زیرساخت داده|پردازش کلان داده|مهندسی کلان داده|مهندس کلان داده|etl developer\nscience:دانشمند داده|دانشمند علم داده|علم داده|علوم داده|دیتا ساینس|data scientist|data science\nml:یادگیری ماشین|یادگیری ماشینی|مهندس یادگیری عمیق|machine learning|ml engineer|deep learning|مهندس مدل سازی\nai:هوش مصنوعی|هوش ماشینی|artificial intelligence|ai engineer|applied ai|مهندس ai|برنامه نویس ai|مدل زبانی بزرگ|پردازش زبان طبیعی|nlp engineer\nmlops:پلتفرم یادگیری ماشین|ml platform|mlops|ml ops|استقرار مدل\nquant:کوانت|مالی کمی|تحلیلگر کمی|quantitative|quant analyst|quant researcher\ndba:پایگاه داده|ادمین دیتابیس|دیتابیس|بانک اطلاعاتی|dba|database administrator|database admin|database engineer|database specialist|راهبر بانک اطلاعات|مدیر بانک اطلاعات\nsql:sql developer|توسعه دهنده sql|برنامه نویس sql|توسعه sql\ndevops:دواپس|دواپز|دو اپس|دو اپز|دیواپس|دیو اپس|دیو اپز|دوآپس|devops|dev ops|دِو اُپس|دوآپس\nsre:پایداری سایت|قابلیت اطمینان سایت|پایداری سرویس|مهندس پایداری|sre|site reliability|reliability engineer\ninfra:زیرساخت|زیر ساخت|infrastructure|مهندسی ابر|cloud engineer|platform engineer\nsysadmin:ادمین سیستم|مدیر سیستم|مدیریت سرور|راهبر سیستم|سیستم ادمین|sysadmin|system administrator|systems administrator|system admin|linux administrator\nnetwork:مهندس شبکه|کارشناس شبکه|مدیر شبکه|زیرساخت شبکه|مدیریت شبکه|بهینه سازی شبکه|مهندسی شبکه|شبکه کامپیوتری|network engineer|network specialist|network administrator|network optimization|ccna|ccnp\nsecurity:امنیت اطلاعات|امنیت شبکه|امنیت نرم افزار|امنیت سایبری|عملیات امنیت|امنیت فناوری|امنیت سیستم|cyber security|cybersecurity|information security|security engineer|appsec|soc|siem|تحلیلگر امنیت\nit:فناوری اطلاعات|کارشناس it|it specialist|it support|کارشناس فناوری\ncloudsupport:پشتیبان ابری|پشتیبانی فنی مشتریان خدمات ابری|پشتیبانی ابری|پشتیبانی خدمات ابری|پشتیبانی فنی ابر|cloud support|cloud technical support\nhelpdesk:پشتیبانی فنی|هلپ دسک|هلپدسک|help desk|helpdesk|technical support|service desk|پشتیبان فنی|پشتیبانی نرم افزار|پشتیبان نرم افزار|کارشناس میز خدمت|میز خدمت فناوری اطلاعات|پشتیبان سیستم\nproduct:مدیر محصول|مدیریت محصول|مالک محصول|صاحب محصول|کارشناس محصول|پروداکت منیجر|پروداکت اونر|product manager|product owner|product management|مدیر تولید نرم افزار\nux:طراح محصول|طراحی محصول|تجربه کاربری|تجربه کاربر|رابط کاربری|طراحی رابط|ui ux|ux ui|product designer|product design|ux designer|ui designer|ux researcher|user experience\ndesign:گرافیست|طراح گرافیک|طراحی گرافیک|graphic designer|graphic design|creative designer|مدیر هنری|art director\nvideo:ویدیوگرافر|ویدئوگرافر|تدوین ویدیو|تدوینگر|فیلمبردار|videographer|video editor|video production\nproject:مدیریت پروژه|مدیر پروژه|کنترل پروژه|پروژه چابک|pmo|project manager|project management|project control|مدیر طرح\nscrum:اسکرام|scrum master|agile coach|scrum|مدیریت پروژه چابک\nprocess:سیستم ها و روش ها|سیستم و روش|بهبود فرایند|بهبود فرآیند|مدیریت فرایند|مدیریت فرآیند|bpms|process improvement|systems and methods\nbusiness:تحلیلگر فرایندهای کسب و کار|تحلیلگر فرایند کسب و کار|تحلیل فرایندهای کسب و کار|تحلیل فرایند کسب و کار|business process analyst|تحلیل کسب و کار|تحلیلگر کسب و کار|تحلیل گر کسب و کار|business analyst|business analysis|تحلیل کسب وکار\nsystem:تحلیل سیستم|تحلیلگر سیستم|تحلیل گر سیستم|system analyst|systems analyst\nhr:منابع انسانی|سرمایه انسانی|اچ ار|human resources|human resource|hr|hrbp|people operations|کارگزینی|کارشناس پرسنلی|employee relations|people partner\nrecruit:جذب و استخدام|استخدام و جذب|جذب نیرو|کارشناس استخدام|جذب استعداد|recruitment|talent acquisition|recruiter|recruiting|headhunter|کارشناس جذب|مصاحبه استخدامی|استخدام نیرو|جذب منابع انسانی|talent sourcing\npayroll:حقوق و دستمزد|محاسبه حقوق|حقوق دستمزد|payroll|جبران خدمات|compensation and benefits|لیست حقوق|کارشناس دستمزد|compensation benefits|compensation specialist\npeople:آموزش و توسعه|آموزش و توانمندسازی|توسعه کارکنان|آموزش کارکنان|آموزش منابع انسانی|توسعه منابع انسانی|training and development|staff development|employee training|توسعه سازمانی|مدیریت عملکرد|آموزش سازمانی|organization development|organizational development|learning development|learning and development|performance management\nexecutive:دستیار اجرایی|منشی|مسئول دفتر|مدیر دفتر|دستیار مدیرعامل|office manager|executive assistant|secretary\nadmin:امور اداری|کارمند اداری|کارشناس اداری|office administrator|admin specialist|administrative assistant|administrative officer|امور دفتری\nlegal:کارشناس قراردادها|کارشناس قرارداد|واحد حقوقی|مشاوره حقوقی|کارشناس امور حقوقی|پیگیری دعاوی|مشاور قراردادها|contract specialist|contract manager|legal counsel|کارشناس حقوقی|حقوقی و قرارداد|مدیریت قرارداد|وکیل|مشاور حقوقی|legal|lawyer|contracts specialist\naccounting:حسابداری|حسابدار|دفتر داری|دفترداری|دفاتر قانونی|ثبت اسناد مالی|accountant|accounting|bookkeeping|bookkeeper|ثبت اسناد حسابداری|کمک حسابدار|معین حسابداری|حسابداری صنعتی|مغایرت گیری بانکی|accounts payable|accounts receivable|accounting clerk|general ledger\nfinance:مدیر مالی|مدیریت مالی|کارشناس مالی|سرپرست مالی|تحلیل مالی|تامین مالی|تأمین مالی|برنامه و بودجه|مالی و اجراییات|financial analyst|financial manager|finance|financial planning|cfo|fp a|تحلیلگر مالی|تحلیل گر مالی|تحلیلگری مالی|کارشناس بودجه|financial analysis|budget analyst|مدیر امور مالی\ntreasury:خزانه|خزانه داری|treasury|cash management\ninvestment:سرمایه گذاری|بازار سرمایه|اوراق بدهی|تحلیل سهام|معامله گر|securities|investment|portfolio manager|trader\naudit:حسابرسی|حسابرس|internal audit|auditor|auditing|internal control specialist|کنترل داخلی|بازرس مالی\nrisk:مدیریت ریسک|ریسک اعتباری|risk|مبارزه با پولشویی|مبارزه با پول شویی|compliance|aml\nsales:فروش|فروشنده|ویزیتور|بازاریاب حضوری|sales|فروشندگی|telesales|telemarketing|بازاریاب تلفنی|کارشناس فروش و بازرگانی|فروش سازمانی|مدیریت فروش|نماینده فروش|بازاریابی تلفنی|salesperson|salesman|فروشگاه دار\nfield:فروش مویرگی|فروش حضوری|فروشنده حضوری|ویزیتور|فروش میدانی|field sales|فروش عمده|فروشگاه ها|کارشناس فروش خارج از دفتر|کارشناس ویزیت|فروش منطقه ای|outside sales\nphone:فروش تلفنی|بازاریابی تلفنی|بازاریاب تلفنی|telesales|telemarketing|inside sales|phone sales|تماس فروش|کارشناس فروش غیرحضوری|فروش غیر حضوری|outbound sales|telephone sales\nclient:مدیر ارتباط با مشتری|مدیریت ارتباط با مشتریان|مدیر ارتباط با مشتریان|مدیریت ارتباط با مشتری|crm manager|crm specialist|customer relationship manager|customer relations manager|مدیر سی ار ام|مدیریت حساب|اکانت منیجر|مدیر حساب مشتری|مدیر حساب مشتریان|مدیر حساب کلیدی|مدیریت حساب مشتریان|مدیر ارتباط با مشتریان|مدیر مشتری|account manager|account management|account executive|key account|مدیریت مشتریان کلیدی|مدیر حساب های کلیدی|کارشناس مشتریان کلیدی|key accounts\nserviceops:Consigner Support|service support\ncall:مرکز تماس|کال سنتر|تماس ورودی|پاسخگویی تلفنی|call center|contact center|تلفن ورودی\nsupport:کارشناس پشتیبانی|مرکز تماس|کال سنتر|کال‌سنتر|پشتیبانی مشتریان|پشتیبان مشتریان|پشتیبانی کاربران|خدمات مشتریان|امور مشتریان|ارتباط با مشتریان|ارتباط با مشتری|مرکز ارتباط|پاسخگویی تلفنی|customer service|customer support|customer care|call center|contact center|customer relations|customer success|پشتیبانی مشتری|خدمات پس از فروش|customer experience specialist|پاسخگوی مشتریان|مرکز ارتباط با مشتری\ngrowth:بازاریابی رشد|رشد کسب و کار|growth marketing|growth marketer|community growth|growth manager\nindustrialdesign:طراحی صنعتی|طراح صنعتی|industrial design|industrial designer\nresearch:تحقیق بازار|تحقیقات بازار|پژوهش بازار|تحلیل بازار|تحلیلگر بازار|تحقیقات بازاریابی|بینش مشتری|رفتار مصرف کننده|market research|market researcher|market research analyst|marketing research|consumer insights|customer insights\nmarketing:بازاریابی|مارکتینگ|تبلیغات|marketing|marketing manager|بازاریاب\ncampaign:کمپین|کمپین تبلیغاتی|campaign|partnership|پرفورمنس مارکتینگ|performance marketing\nsocial:شبکه اجتماعی|شبکه های اجتماعی|سوشال مدیا|social media|ادمین اینستاگرام|مدیر شبکه اجتماعی|مدیر شبکه های اجتماعی|کارشناس اینستاگرام\ncontent:محتوا|نویسنده تبلیغاتی|کپی رایتر|content writer|content marketing|copywriter|content creation|تولید محتوای متنی|تولید محتوای دیجیتال|content creator|content specialist\nbrand:برند|branding|brand|مدیر خلاقیت|creative manager\nseo:سئو|seo|search engine optimization|رشد ترافیک وب\nbizdev:توسعه کسب و کار|توسعه دهنده کسب و کار|توسعه بازار|business development|business developer\nlogistics:لجستیک|زنجیره تامین|زنجیره تأمین|حمل و نقل|logistics|supply chain|last mile|supply planning|مدیریت پخش|supply chain specialist|عملیات حمل|مدیریت حمل|برنامه ریزی حمل و نقل\ndistribution:توزیع|سرپرست پخش|مدیر پخش|distribution|dispatch|last mile|تحویل مرسوله\nfleet:ناوگان|fleet|هماهنگی رانندگان|برنامه ریزی حمل\nwarehouse:انباردار|انبارداری|انبار|انبار دار|warehouse|inventory management|کنترل موجودی|انبارگردانی|اپراتور انبار|inventory control|stock clerk|storekeeper\ndriver:راننده|رانندگی|driver|پیک موتوری\nservice:نیروی خدمات|کارمند خدمات|کارگر خدمات|نظافت|خدمات عمومی|general services|cleaner\nmechanic:مهندسی مکانیک|مهندس مکانیک|کارآموز مکانیک|کارآموزی مکانیک|مهندسی مکانيک|mechanical engineering|mechanical engineer|مکانیک صنعتی\nelectric:تکنسین برق|مهندسی برق|مهندس برق|electrical engineer|electrician\nelectronics:الکترونیک|مهندس سخت افزار|طراحی سخت افزار|مدار چاپی|pcb|electronics engineer|hardware engineer\nhardware:سخت افزار|hardware|تعمیرات کامپیوتر\nassembly:مونتاژ کار|مونتاژکار|مونتاژ|assembly|assembler\nproduction:اپراتور تولید|production operator|اپراتور خط تولید|کارگر تولید|کارگر خط تولید|کارگر کارخانه|تکنسین تولید|اپراتور دستگاه تولید|manufacturing operator|production line operator|production worker|machine operator\ntechnician:تکنسین فنی|تاسیسات|نگهداری تجهیزات|maintenance technician|تعمیر و نگهداری|نگهداری و تعمیرات|تعمیرکار صنعتی|تعمیرات صنعتی|industrial maintenance\noptical:فیبر نوری|fiber optic\ntextile:ریسندگی|بافندگی|نساجی|spinning operator|textile worker|weaving operator|textile production\ndevrel:مدافع توسعه دهندگان|مدافع توسعه|روابط توسعه دهندگان|developer advocate|developer relations|devrel\nquality:کنترل کیفیت|کنترل کیفی|quality control|بازرسی کیفیت|بازرسی محصولات|qc inspector|بازرس کنترل کیفیت|بازرس کیفی|کنترل کیفیت تولید|quality inspector|quality assurance inspector|qc specialist\nmedical:پزشک|physician|doctor|general practitioner|hospitalist\ndental:دندانپزشک|دندان پزشک|dentist\nnurse:پرستار|پرستاری|nurse|nursing|کارشناس پرستاری|پرستار بخش|registered nurse|staff nurse\npharma:داروساز|pharmacist\nvet:دامپزشک|veterinarian\ntherapy:فیزیوتراپی|physiotherapist\npsych:روانشناس|psychologist\ncnc:تراشکار CNC|تراش کار CNC|CNC machinist|اپراتور CNC|CNC operator|CNC machining|فرزکار CNC|سی ان سی|CNC\ncto:مدیر ارشد فناوری|مدیر فناوری|مدیر تکنولوژی|cto|chief technology officer\ncore:Core System Engineer|Core Systems Engineer|مهندس سیستم های هسته|مهندس سیستم هسته\nteaching:معلم|آموزگار|دبیر ریاضی|مدرس|teacher|tutor\nfood:آشپز|سرآشپز|شیرینی پز|باریستا|chef|cook|barista\ncivil:مهندس عمران|مهندسی عمران|معمار ساختمان|civil engineer|architectural designer|کارشناس عمران|نظارت ساختمان|مهندس سازه|مدیر کارگاه ساختمانی|structural engineer\ntranslate:مترجم|ترجمه|translator|interpreter\ntax:مشاور مالیاتی|کارشناس مالیاتی|کارشناس مالیات|اظهارنامه مالیاتی|مالیات بر ارزش افزوده|tax accountant|tax analyst|tax specialist|tax advisor\ntrade:کارشناس بازرگانی|مدیر بازرگانی|بازرگانی خارجی|بازرگانی بین الملل|امور بازرگانی|صادرات و واردات|کارشناس واردات|کارشناس صادرات|مدیریت بازرگانی|مسئول بازرگانی|commercial specialist|import export specialist|international trade\nprocurement:کارشناس خرید|مدیر خرید|خرید و تدارکات|خرید خارجی|خرید داخلی|مسئول تدارکات|کارشناس تدارکات|تامین کالا|مدیریت تامین کنندگان|procurement|purchasing specialist|purchasing manager|procurement buyer\nwelding:جوشکاری|جوشکار|welder|welding technician\nplanning:برنامه ریز تولید|برنامه ریز خط تولید|زمان بندی تولید|production scheduler|production scheduling|برنامه ریزی تولید|مدیر تولید|سرپرست تولید|production planning|production planner|production supervisor|manufacturing manager|production manager";
const asWords=x=>clean(x).replace(/ (?:ارشد|سینیور|جونیور|senior|junior|sr|jr|lead|تازه کار) /g,' ');
const asLocation=x=>clean(x).replace(/ /g,'');
const locations={
 tehran:'تهران',mashhad:'مشهد',isfahan:'اصفهان',esfahan:'اصفهان',tabriz:'تبریز',shiraz:'شیراز',karaj:'کرج',
 ahvaz:'اهواز',ahwaz:'اهواز',kerman:'کرمان',rasht:'رشت',bandarabbas:'بندرعباس','bandar abbas':'بندرعباس',
 zahedan:'زاهدان',yazd:'یزد',arak:'اراک',sari:'ساری',qom:'قم',qazvin:'قزوین',bushehr:'بوشهر',
 urmia:'ارومیه',oromiyeh:'ارومیه',hamedan:'همدان',hamadan:'همدان',kermanshah:'کرمانشاه',ardabil:'اردبیل',
 zanjan:'زنجان',sanandaj:'سنندج',khorramabad:'خرم‌آباد','khorram abad':'خرم‌آباد',gorgan:'گرگان',
 bojnurd:'بجنورد',birjand:'بیرجند',shahrekord:'شهرکرد','shahre kord':'شهرکرد',yasuj:'یاسوج',
 ilam:'ایلام',semnan:'سمنان',kish:'کیش',qeshm:'قشم',asaluyeh:'عسلویه',abadan:'آبادان',kashan:'کاشان',
 babol:'بابل',amol:'آمل',pardis:'پردیس',dezful:'دزفول',
 khomeinishahr:'خمینی‌شهر','khomeini shahr':'خمینی‌شهر',
 shahinshahr:'شاهین‌شهر','shahin shahr':'شاهین‌شهر',
 qaemshahr:'قائم‌شهر','qaem shahr':'قائم‌شهر',
 eslamshahr:'اسلامشهر','eslam shahr':'اسلامشهر',
 najafabad:'نجف‌آباد','najaf abad':'نجف‌آباد',
 shahreza:'شهرضا',kalaleh:'کلاله',varamin:'ورامین',malard:'ملارد',
 pakdasht:'پاکدشت',parand:'پرند',fardis:'فردیس',hashtgerd:'هشتگرد',nazarabad:'نظرآباد',
 neyshabur:'نیشابور',nishapur:'نیشابور',sabzevar:'سبزوار',
 marvdasht:'مرودشت',jahrom:'جهرم',maragheh:'مراغه',marand:'مرند',mahabad:'مهاباد',bukan:'بوکان',
 khorramshahr:'خرمشهر',mahshahr:'ماهشهر',andimeshk:'اندیمشک',shushtar:'شوشتر',behbahan:'بهبهان',
 sirjan:'سیرجان',rafsanjan:'رفسنجان',jiroft:'جیرفت',
 lahijan:'لاهیجان',anzali:'بندر انزلی','bandar anzali':'بندر انزلی',astara:'آستارا',
 chalus:'چالوس',nowshahr:'نوشهر',babolsar:'بابلسر',tonekabon:'تنکابن',ramsar:'رامسر',behshahr:'بهشهر',
 saveh:'ساوه',borujerd:'بروجرد',dorud:'دورود',malayer:'ملایر',nahavand:'نهاوند',
 zabol:'زابل',iranshahr:'ایرانشهر',chabahar:'چابهار',
 gonbadkavus:'گنبد کاووس','gonbad kavus':'گنبد کاووس',
 meybod:'میبد',ardakan:'اردکان',shahroud:'شاهرود',shahrud:'شاهرود',damghan:'دامغان',garmsar:'گرمسار',
 takestan:'تاکستان',abyek:'آبیک',borazjan:'برازجان',kangan:'کنگان',genaveh:'گناوه',
 golpayegan:'گلپایگان',mobarakeh:'مبارکه',zarinshahr:'زرین‌شهر',
 saqqez:'سقز',marivan:'مریوان',baneh:'بانه',parsabad:'پارس‌آباد',meshginshahr:'مشگین‌شهر',
 abhar:'ابهر',khorramdarreh:'خرمدره',shirvan:'شیروان',esfarayen:'اسفراین',tabas:'طبس',
 gachsaran:'گچساران'
};
const iranCityPairs=[
 ['سلمان‌شهر','سلمان شهر'],['کمال‌شهر','کمال شهر'],['شهر قدس','شهرقدس','قدس'],
 ['شهریار'],['رباط‌کریم','رباط کریم'],['دماوند'],['بومهن'],['رودهن'],['لواسان'],
 ['اندیشه','شهر جدید اندیشه'],['ماهدشت'],['مهرشهر'],['بهارستان'],
 ['تربت حیدریه','تربت‌حیدریه'],['کاشمر'],['قوچان'],['فسا'],['کازرون'],['لار'],
 ['میانه'],['اهر'],['بناب'],['خوی'],['میاندوآب'],['سلماس'],
 ['ماهشهر','بندر ماهشهر'],['ایذه'],['بم'],['بندر انزلی','انزلی','بندرانزلی'],
 ['لنگرود'],['تالش'],['نکا'],['محمودآباد','محمود آباد'],['فریدونکنار','فریدون‌کنار'],
 ['خمین'],['محلات'],['دلیجان'],['الیگودرز'],['کوهدشت'],['تویسرکان'],
 ['بندر ترکمن','بندرترکمن'],['علی‌آباد کتول','علی آباد کتول'],
 ['آران و بیدگل'],['خوانسار'],['اردستان'],['نائین','نایین'],['لنجان'],['زرین‌شهر','زرین شهر'],
 ['فلاورجان'],['سمیرم'],['قروه'],['بیجار'],['پارس‌آباد','پارس آباد'],
 ['مشگین‌شهر','مشگین شهر','مشکین شهر','مشکین‌شهر'],['خلخال'],['خدابنده'],
 ['قائن','قاین','قاين'],['فردوس'],['بروجن'],['لردگان'],['دهدشت'],
 ['گچساران','دوگنبدان'],['دهلران'],['مهران'],['اسلام‌آباد غرب','اسلام آباد غرب'],
 ['پاوه'],['جوانرود'],['سنقر'],['کنگاور']
];
const locationEntries=Object.entries(locations).map(([e,f])=>[e,f,clean(e)]);
const locationByClean=new Map(),locationByCollapsed=new Map();
const addCityAlias=(alias,canon)=>{
 const ck=clean(alias).trim(),col=asLocation(alias);
 if(ck)locationByClean.set(ck,canon);
 if(col)locationByCollapsed.set(col,canon);
};
for(const [e,f] of Object.entries(locations)){addCityAlias(e,f);addCityAlias(f,f)}
for(const [canon,...rest] of iranCityPairs){addCityAlias(canon,canon);for(const a of rest)addCityAlias(a,canon)}
const pureProvinces=[
 'آذربایجان شرقی','آذربایجان غربی','البرز','چهارمحال و بختیاری','چهارمحال بختیاری',
 'خراسان جنوبی','خراسان رضوی','خراسان شمالی','خوزستان','سیستان و بلوچستان','سیستان بلوچستان',
 'فارس','کردستان','کهگیلویه و بویراحمد','کهگیلویه و بویر احمد','بویر احمد','بویراحمد',
 'گلستان','گیلان','لرستان','مازندران','مرکزی','هرمزگان'
];
const sameNameProvinces=['اردبیل','اصفهان','ایلام','بوشهر','تهران','زنجان','سمنان','قزوین','قم','کرمان','کرمانشاه','همدان','یزد'];
const pureProvinceSet=new Set(pureProvinces.flatMap(p=>[clean(p).trim(),asLocation(p)]));
const sameNameProvinceSet=new Set(sameNameProvinces.flatMap(p=>[clean(p).trim(),asLocation(p)]));
const majorHubSet=new Set(['تهران','مشهد','اصفهان','تبریز','شیراز','کرج','اهواز','کرمان','رشت','بندرعباس','زاهدان','یزد','اراک','ساری','قم','قزوین','بوشهر','ارومیه','همدان','کرمانشاه','اردبیل','زنجان','سنندج','خرم‌آباد','گرگان','بجنورد','بیرجند','شهرکرد','یاسوج','ایلام','سمنان']);
const cityPlaceholderSet=new Set([
 'ایران','iran','جمهوری اسلامی ایران','سراسر کشور','سراسر ایران','کل کشور','کل ایران',
 'همه شهرها','سایر شهرها','تمام شهرها','نامشخص','شهر نامشخص','نامعلوم','اعلام نشده','ثبت نشده','ندارد',
 'توافقی','دورکاری','دورکار','غیرحضوری','غیر حضوری','remote','هیبرید','ترکیبی','hybrid','حضوری','onsite',
 'خارج از کشور','بین المللی','بین‌المللی','international','abroad','null','undefined','none','na'
].flatMap(p=>[clean(p).trim(),asLocation(p)]).filter(Boolean));
const stripOstanPrefix=s=>s.replace(/^استان\s+/u,'').trim();
function isPureProvince(s){
 const raw=clean(s).trim(),col=asLocation(s);
 if(!raw)return false;
 if(pureProvinceSet.has(raw)||pureProvinceSet.has(col))return true;
 if(/^استان\s+/u.test(s.trim())){
  const rest=stripOstanPrefix(s),rc=clean(rest).trim(),rcol=asLocation(rest);
  return pureProvinceSet.has(rc)||pureProvinceSet.has(rcol)||sameNameProvinceSet.has(rc)||sameNameProvinceSet.has(rcol);
 }
 return false;
}
function isSameNameProvince(s){
 const raw=clean(s).trim(),col=asLocation(s);
 return sameNameProvinceSet.has(raw)||sameNameProvinceSet.has(col);
}
function isCityPlaceholder(s){
 const t=String(s??'').trim();
 if(!t)return true;
 const ck=clean(t).trim(),col=asLocation(t);
 if(!ck||/^\d+$/.test(ck)||cityPlaceholderSet.has(ck)||cityPlaceholderSet.has(col))return true;
 const nd=t.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/\s+/g,' ').trim();
 return /^\d+\s*(?:شهر|استان|مکان|نقطه|شعبه|منطقه|محل)$/u.test(nd)||
  /^(?:چند|چندین|سایر|همه|تمام|کلیه)\s*(?:شهر|شهرها|استان|استان[\u200c ]?ها|نقاط|مناطق)?$/u.test(nd);
}
function lookupCity(s){
 const ck=clean(s).trim();
 if(!ck||isCityPlaceholder(s))return null;
 return locationByClean.get(ck)||locationByCollapsed.get(asLocation(s))||null;
}
function normalizeCityName(raw){
 let s=String(raw??'').normalize('NFKC')
  .replace(/[\u200b\u200d\u202a-\u202e\u2066-\u2069\ufeff]/g,'')
  .replace(/[يى]/g,'ی').replace(/ك/g,'ک')
  .replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15))
  .replace(/\s+/g,' ').trim();
 if(!s)return '';
 const parenIdx=s.search(/[\(（]/);
 if(parenIdx>0){
  const prefix=s.slice(0,parenIdx).trim();
  if(isPureProvince(prefix)){
   const closeIdx=Math.max(s.lastIndexOf(')'),s.lastIndexOf('）'));
   if(closeIdx>parenIdx+1){
    const inner=normalizeCityName(s.slice(parenIdx+1,closeIdx));
    if(inner)return inner;
   }
  }
 }
 while(/\([^()]*\)|（[^（）]*）/.test(s)){
  s=s.replace(/\s*(?:\([^()]*\)|（[^（）]*）)\s*/g,' ');
 }
 s=s.replace(/[()（）]/g,' ').replace(/\s+/g,' ').trim();
 if(!s||isCityPlaceholder(s))return '';
 if(/^استان\s+/u.test(s)&&!/[،,\/|+]|[-–—]/.test(s)){
  const hit=lookupCity(stripOstanPrefix(s));
  if(hit)return hit;
 }
 const direct=lookupCity(s);
 if(direct)return direct;
 if((/[\/|+]|(?:\s+و\s+)/u.test(s))&&!isPureProvince(s)){
  const multi=s.split(/\s*(?:[\/|+]|(?:\s+و\s+))\s*/u).map(p=>normalizeCityName(p)).filter(Boolean);
  const uniq=[...new Set(multi)];
  if(uniq.length>1)return uniq.join(' / ');
  if(uniq.length===1)return uniq[0];
  return '';
 }
 if(/[،,]/.test(s)){
  const rawParts=s.split(/\s*[،,]\s*/).map(p=>p.trim()).filter(p=>p&&!isCityPlaceholder(p));
  if(!rawParts.length)return '';
  if(rawParts.length===1)return normalizeCityName(rawParts[0]);
  if(rawParts.length===2){
   if(isPureProvince(rawParts[0])&&!isPureProvince(rawParts[1]))return normalizeCityName(rawParts[1])||rawParts[1];
   if(isPureProvince(rawParts[1])&&!isPureProvince(rawParts[0]))return normalizeCityName(rawParts[0])||rawParts[0];
  }
  const mapped=rawParts.map(p=>({raw:p,city:lookupCity(p),pure:isPureProvince(p)}));
  const known=mapped.filter(m=>m.city&&!m.pure);
  if(known.length>=2){
   if(mapped.every(m=>m.city&&majorHubSet.has(m.city)))return [...new Set(known.map(m=>m.city))].join(' / ');
   const nonCap=known.filter(m=>!isSameNameProvince(m.city)&&!majorHubSet.has(m.city));
   return nonCap.length?nonCap[nonCap.length-1].city:known[known.length-1].city;
  }
  if(known.length===1)return known[0].city;
  const nonPure=mapped.filter(m=>!m.pure);
  if(nonPure.length===1)return normalizeCityName(nonPure[0].raw)||nonPure[0].raw;
  return rawParts[rawParts.length-1];
 }
 if(/[-–—]/.test(s)){
  const rawParts=s.split(/\s*[-–—]\s*/).map(p=>p.trim()).filter(p=>p&&!isCityPlaceholder(p));
  if(!rawParts.length)return '';
  if(rawParts.length===1)return normalizeCityName(rawParts[0]);
  if(isPureProvince(rawParts[1])&&!isPureProvince(rawParts[0]))return normalizeCityName(rawParts[0])||rawParts[0];
  if(isPureProvince(rawParts[0])&&!isPureProvince(rawParts[1]))return normalizeCityName(rawParts[1])||rawParts[1];
  const c0=lookupCity(rawParts[0]),c1=lookupCity(rawParts[1]);
  if(c0&&c1){
   if(c0===c1)return c0;
   if(isSameNameProvince(c1)&&!isSameNameProvince(c0))return c0;
   if(isSameNameProvince(c0)&&!isSameNameProvince(c1))return c1;
   if(majorHubSet.has(c0)&&majorHubSet.has(c1))return c0+' / '+c1;
   return c0;
  }
  if(c0&&!c1)return c0;
  if(!c0&&c1){
   if(isSameNameProvince(c1)&&!/^(?:منطقه|ناحیه|محله|خیابان|بلوار|میدان|شهرک)\b/u.test(rawParts[0]))return rawParts[0];
   return c1;
  }
 }
 return s;
}
function cityKeys(raw){
 const norm=normalizeCityName(raw);
 const out=new Set();
 if(!norm)return out;
 out.add(clean(norm));
 if(/[،,\/|+]|[-–—]/.test(norm)){
  for(const p of norm.split(/\s*[،,\/|+\-–—]\s*/).map(x=>x.trim()).filter(Boolean)){
   const c=lookupCity(p)||normalizeCityName(p);
   if(c)out.add(clean(c));
  }
 }
 return out;
}
const roleIndex=roleText.split('\n').map(line=>{const [id,desc]=line.split(':');return [id,desc.split('|').map(s=>[s,clean(s)]).sort((a,b)=>b[1].length-a[1].length)]});
const roleByToken=new Map();
for(const [id,terms] of roleIndex){
 for(const [label,word] of terms){
  const sp=word.indexOf(' ',1);
  const tok=sp>1?word.slice(1,sp):'';
  if(!tok)continue;
  let bucket=roleByToken.get(tok);
  if(!bucket){bucket=[];roleByToken.set(tok,bucket)}
  bucket.push([id,label,word]);
 }
}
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
 accounting:['finance','audit','treasury','tax'],tax:['accounting','audit'],finance:['accounting','treasury','investment'],investment:['finance','quant'],audit:['accounting'],treasury:['finance','accounting'],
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
const suggestEntries=Object.entries(suggest).map(([id,rules])=>[id,rules.split('|').map(k=>[k,clean(k)])]);
const levels8=[['intern','کارآموز|کارآموزی|کار آموز|کار آموزی|intern|internship|trainee'],['junior','junior|jr|جونیور|تازه کار|مبتدی|بدون سابقه'],['mid','میانی|mid level|midlevel|mid'],['senior','senior|sr|سینیور|ارشد'],['lead','لید|lead|سرپرست|supervisor|رئیس|رییس|team lead'],['manager','مدیر|director|head|manager|chief']];
const levelTerms=levels8.map(([value,words])=>[value,words.split('|').map(clean)]);
function levelOf(text){
 if(!text)return null;
 let match=null,pos=Infinity;
 for(const [value,items] of levelTerms)for(const item of items){const at=text.indexOf(item);if(at>=0&&at<pos){pos=at;match=value}}
 return match
}
const languageTitles=[['java','java|جاوا(?! اسکریپت)'],['js','javascript|java script|جاوا اسکریپت|جاوااسکریپت'],
   ['python','python|پایتون'],['php','php|پی اچ پی'],['cpp','cpp|سی پلاس پلاس'],['go','go|golang|گولنگ']].map(([id,names])=>[id,new RegExp(' (?:('+names+') (?:software )?(?:developer|engineer|programmer)|(?:برنامه نویس|توسعه دهنده|مهندس نرم افزار) (?:زبان )?('+names+')) ')]);
const langSkillMeta={
 lang_python:['Python',['backend','fullstack','software','dataeng','data','ml','ai','science']],
 lang_js:['JavaScript',['frontend','fullstack','backend','software','mobile']],
 lang_java:['Java',['backend','fullstack','software','android']],
 lang_php:['PHP',['backend','fullstack','software']],
 lang_cpp:['C++',['software','embedded','vision','desktop','backend']],
 lang_go:['Go',['backend','fullstack','software','infra','devops','sre']]
};
function skillsOf(cv){
 const facts=new Map();
 const seenTok=new Set();
 for(const tok of cv.split(' ')){
  if(!tok||seenTok.has(tok))continue;
  seenTok.add(tok);
  const bucket=roleByToken.get(tok);
  if(!bucket)continue;
  for(const [id,label,word] of bucket){
   const at=cv.indexOf(word);if(at<0)continue;
   const found=facts.get(id);
   if(!found||at<found.pos)facts.set(id,{pos:at,label,term:word.trim(),combo:false})
  }
 }
 if(facts.has('procurement'))facts.delete('trade');
 if(cv.includes(' خدمات پس از فروش '))facts.delete('sales');
 if(cv.includes(' مدیر تولید نرم افزار '))facts.delete('planning');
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
 // A language alone cannot imply a role. Require an adjacent programmer title.
 if(/ (?:developer|engineer|programmer|برنامه نویس|توسعه دهنده|مهندس نرم افزار) /.test(cv)){
  for(const [id,pattern] of languageTitles){
   const match=pattern.exec(cv);
   if(match)facts.set('lang_'+id,{pos:match.index,label:match[0].trim(),term:match[0].trim(),combo:false});
  }
 }
 if(facts.size>1)facts.delete('software');
 return facts
}
function roleHints(cv,roles){
 if(roles.size&&!(roles.size===1&&(roles.has('software')||roles.has('infra'))))return;
 for(const [id,rules] of suggestEntries){
  const clues=uniqueSkills(rules.filter(([,ck])=>cv.includes(ck)).map(([k])=>k));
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
const negativeCue=/(?: نکرد(?:ه ام|ه|م|یم) | (?:نشناسم|نخوانده ام|نبلدم|نمی شناسم|نمی نویسم|نداشتم|نداشته ام|نیستم|نداریم|نیست) | (?:lack|haven t|hasn t|didn t|wasn t|isn t|aren t|unfamiliar|inexperienced|non user) | فاقد | بدون (?:تجربه|تسلط|سابقه|مهارت|اشنایی|دانش)| نه (?!سال )| به جز | غیر از | نمی ?(?:خواهم|خوام|دانم|دونم|پسندم|توانم)| ندارم | نیستم | مدنظر نیست | بلد نیستم | (?:no|not|never|except|excluding|avoid|without|lacking|lack of|don t|do not|can t|cannot) )/;
const studyCue=/(?: (?:در حال فراگیری|هنوز در حال|می خواهم یاد|یاد می ?گیرم|یاد بگیرم|یاد بگیریم|یاد خواهم گرفت|اموزش می بینم|در حال اموختن|به تازگی شروع به یادگیری) | (?:learning|studying|exploring|training in|training on|new to|(?:want|hope|plan|hoping|planning|intending) to (?:learn|study)|will (?:learn|study)|interested in learning|trying to learn|taking a course in|enrolled in) (?!development |and development )| یادگیری (?!ماشین |ماشینی |عمیق )| در حال اموزش | می ?اموزم | دارم یاد می ?گیرم | قصد دارم .{0,60} یاد |در حال یاد گرفتن |برنامه دارم .{0,60} یاد )/;
const workCue=/ (?:کارکردم|کار کرده ام|به کار بردم|استفاده کرده ام|انجام دادم|توسعه داده ام|طراحی کرده ام|ساخته ام|worked with|implemented with|delivered|پیاده سازی|طراحی کردم|ساختم|کار کردم|استفاده کردم|ساخته ام|توسعه دادم|built|developed|delivered|implemented|deployed|maintained|using|used|managed) /;
const listOf=x=>Array.isArray(x)?x.filter(s=>typeof s==='string'&&s.trim()):[];
// Separate a new affirmative assertion from the preceding denial or study.
// A bare conjunction does not end the scope of "no SQL or Python".
function splitClaims(chunk){
 const out=[];
 let start=0,negative=false,learning=false;
 for(const part of chunk.split(/(?:[,،]|\s+(?:و|and)\s+)/i)){
   const index=chunk.indexOf(part,start);
   const term=clean(part);
   const denies=negativeCue.test(term),studies=studyCue.test(term);
   const confirms=/ (?:دارم|بلدم|می دانم|مسلطم|کار کردم|تجربه دارم|تسلط دارم|استفاده کردم|پیاده کردم|مسلط|تسلط|کار کرده ام|طراحی کردم|worked with|know|use|using|built|used|experienced in|work with|proficient in|advanced|strong|مهارت دارم|مسلط هستم|خبره|حرفه ای|پیشرفته) /.test(term);
   if(out.length&&((negative||learning)&&!denies&&!studies&&confirms||negative&&studies||learning&&denies)){
     out.push(part);
     negative=learning=false;
   }else if(!out.length)out.push(part);
   else out[out.length-1]+=chunk.slice(start,index)+part;
   start=index+part.length;negative||=denies;learning||=studies;
 }
 return out;
}
function cvSegments(raw){
 const good=[],denied=[],study=[],work=[],claims=[];
 const parts=String(raw??'').normalize('NFKC').slice(0,100000)
   .replace(/(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/\S+|https?:\/\/\S+|\S+@\S+/gi,' ')
   .replace(/\bnot\s+(?:only|just)\b|نه\s*تنها/gi,' ')
   .replace(/\b(not|never|haven[’']t|hasn[’']t|didn[’']t|not\s+used)\s+yet\b/gi,'$1')
   .replace(/\bNET\.(?=\s|$)/g,' dotnet ')
   .replace(/[\u200c\u200d]/g,' ').replace(/\b(?:machine|deep) learning\b/gi,m=>m.toLowerCase().startsWith('machine')?'یادگیری ماشین':'یادگیری عمیق')
   .replace(/([\p{L}\d+#.]+)(?:\s+را)?\s+در حال (?:یادگیری|آموزش|اموزش)\s+هستم/giu,(all,term)=>dict.has(clean(term))?'؛در حال یادگیری '+term:all)
   .replace(/\s+(?=(?:دارم [^،,؛;\n]{1,55} یاد می|در حال فراگیری |فاقد |بدون (?:تسلط|مهارت|اشنایی|آشنایی|سابقه|تجربه)|در حال (?:یادگیری|آموزش|اموزش)(?!\s+هستم)|قصد یادگیری|علاقه مند به یادگیری|(?:with )?(?:no (?:experience|background|knowledge)|not (?:interested|seeking|looking|proficient)|currently learning|without experience|want to learn|planning to learn)\b))/gi,'؛')
   .replace(/(\b[a-z][\w+#.]{0,20})\s+not\s+([a-z][\w+#.]{0,20})/gi,(v,a,b)=>dict.has(clean(a))&&dict.has(clean(b))?a+'؛not '+b:v)
   .split(/[\n;؛!؟]+|\.(?=\s|$)|\s+(?:ولی|اما|بلکه|درحالی که|در عوض|but|however|yet|instead|whereas)\s+/i);
 for(const part of parts){
   const start=good.length;
   // Remove leading sentiment markers from the preceding clause only.
   const chunks=part.split(/(?:[,،]\s*|\s+(?:و|and)\s+)(?=(?:(?:فقط برای|تسلط|تجربه ام|برای|انجام داده ام|فاقد|قصد|بدون|تمایل|علاقه|نه |اشنا|آشنا|دنبال|فقط|مسلط|دارای|دارم|با |در حال|بلد|به |سابقه|در جستجو|تجربه|مهارت|هدف|no\b|not\b|never\b|without\b|lack\b|avoid\b|unfamiliar\b|interested in learning\b|studying\b|exploring\b|currently\b|seeking\b|aspiring\b|hoping\b|targeting\b|aiming\b|used\b|know\b|have\b|managed\b|learning\b|looking\b|proficient|experienced|skilled|i |want to|using |built |working )))/i);
   for(const chunk of chunks.flatMap(splitClaims)){
     const lines=chunk.split(/[,،]|\s+(?:و|and)\s+/i);
     const text=clean(chunk);
     const sink=negativeCue.test(text)&&!/^ (?:بدون سابقه|بدون تجربه|no experience) $/.test(text)?denied:studyCue.test(text)?study:good;
     // A suffix denial belongs to its object, not an earlier independent claim.
     while(sink!==good&&lines.length>1){
       const first=clean(lines[0]);
       if(!negativeCue.test(first)&&!studyCue.test(first)&&
          (/ (?:بلدم|بلد هستم|اموختم|کارکردم|اشنا|انجام داده ام|استفاده کرده ام|توسعه داده ام|پروژه داشتم|مسلطم|تسلط دارم|قوی|حرفه ای|مبتدی نیستم|strong|advanced|comfortable with|skilled in|هستم|کردم|کرده ام|میدانم|می دانم|know|using|used|built|use|worked with|implemented|دارم|مسلط|تسلط|تجربه|سابقه|کارشناس|مهندس|مدیر|تحلیلگر|analyst|engineer|developer|accountant|proficient|skilled|experienced) /.test(first)||skillsOf(first).size&&/ (?:کار در|تمایل|علاقه|برای|نمی خواهم) /.test(text))){
         good.push(lines.shift());
       }else break;
     }
     const body=sink===good?chunk:lines.join(' ، ');
     sink.push(body);
     if(sink===good&&workCue.test(text))work.push(body);
   }
   if(good.length>start)claims.push(good.slice(start).join(' ، '));
 }
 return {claims,text:good.join(' ، '),negative:clean(denied.join(' ، ')),learning:clean(study.join(' ، ')),work:clean(work.map(evidenceOnly).join(' ، '))};
}
const remoteTerm='(?:دور ?کار(?:ی)?|غیر ?حضوری|از راه دور|از خانه|remote(?:ly)?|work from home|fully remote)';
const onlyRemote=new RegExp(' (?:must work remotely|remote work only|remote required|الزاما دورکاری) | (?:فقط|صرفا|تنها|only) (?:کار |همکاری |موقعیت |به صورت |شغل )?'+remoteTerm+' | '+remoteTerm+' (?:only|فقط) ');
function targetIn(text){
 const candidates=[];
 for(const item of text.split(/[،,;\n]/)){
   const s=clean(item.replace(/(?:هدف|goal|target|objective)\s*[:：]/gi,' هدف شغلی '));
   // In a transition the desired occupation follows the verb. A generic
   // suffix rule ("X می‌خواهم") would otherwise retain just the old occupation.
   const transition=s.match(/ می ?خوا(?:هم|م) (?:وارد |به )?(.{2,95}?) (?:ب?شوم|بشم|تغییر (?:مسیر|شغل|رشته|حوزه) (?:بدهم|بدم|دهم)) /);
   if(transition&&skillsOf(asWords(transition[1])).size){
     candidates.push(transition[1]);continue
   }
   const cue=s.match(/ (?:به دنبال|دنبال|در جست ?و?جو[ی]?|شغل هدف|موقعیت (?:هدف|مورد نظر)|عنوان شغلی هدف|علاقه مند به|هدف شغلی|هدفم|شغل دلخواه|فقط|صرفا|خواهان|looking for|seeking|target(?:ing)?(?: role)?|interested in|applying for) (.{1,140})/);
   let part=cue?.[1]||(/ می ?خوا(?:هم|م) /.test(s)?s:'');
   part=part.replace(/ (?:می ?خواهم|می ?خوام|هستم|با سابقه|با تجربه|with experience|with skills|با مهارت) .*/,'').trim();
   if(/^(?:(?:an? )?(?:position|job|role|work|opportunity) (?:using|requiring|with|involving)|(?:کار|شغل|موقعیت|فرصت شغلی) (?:با|دارای|نیازمند)) /.test(part)&&!skillsOf(asWords(part)).size)continue;
   part=part.replace(/^(?:موقعیت شغلی|فرصت شغلی|سمت شغلی|عنوان شغلی|شغل|عنوان|سمت|a position as|a job as|a role as|role as) /,'');
   if(!part||/^(?:کار |همکاری )?(?:دور ?کاری|غیر ?حضوری|از راه دور|تمام وقت|پاره وقت|remote|یادگیری|یادگیری بیشتر|پیشرفت|رشد|a job|job|work|employment|شغل|استخدام|کار|موقعیت مناسب|فرصت شغلی|همکاری|کاراموزی|internship|تهران|کرج|مشابه|همین حوزه|همین زمینه)$/.test(part))continue;
   if(!skillsOf(asWords(part)).size&&/ (?:دورکاری|غیر ?حضوری|از راه دور|تمام وقت|پاره وقت|موقعیت|همکاری|remote|یادگیری|مشابه|همین|کاراموزی) /.test(clean(part)))continue;
   if(!skillsOf(asWords(part)).size&&/علاقه مند به|interested in/.test(s))continue;
   if(!Object.values(locations).some(c=>clean(c)===clean(part)))candidates.push(part);
 }
 return candidates.at(-1)||'';
}

// Keep the calendar and month precision. A year-only interval is an
// estimate; overlapping jobs contribute the union of their months.
// Month precision. Treat a date span as [start,end), independent of the
// input calendar. Dey aligns with January for merging cross-calendar ranges.
const careerMonths=new Map();
for(const [calendar,names] of [
 ['fa','فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند'],
 ['en','ژانویه فوریه مارس آوریل مه ژوئن ژوئیه اوت سپتامبر اکتبر نوامبر دسامبر'],
 ['en','january february march april may june july august september october november december'],
 ['en','jan feb mar apr may jun jul aug sep oct nov dec']
])names.split(' ').forEach((name,i)=>careerMonths.set(name,{calendar,m:i+1}));
careerMonths.set('sept',careerMonths.get('sep'));
const namedCareerMonth=new RegExp('(^|[^\\p{L}])('+[...careerMonths.keys()].join('|')+')\\.?[ ,]+((?:13|14|19|20)\\d{2})(?!\\d)','giu');
function careerDates(text,initial,clock){
 const spans=[],counts=[];
 const now=clock==null?new Date():new Date(clock);
 const current=now.getUTCFullYear()*12+now.getUTCMonth();
 let jalaliNow;
 const calendarOffset=621*12+3;
 const digits=String(text).normalize('NFKC').slice(0,100000)
   .replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/[يى]/g,'ی').replace(/\u200c/g,' ')
   .replace(namedCareerMonth,(_,prefix,name,y)=>{
     const {calendar,m}=careerMonths.get(name.toLowerCase());
     return prefix+y+'/'+((+y<1600)===(calendar==='fa')?String(m).padStart(2,'0'):'00')
   })
   .replace(/\b(\d{1,2})\/((?:13|14|19|20)\d{2})\b(?![./]\d)/g,'$2/$1')
   .replace(/\b((?:13|14|19|20)\d{2})[./-](\d{1,2})[./-](\d{1,2})(?!\d)/g,
     (_,y,m,d)=>y+'/'+(+d>0&&+d<=31?m:'00'));
 let heading=initial?.[0]||'',headingLabel=initial?.[1]?.label||'',skip=false;
 for(const raw of digits.split(/\n/)){
   if(/^(?:education|academic background|courses?|projects?|تحصیلات|سوابق تحصیلی|دوره ها|پروژه ها)\s*(?:$|[:|])/i.test(raw.trim())){skip=true;continue}
   if(/^(?:(?:work |professional )?experience|employment|work history|سوابق (?:کاری|شغلی)|تجربه کاری)\s*(?:$|[:|])/i.test(raw.trim()))skip=false;
   if(skip||!raw.trim())continue;
   const safe=cvSegments(raw).text;
   for(const line of safe.split(/[،,;]|[.](?=\s|$)|\s+(?:و|and)\s+(?=(?:به مدت )?(?:\d|یک |دو |سه |چهار |پنج |شش |هفت |هشت |نه |ده ))/i)){
    const part=clean(line);
    // PDF exports can flatten the heading and dates onto one line.
    // Skip qualifications as a unit, before a degree subject can become
    // the occupation associated with a subsequent work interval.
    if(!part.trim()||!evidenceOnly(line).trim())continue;
    const academic=/^ (?:education(?! (?:specialist|manager|officer|director|consultant) )|academic (?:history|background|qualifications)|تحصیلات|سوابق (?:تحصیلی|اموزشی)|certifications?|certificates?|courses?|training(?! (?:specialist|manager|officer|director|consultant) )|گواهی ?نامه|گواهی|دوره (?:اموزشی|تخصصی)|کارشناسی(?: ارشد)?|کاردانی|دکترا|دکتری|لیسانس|فوق لیسانس|دیپلم|bachelor s|bachelors?|master s|masters|bsc|b sc|msc|m sc|mba|phd|ph d) /;
    if(academic.test(part))continue;
    const found=[...skillsOf(asWords(part))].sort((a,b)=>a[1].pos-b[1].pos);
    const role=found[0]?.[0]||heading;
    if(found.length){heading=role;headingLabel=found[0][1].label}
    const words='یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده'.split(' ');
    const num=part.replace(/ (یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|یازده|دوازده) سال /g,(_,w)=>' '+(words.indexOf(w)+1)+' سال ');
    for(const m of num.matchAll(/ (\d{1,2}) (سال(?:ه)?|years?|yrs?) (?!(?:old|سن|سنم|دارم|گی) )/g)){
      if(+m[1]<=60&&(/ (?:سابقه|تجربه|فعالیت|کار|در|experience|exp|working|as|in|مدت) /.test(num)||found.length))counts.push({role,years:+m[1]});
    }
    if(!role||/ (?:university|degree|bachelor|master s|دانشگاه|فارغ التحصیل|تحصیلات|آموزشگاه|دبیرستان) /.test(part))continue;
    for(const m of line.matchAll(/(?:^|[^\d/.])((?:13|14|19|20)\d{2})(?:[./-](\d{1,2}))?\s*(?:تا|[-–—−]|to|until|through)\s*((?:13|14|19|20)\d{2}|اکنون|کنون|حال حاضر|امروز|به حال|present|current|now)(?:[./-](\d{1,2}))?(?!\d|[./-]\d)/gi)){
      const jy=+m[1]<1600,ongoing=!Number(m[3]);
      if([m[2],m[4]].some(x=>x!=null&&(+x<1||+x>12)))continue;
      if(!ongoing&&(+m[3]<1600)!==jy)continue;
      const month=(y,n)=>Number(y)*12+Number(n||1)-1+(jy?calendarOffset:0);
      if(ongoing&&jy&&jalaliNow==null){
        const f=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric',timeZone:'UTC'});
        if(f.resolvedOptions().calendar==='persian'){
          const values=Object.fromEntries(f.formatToParts(now).map(p=>[p.type,p.value]));
          jalaliNow=month(values.year,values.month)
        }
      }
      const from=month(m[1],m[2]),limit=jy?jalaliNow??current:current;
      const to=ongoing?limit:month(m[3],m[4]);
      if(to<=from||to>limit+1||to-from>60*12)continue;
      spans.push({from,to,role,label:headingLabel,start:m[1]+(m[2]?'/'+m[2]:''),end:m[3]+(m[4]?'/'+m[4]:''),approximate:!m[2]||(!ongoing&&!m[4])||(jy&&ongoing&&jalaliNow==null)});
    }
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
 if(direct.length)return {years:Math.max(...direct),months:Math.max(...direct)*12,approximate:false};
 return {months:months||null,years:months?Math.floor(months/12*10)/10:null,approximate:spans.some(s=>s.approximate)};
}
function cityFor(cv){
 let city='',best=Infinity;
 const cities=new Set([...Object.values(locations),...jobs.map(j=>normalizeCityName(j.city)).filter(s=>s&&s!=='شهر نامشخص')]);
 for(const [name,value] of [...locationEntries.map(([,f,ce])=>[ce,f]),...[...cities].map(s=>[clean(s),s])]){
   const pos=cv.indexOf(name);
   if(pos>=0&&pos<best){city=value;best=pos}
 }
 return city;
}
// A role objective directs retrieval. Only stated skills in the remaining
// text (or the user's explicit override) qualify as evidence in a draft.
function evidenceOnly(text){
 const focus=/ (?:به دنبال|دنبال|در جست ?و?جوی?|شغل هدف|موقعیت (?:هدف|مورد نظر)|عنوان شغلی هدف|هدف شغلی|هدفم|شغل مورد علاقه|شغل مورد نظر|قصد ورود به|علاقه دارم|تمایل به|شغل دلخواه|خواهان|علاقه مند به|متقاضی|looking for|looking to|seeking|targeting|career goal|desired role|want to become|want to work|target (?:role|position|job)|interested in|applying for|aspiring|aiming for) /;
 const proof=/ (?:مسلط به|تسلط بر|بلدم|کار کردم|تجربه دارم|سابقه دارم|تسلط دارم|من با|مهارت های من|مهارت ها|i have|i built|i know|i use|i developed|my skills|proficient in|skilled in) /;
 // Keep a comma-separated wish list out of the evidence. A new sentence,
 // a skills heading or an explicit statement of experience ends that list.
 let goal=false;
 return String(text).replace(/(?:هدف|goal|target|objective)\s*[:：]/gi,' هدف شغلی ')
  .split(/([؛;\n]|[.](?=\s|$)|[،,])/).map(part=>{
   if(/^[؛;\n.]$/.test(part)){goal=false;return ''}
   const s=clean(part),hit=focus.exec(s);
   // A copied requirement describes the vacancy, not the applicant.
   if(/^\s*(?:(?:job |position |role )?requirements?|(?:required|preferred|desired) skills|شرایط احراز|مهارت(?:‌ها| ها)?ی? مورد نیاز|الزامات شغلی)\s*[:：]/i.test(part)||
      / (?:requested|required|preferred|mandated) by (?:the )?(?:client|company|employer|job|recruiter|posting|customer) /.test(s)||
      / (?:شرکت|کارفرما|مشتری) .{0,80}(?:خواسته|نیاز دارد|نیازمند است|درخواست کرده) /.test(s)){
    goal=true;return '';
   }
   if(/ (?:در اگهی|در این اگهی|در شرح شغل|در اگهی استخدام|شرایط احراز|مهارت های مورد نیاز شرکت|الزامات اگهی|مطابق اگهی|job (?:description|listing|ad|posting) (?:requires|asks|mentions)|employer (?:requires|requests)|requirements for this job) /.test(s)){
    goal=true;return '';
   }
   if(!hit){
    if(/ می ?خوا(?:هم|م) /.test(s)){
     const prior=s.replace(/ (?:و )?(?:همین|همان) (?:نقش|شغل|سمت|موقعیت|کار)(?: را)? می ?خوا(?:هم|م) .*$/,' ');
     if(prior!==s&&workCue.test(prior))return prior;
     goal=true;return '';
    }
    if(proof.test(s)||/^\s*(?:skills|مهارت(?:‌ها| ها)?)\s*[:：]/i.test(part))goal=false;
    return goal?'':part;
   }
   const rest=' '+s.slice(hit.index+hit[0].length);
   const at=rest.search(proof);
   goal=at<0;
   return s.slice(0,hit.index)+(at>=0?rest.slice(at):'')
  }).join(' ، ')
}
// A communication skill alone is weak evidence of a customer support
// occupation. Keep the unmodified CV for skill matching and all hard filters.
function roleEvidence(cv){
 if(/ (?:پاسخ ?گویی به تماس|پاسخ به تماس|تیکت|رسیدگی به شکایات|پاسخگویی به مشتریان|پاسخ به مشتریان|ticket handling|resolving complaints) /.test(cv))return cv;
 return cv.replace(/ (?:مسلط به|تسلط (?:بر|به)|اشنایی با|اشنا به|مهارت|توانایی|توانمند|توانمندی|قوی در|خوب در)(?: در)? (?:برقراری )?ارتباط (?:موثر )?با مشتری(?:ان)?(?= )/g,' ')
  .replace(/ (?:good at|skilled in|excellent|strong|proficient in) customer relations(?= )/g,' ');
}
function profile(raw,forced='',prefs={}){
 const revised=typeof prefs.evidenceRole==='string';
 const prepared=revised?null:prefs.prepared||(typeof bilingualSections==='function'?bilingualSections(raw):null);
 const input=revised?[prefs.evidenceRole,listOf(prefs.skills).join('; ')].join('\n'):prepared?.input??raw;
 const parts=cvSegments(input);
 const goal=prepared?.sections?.objective?.split('\n')[0];
 const objective=goal?targetIn('هدف شغلی '+cvSegments(goal).text):'';
 const cv=clean(parts.text),focus=clean(forced||(revised?'':objective||targetIn(parts.text)));
 const targeted=focus.trim().length>1;
 const jobText=targeted?focus:roleEvidence(cv);
 const roles=skillsOf(asWords(jobText));
 roleHints(jobText,roles);
 const primary=[...roles].sort((a,b)=>a[1].pos-b[1].pos)[0];
 const priority=primary?.[1].pos??0;
 const excluded=skillsOf(asWords(parts.negative));
 // Excluding a narrow role should not suppress an explicitly selected broader one.
 for(const id of roles.keys())if(targeted)excluded.delete(id);
 const seniority=prefs.seniority??(levelOf(focus)||levelOf(cv.slice(0,110).replace(/(?:mentoring|منتورینگ|اموزش|training|مدیر مستقیم|گزارش به) .{0,38}/g,' ')));
 // A target or a combination of tools is not a past job title.
 const head=prepared?.sections?.header;
 const context=head?[...skillsOf(asWords(clean(evidenceOnly(cvSegments(head).text))))].sort((a,b)=>a[1].pos-b[1].pos)[0]:null;
 const history=careerDates(prepared?.work??input,context||(!targeted&&!primary?.[1].combo?primary:null),prefs.now);
 if(!history.counts.some(c=>c.role)&&roles.size===1&&!targeted)for(const c of history.counts)c.role=primary[0];
 const yearsFor=id=>prefs.years!==undefined?{years:Number.isFinite(prefs.years)&&prefs.years>=0?prefs.years:null,approximate:false}:experienceFor(history,id);
 const remoteOnly=prefs.remoteOnly??onlyRemote.test(cv);
 const internshipOnly=prefs.internshipOnly??(seniority==='intern'&&(!/ (?:سابقه کاراموزی|internship experience|former intern) /.test(cv)||targeted));
 const override=Array.isArray(prefs.skills);
 const skillsText=override?clean(evidenceOnly(cvSegments(listOf(prefs.skills).join('; ')).text)):clean(parts.claims.map(evidenceOnly).join(' ، '));
 const blocked=clean(listOf(prefs.excludedSkills).join(' '));
 const known=new Map();
 const has=s=>{
  if(!known.has(s))known.set(s,skillMatch(skillsText,s)&&!skillMatch(blocked,s));
  return known.get(s)
 };
 const denied=s=>skillMatch(blocked,s)||(!override&&skillMatch(parts.negative,s)&&!has(s));
 const exactJob=jobs.find(j=>j.title&&(j._full??(j._full=clean(j.title)))===jobText);
 const label=exactJob?.title||(targeted?(objective&&primary?primary[1].label:jobText.trim()):primary?.[1].label||'');
 return {cv,parts,roles,priority,primary,label,jobText,excluded,seniority,history,yearsFor,has,denied,targeted,
   internshipOnly,remoteOnly,remote:remoteOnly||new RegExp(' '+remoteTerm+' ').test(cv),
   hospitalOnly:/ (?:بیمارستان|hospital) /.test(focus)&&roles.has('medical')};
}
function analyzeProfile(raw,options={}){
 const p=profile(raw,'',{prepared:options.prepared,now:options.now});
 const read=check=>[...new Set(aliases.map(g=>canonicalSkillIndex.get(g[0])).filter(check))];
 const duration=p.yearsFor(p.primary?.[0]);
 return {role:p.label,skills:read(p.has),months:duration.months,totalYears:experienceFor(p.history).years,years:duration.years,roleYears:duration.years,approximateYears:duration.approximate,
   intervals:p.history.spans.map(({role,label,start,end,approximate})=>({role:label||role,start,end,approximate})),
   city:cityFor(p.cv),seniority:p.seniority||'',remoteOnly:p.remoteOnly,internshipOnly:p.internshipOnly,
   negated:read(p.denied),learning:read(s=>skillMatch(p.parts.learning,s)&&!p.has(s))};
}
function matchSkillKey(cv,key,patterns){
 // Look ahead at separators so adjacent framework names cannot leak a JS match.
 if(key==='JavaScript')cv=cv.replace(/ (?:node|next|vue|react|angular|express|nuxt|nest|electron|svelte|backbone|ember|d3) js(?= )/g,' ');
 else if(key==='Java')cv=cv.replace(/ (?:جاوا اسکریپت|java script)(?= )/g,' ');
 else if(key==='Word')cv=cv.replace(/ ورد پرس(?= )/g,' ');
 else if(key==='R')cv=cv.replace(/ r (?:d|and d)(?= )/g,' ');
 else if(key==='C')cv=cv.replace(/ (?:objective c|c (?:suite|level|drive)|زبان سی (?:پلاس پلاس|شارپ|ان سی))(?= )/g,' ');
 else if(key==='برنامه‌ریزی')cv=cv.replace(/ planning to(?= )/g,' ');
 else if(key==='SQL')cv=cv.replace(/ (?:(?:microsoft )?sql server|postgre sql|اس کیو ال سرور)(?= )/g,' ');
 else if(key==='Go')cv=cv.replace(/ (?:go (?:to|live|ahead|through|beyond|back|forward|on|out|market)|to go|let s go|i go)(?= )/g,' ');
 return patterns.some(word=>cv.includes(word))
}
function skillMatch(cv,skill){
 const k=clean(skill);
 if(!k.trim())return false;
 return matchSkillKey(cv,canonicalSkillIndex.get(k)||k.trim(),dict.get(k)||[k])
}

function assessRequirements(job,p,cln=clean,skKey=skillKey){
 const required=uniqueSkills(job.requiredSkills,undefined,skKey);
 const occupied=new Set(required.map(skKey));
 const alternatives=[],seen=new Set(),mandatory=new Set(occupied);
 const reqHit=required.filter(p.has),reqGap=required.filter(s=>!p.has(s));
 const conflicts=required.filter(p.denied);
 for(const raw of Array.isArray(job.alternativeSkillGroups)?job.alternativeSkillGroups:[]){
  const options=uniqueSkills(raw,undefined,skKey);
  if(!options.length)continue;
  const keys=options.map(skKey);
  const groupKey=JSON.stringify(keys.slice().sort());
  // A AND (A OR B) only imposes A. No extra points for B in the same requirement.
  if(seen.has(groupKey)||keys.some(k=>mandatory.has(k)))continue;
  seen.add(groupKey);
  for(const key of keys)occupied.add(key);
  const matched=options.find(p.has)||null;
  const denied=options.filter(p.denied);
  const learning=options.filter(s=>!p.has(s)&&!p.denied(s)&&skillMatch(p.parts.learning,s));
  const state=matched?'met':denied.length===options.length?'conflict':learning.length?'learning':'unknown';
  const display=options.join(' یا ');
  if(matched)reqHit.push(matched);else reqGap.push(display);
  if(state==='conflict')conflicts.push(display);
  alternatives.push({options,matched,denied,learning,state});
 }
 const preferred=uniqueSkills(job.preferredSkills,occupied,skKey);
 for(const s of preferred)occupied.add(skKey(s));
 const prefHit=preferred.filter(p.has),prefGap=preferred.filter(s=>!p.has(s));
 const contextual=uniqueSkills(job.skills,occupied,skKey).filter(k=>{const ck=cln(k).trim();return !generic.test(ck)&&!hardIgnore.test(ck)&&p.has(k)});
 const hit=uniqueSkills([...reqHit,...prefHit,...contextual],undefined,skKey);
 return {alternatives,reqHit,reqGap,prefHit,prefGap,conflicts,hit};
}
function isRoleSecondary(role,roles,priority){const ev=roles.get(role.id);return ev&&ev.pos-priority>95&&priority<32&&roles.size>1}
function relevantEvidence(hit,title){return hit.filter(x=>!title.includes(clean(x))).length}
function rank(raw,forced='',prefs={}){
 const p=profile(raw,forced,prefs),out=[];
 const {cv,jobText,roles}=p;
 const cCache=new Map(),skCache=new Map(),workCache=new Map(),lvlCache=new Map(),yearsCache=new Map();
 const cleanS=s=>{const k=s??'';let v=cCache.get(k);if(v===undefined){v=clean(k);cCache.set(k,v)}return v};
 const skKey=s=>{let v=skCache.get(s);if(v===undefined){const k=cleanS(s);v=canonicalSkillIndex.get(k)||k.trim();skCache.set(s,v)}return v};
 const isWork=s=>{let v=workCache.get(s);if(v===undefined){const k=cleanS(s);v=matchSkillKey(p.parts.work,canonicalSkillIndex.get(k)||k.trim(),dict.get(k)||[k]);workCache.set(s,v)}return v};
 const levelOfC=t=>{if(!t)return null;let v=lvlCache.get(t);if(v===undefined){v=levelOf(t);lvlCache.set(t,v)}return v};
 const yearsForC=id=>{const k=id||'';let v=yearsCache.get(k);if(v===undefined){v=p.yearsFor(id);yearsCache.set(k,v)}return v};
 const rawTrimmed=String(forced||(prefs.evidenceRole??raw)).trim();
 // An AI suggestion affects retrieval, never the candidate's stated history,
 // requirements evidence or choice of a role. Do not remove excluded roles.
 const guided=!p.targeted&&prefs.discoveryRole?skillsOf(asWords(prefs.discoveryRole)):null;
 const tokens=new Set(jobText.trim().split(' '));
 const now=Date.now(),cityNorm=prefs.city?normalizeCityName(prefs.city):'',cityFilter=cityNorm?cleanS(cityNorm):'';
 const cityWords=new Set(),cityNames=new Set();
 const cityText=typeof prefs.evidenceCity==='string'?cleanS(prefs.evidenceCity):cv;
 const seenCity=new Set();
 for(const j of jobs){
  const c=j.city;
  if(!c||seenCity.has(c))continue;
  seenCity.add(c);
  const cn=normalizeCityName(c);
  cityWords.add(asLocation(cn));
  if(c!=='شهر نامشخص'&&(cityText.includes(cleanS(cn))||cityText.includes(cleanS(c))))cityNames.add(c);
 }
 for(const [,f,ce] of locationEntries)if(cityText.includes(ce))cityNames.add(f);
 const langRoleEntries=[];
 for(const [id,ev] of roles){
  const meta=langSkillMeta[id];
  if(meta){
   const k=cleanS(meta[0]);
   langRoleEntries.push([id,ev,meta[0],meta[1],canonicalSkillIndex.get(k)||k.trim(),dict.get(k)||[k]]);
  }
 }
 const minSalaryActive=Number.isFinite(prefs.minSalary)&&prefs.minSalary>0;
 const hospitalRe=/ (?:بیمارستان|hospital) /;
 for(const j of jobs){
  if(!j.title||j.closed===true||j.expired===true)continue;
  if(j.expiresAt){
   const ets=j._expRaw===j.expiresAt&&j._ets!==undefined?j._ets:(j._expRaw=j.expiresAt,j._ets=Date.parse(j.expiresAt));
   if(ets<=now)continue;
  }
  if(p.remoteOnly&&(j.workMode==='hybrid'||j.workMode==='onsite'||!(j.remote===true||j.workMode==='remote')))continue;
  if(cityFilter){
   const cVal=j.city??'';
   const cks=j._cityRaw===cVal&&j._cks?j._cks:(j._cityRaw=cVal,j._cks=cityKeys(cVal));
   if(!cks.has(cityFilter))continue;
  }
  if(p.hospitalOnly&&!hospitalRe.test(clean([j.title,j.company,j.description].join(' '))))continue;
  if(minSalaryActive){
   const c=j.compensation;
   const ceiling=c?.max??c?.min;
   if(!Number.isFinite(ceiling)||!['IRT','IRR'].includes(c.currency)||c.period!=='month'||ceiling/(c.currency==='IRR'?10:1)<prefs.minSalary)continue;
  }
  const full=j._full??(j._full=clean(j.title)),title=j._title??(j._title=full.replace(/ (?:ارشد|سینیور|جونیور|senior|junior|sr|jr|lead|تازه کار) /g,' ')),jr=j._jr??(j._jr=skillsOf(title));
  let excluded=false,sameLanguage=true;
  if(p.excluded.size){for(const k of jr.keys())if(p.excluded.has(k)){excluded=true;break}if(excluded)continue;}
  for(const id of jr.keys())if(id.startsWith('lang_')&&!roles.has(id)){sameLanguage=false;break}
  const fullTrim=full.trim();
  const exactTitle=sameLanguage&&fullTrim.length>=2&&jobText.includes(full)&&
    (fullTrim.includes(' ')||jr.size>0||!generic.test(fullTrim)&&!hardIgnore.test(fullTrim)&&!cityWords.has(fullTrim));
  let role=null,supportCount=0;
  for(const k of roles.keys())if(jr.has(k))supportCount++;
  for(const [id,ev] of roles){
   const direct=jr.has(id);
   const near=direct?id:nearby[id]?.find(a=>jr.has(a));
   if(!near)continue;
   const other=jr.get(near);
   const earlier=ev.pos-p.priority<=10;
   const exact=direct&&(jobText.includes(full)||jobText.includes(title));
   const weight=(direct?90:49)+(ev.pos===p.priority?9:0)+Math.min(14,Math.max(0,supportCount-1)*10)+(ev.term===other.term?6:0)+(earlier?15:ev.pos-p.priority>100?-14:0)+(exact?18:0)+(ev.combo?-10:0)+(other.pos<26?5:0);
   if(!role||role.weight<weight)role={id,label:ev.label,target:other.label,direct,weight,combo:ev.combo}
  }
  if(exactTitle&&(!p.targeted||full===jobText||role?.direct)){
   if(!role?.direct)role={label:j.title,target:j.title,direct:true,weight:125};
   role.weight+=full===jobText?42:12;
   if(j.title===rawTrimmed)role.weight+=1;
  }
  // When searching by language title (e.g. "برنامه‌نویس پایتون" or "Python Developer"),
  // match compatible dev jobs or titles explicitly naming that language without
  // crossing into a conflicting language role (Java vs JavaScript stays blocked).
  if(!role&&sameLanguage&&langRoleEntries.length){
   for(const [id,ev,langName,compat,lk,lpat] of langRoleEntries){
    const inTitle=matchSkillKey(full,lk,lpat);
    const hasCompat=compat.some(cid=>jr.has(cid));
    const inSkills=!inTitle&&hasCompat&&(listOf(j.requiredSkills).some(s=>skKey(s)===lk)||listOf(j.skills).some(s=>skKey(s)===lk));
    if(inTitle&&(hasCompat||!jr.size)){
     role={id,label:ev.label,target:langName,direct:true,weight:hasCompat?86:76,combo:false};
     break;
    }
    if(inSkills){
     role={id,label:ev.label,target:langName,direct:true,weight:72,combo:false};
     break;
    }
   }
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
  // A role can still come from skill-only evidence, discovery or semantic
  // retrieval. Skip requirement expansion only if none of those paths apply.
  if(!role&&(roles.size||p.targeted)&&!guided?.size&&!prefs.semanticScores)continue;
  const {alternatives,reqHit,reqGap,prefHit,prefGap,conflicts,hit}=assessRequirements(j,p,cleanS,skKey);
  if(guided?.size&&!conflicts.length){
    const id=[...guided.keys()].find(id=>jr.has(id));
    if(id&&role?.direct)role.weight+=12;
    else if(id)role={id,label:prefs.discoveryRole,target:j.title,direct:false,weight:94,combo:true,suggested:true}
  }
  // Evaluate the full catalog, including jobs that have no matching title tokens.
  // Similarity never constitutes evidence of a skill or waives a hard condition.
  const similarity=prefs.semanticScores?.get(j.publicId);
  const semantic=Number.isFinite(similarity)&&similarity>=0&&similarity<=1;
  const strong=semantic&&similarity>=0.76;
  if(!role&&new Set(reqHit.map(skKey)).size>=2&&reqHit.length>reqGap.length&&!roles.size&&!p.targeted)
    role={label:reqHit.join(' + '),target:'مهارت‌های الزامی',direct:false,weight:55,combo:true};
  if(!role&&strong&&!conflicts.length)
    role={label:p.label||'مهارت‌های انتخابی',target:j.title,direct:false,weight:72,discovered:true};
  if(!role)continue;
  if(!role.direct&&(prefs.allowRelated===false||(p.targeted&&!prefs.allowRelated)))continue;
  if(!strong&&role.direct&&!exactTitle&&isRoleSecondary(role,roles,p.priority)&&!hit.length)continue;
  // General customer service is not enough to qualify for a technical help desk.
  if(!role.direct&&role.id==='support'&&jr.has('helpdesk')&&!reqHit.length&&!/ (?:پشتیبانی فنی|فناوری اطلاعات|شبکه|it|troubleshooting|software support|help ?desk|sql|linux|windows|عیب یابی) /.test(cv))continue;
  const adjacentAllowed=['software','backend','frontend','fullstack','dotnet','devops','sre','data','bi','dataeng','mobile','logistics','distribution','fleet','ai','ml','science','marketing','hr','recruit','accounting','finance','security','network','sysadmin','project','scrum','helpdesk','support','sales','phone','field','client'].includes(role.id);
  const roleLabelClean=role.label?cleanS(role.label):'';
  let relevantCount=0;
  for(const x of hit){
   const cx=cleanS(x);
   if(!title.includes(cx)&&(!roleLabelClean||!roleLabelClean.includes(cx)))relevantCount++;
  }
  if(!strong&&!role.direct&&!role.combo&&!adjacentAllowed&&!hit.some(x=>!title.includes(cleanS(x))))continue;
  const reqSen=j.requirements?.seniority||'',reqEmp=j.requirements?.employmentType||'';
  const empLevel=reqEmp?levelOfC(cleanS(reqEmp)):null;
  const jl=(reqSen?levelOfC(cleanS(reqSen)):null)||levelOfC(full)||empLevel;
  const sameLevel=jl&&jl===p.seniority;
  const mismatch=!!jl&&!!p.seniority&&!sameLevel;
  const isIntern=jl==='intern'||empLevel==='intern',entry=p.seniority==='intern'||p.seniority==='junior';
  const high=['senior','lead','manager'].includes(jl);
  if(p.internshipOnly&&!isIntern)continue;
  if(!role.direct&&((high&&entry)||(isIntern&&!entry)))continue;
  const location=cityNames.has(j.city)||(j._city&&cityNames.has(j._city)),remote=p.remote&&(j.remote===true||j.workMode==='remote');
  const {years,approximate:approximateYears}=yearsForC(role.id||p.primary?.[0]);
  const min=j.requirements?.minYears,yearsKnown=Number.isFinite(min)&&Number.isFinite(years),short=yearsKnown&&years<min;

  const evidence=hit.map(skill=>({skill,kind:isWork(skill)?'work':'mention'}));
  const workCount=evidence.reduce((n,e)=>n+(e.kind==='work'?1:0),0);
  const levelAdjustment=sameLevel?14:isIntern&&!entry?-18:high&&entry?-23:high&&years!==null&&years<2?-13:mismatch?-6:0;
  const coverage=reqHit.length+reqGap.length;
  const score=role.weight+(role.direct?0:-3)+(location?12:0)+(remote?12:0)+levelAdjustment+(short?-15:yearsKnown?5:0)+(coverage?(reqHit.length-reqGap.length)*20/coverage:0)+Math.min(6,prefHit.length*3)+Math.min(9,relevantCount*3)+Math.min(8,workCount*4)-Math.min(18,conflicts.length*9);
  if(score<42)continue;
  // Keep the unscored order, and bound the semantic signal so that evidence
  // and explicit preferences still decide between similar openings.
  const adjustment=semantic?Math.max(-15,Math.min(28,(similarity-.65)*80)):0;
  const postKey=j.postedAt||j.checkedAt||'';
  const ts=j._postRaw===postKey&&j._pts!==undefined?j._pts:(j._postRaw=postKey,j._pts=Date.parse(postKey));
  out.push({j,role,hit,alternatives,reqHit,reqGap,prefHit,location,remote,sameLevel,mismatch,jl,score:score+adjustment,...(semantic?{semantic:true,strong}:{}),yearsKnown,short,min,seniority:p.seniority,years,approximateYears,prefGap,conflicts,evidence,exactTitle,targeted:p.targeted,ts});
 }
 const directCount=out.filter(x=>x.role.direct).length;
 return out.filter(x=>x.role.direct||x.role.suggested||x.strong||directCount<5||x.hit.length>=2).sort((a,b)=>b.score-a.score||b.ts-a.ts)
}
const sample='کارشناس فروش با سه سال تجربهٔ فروش تلفنی، مذاکره و ارتباط با مشتریان در تهران. مسلط به CRM و Excel.';
const validLink=s=>/^(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/[^\s/?#]+\/?(?:[?#]\S*)?$/i.test(s);
const filterJobs=(rows,city,remote)=>{
 const cf=city?clean(normalizeCityName(city)||city):'';
 return rows.filter(({j})=>(!city||j.city===city||(cf&&cityKeys(j.city).has(cf)))&&(!remote||j.remote===true));
};
function matchMeter(row){
 const reqMatched=Array.isArray(row?.reqHit)?row.reqHit.length:0;
 const reqGap=Array.isArray(row?.reqGap)?row.reqGap.length:0;
 const reqTotal=reqMatched+reqGap;
 const prefMatched=Array.isArray(row?.prefHit)?row.prefHit.length:0;
 const hitCount=Array.isArray(row?.hit)?row.hit.length:0;
 const conflicts=Array.isArray(row?.conflicts)?row.conflicts.length:0;
 const direct=Boolean(row?.role?.direct);
 const short=Boolean(row?.short);
 const place=Boolean(row?.location||row?.remote);
 let rawScore=reqTotal>0
  ? (reqMatched/reqTotal)*60+(direct?20:8)+Math.min(10,prefMatched*5)+(place?5:0)+(short?0:5)
  : (direct?45:25)+Math.min(30,(hitCount+prefMatched)*10)+(place?10:0)+(short?0:15);
 rawScore-=Math.min(25,conflicts*15);
 const percent=Math.max(0,Math.min(100,Math.round(rawScore)));
 const level=conflicts===0&&!short&&direct&&(reqTotal>0?reqMatched===reqTotal||(reqMatched/reqTotal>=0.75&&percent>=75):percent>=70)
  ? 'strong'
  : (direct||reqMatched>0)&&percent>=50&&conflicts===0
   ? 'good'
   : 'partial';
 const label=level==='strong'?'پوشش بالای شواهد':level==='good'?'پوشش نسبی شواهد':'نیازمند بررسی بیشتر شواهد';
 return {level,label,percent,reqTotal,reqMatched};
}
/* KARCHIN_ABSORB */const compact=x=>String(x??'').replace(/\s+/g,' ').trim();
const when=t=>Number.isFinite(Date.parse(t))?new Date(t).toLocaleString('fa-IR',{timeZone:'Asia/Tehran',month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'}):'زمان نامشخص';
// Normalize the static vocabulary once, independently of feed size.
const uniqueTerms=Array.from(new Set(aliases.map(g=>canonicalSkillIndex.get(g[0])))).filter(Boolean).map(t=>{
 const key=skillKey(t);
 return [t,key,dict.get(clean(t))||[clean(t)]];
});
const termByToken=new Map();
for(const entry of uniqueTerms){
 for(const pat of entry[2]){
  const sp=pat.indexOf(' ',1);
  const tok=sp>1?pat.slice(1,sp):'';
  if(!tok)continue;
  let bucket=termByToken.get(tok);
  if(!bucket){bucket=[];termByToken.set(tok,bucket)}
  if(!bucket.includes(entry))bucket.push(entry);
 }
}
function absorb(payload,opts){
 if(!Array.isArray(payload?.jobs))throw Error();
 const forceCompact=Boolean(opts?.compact||payload.compact);
 const unique=new Map();
 for(const x of payload.jobs){
  let u;
  try{u=new URL(x.url);if(u.protocol!=='https:'||u.password||u.username||u.port)continue}catch{continue}
  const key=u.href.replace(/\/$/,'')+(x.applyOnBoard?'|'+[x.company,x.title,x.city].map(clean).join('|'):'');
  if(unique.has(key)||!compact(x.title)||!compact(x.company))continue;
  const title=compact(x.title),description=compact(x.description),normalized=clean(description?title+' '+description:title);
  const tags=Array.isArray(x.skills)?x.skills.map(compact).filter(Boolean):[];
  const known=new Set(tags.map(skillKey));
  const seenTok=new Set();
  for(const tok of normalized.split(' ')){
   if(!tok||seenTok.has(tok))continue;
   seenTok.add(tok);
   const bucket=termByToken.get(tok);
   if(!bucket)continue;
   for(const [term,key,patterns] of bucket){
    if(!known.has(key)&&matchSkillKey(normalized,key,patterns)){known.add(key);tags.push(term);}
   }
  }
  const rawCity=compact(x.city);
  const normC=rawCity?normalizeCityName(rawCity):'';
  const city=normC||'شهر نامشخص';
  const cityHint=!normC&&rawCity&&/^\d+\s*شهر$/u.test(rawCity.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)))?rawCity:'';
  const postKey=x.postedAt||x.lastSeen;
  const isCompact=forceCompact||(typeof x.id==='string'&&x.id.length>0&&typeof x.sourceName==='string'&&x.validated===undefined);
  const sourceEvidence=Object.hasOwn(x,'sourceEvidence')?(x.sourceEvidence??null):(isCompact?{availableModes:[],confirmedTitle:true,companyBasis:'index'}:null);
  const freshness=Object.hasOwn(x,'freshness')?(x.freshness??null):(isCompact&&x.lastSeen?{verifiedAt:x.lastSeen}:null);
  const requiredSkills=Array.isArray(x.requiredSkills)?x.requiredSkills:[];
  const preferredSkills=Array.isArray(x.preferredSkills)?x.preferredSkills:[];
  const alternativeSkillGroups=Array.isArray(x.alternativeSkillGroups)?x.alternativeSkillGroups:[];
  const skillEvidence=Array.isArray(x.skillEvidence)?x.skillEvidence:[];
  const requirements=x.requirements&&typeof x.requirements==='object'?x.requirements:{};
  const thinMetadata=!description&&!tags.length&&!requiredSkills.length;
  const j={_ts:Date.parse(x.lastSeen)||0,_postRaw:postKey,_pts:Date.parse(postKey),_expRaw:x.expiresAt,_ets:x.expiresAt?Date.parse(x.expiresAt):NaN,_cityRaw:city,_cks:cityKeys(city),_full:description?null:normalized,publicId:typeof x.id==='string'?x.id:'',employerDisclosed:typeof x.employerDisclosed==='boolean'?x.employerDisclosed:null,sourceEvidence,occupation:compact(x.occupation||''),brand:compact(x.brand||''),title,compensation:x.compensation??null,skillEvidence,freshness,closed:x.closed,expired:x.expired,requiredSkills,preferredSkills,alternativeSkillGroups,requirements,thinMetadata,...(cityHint?{cityHint}:{}),saveKey:x.applyOnBoard?key:u.href,applyOnBoard:!!x.applyOnBoard,company:compact(x.company),url:u.href,city,source:compact(x.sourceName)||u.hostname,checkedAt:x.lastSeen,postedAt:x.postedAt,expiresAt:x.expiresAt,workMode:x.workMode,remote:x.workMode==='hybrid'?null:typeof x.remote==='boolean'?x.remote:null,description,skills:Array.from(new Set(tags))};
  unique.set(key,j)
 }
 return [...unique.values()].sort((a,b)=>b._ts-a._ts)
}

// An explicit, local projection. The request contains only values from closed
// dictionaries; contacts, names, document contents and preferences stay here.
function discoveryPlan(p,desired,signalsFor){
 const labels=new Map(roleIndex.flatMap(([,terms])=>terms.map(([label,word])=>[word,label])));
 const edits=p.fieldEdits||[], sections=p.sections||{};
 const content=[sections.header,sections.summary,sections.experience,sections.projects].filter(Boolean).join('\n');
 const parts=cvSegments(content);
 const declared=sections.objective?.split('\n')[0]?.trim();
 const wanted=desired||declared||targetIn(parts.text)||(edits.includes('prole')?p.role:'');
 const target=wanted?labels.get(clean(wanted)):'';
 // Unknown explicit titles must stay in the local search. Never substitute
 // a guessed target when the jobseeker has typed something more specific.
 if(wanted&&!target||edits.includes('prole')&&!p.role&&!desired)return null;
 const blocked=new Set([...(p.learning||[]),...(p.negated||[])].map(skillKey));
 const other=cvSegments([sections.skills,sections.objective].filter(Boolean).join('\n'));
 const denied=skillsOf(asWords([parts.negative,parts.learning,other.negative,other.learning,sections.learning,...(p.learning||[]),...(p.negated||[])].filter(Boolean).join(' ')));
 const forbidden=label=>[...skillsOf(asWords(label)).keys()].some(id=>denied.has(id));
 if(target&&!desired&&forbidden(target))return null;
 const observed=labels.get(clean(p.role||''));
 const proof=parts.claims.map(evidenceOnly).join('\n');
 const heading=[sections.header,sections.experience].filter(Boolean).join('\n').split(/[\n|]/).some(line=>{
   const title=asWords(line.trim()).trim(),label=clean(observed||'').trim();
   return label&&(title===label||title.startsWith(label+' ')&&title.length-label.length<15)
 });
 const role=observed&&!forbidden(observed)&&clean(proof).includes(clean(observed))&&(heading||edits.includes('prole'))?observed:'';
 const skills=[...new Set((p.skills||[]).map(x=>canonicalSkillIndex.get(clean(x))).filter(x=>x&&!blocked.has(skillKey(x))))].slice(0,16);
 const activities=signalsFor(proof).slice(0,8);
 if(!role&&!skills.length&&!activities.length)return null;
 const body={consent:true,target,role,skills,signals:activities.map(a=>a.id)};
 const terms=[target?'هدف · '+target:'',role&&role!==target?'عنوان · '+role:'',
   skills.length?'مهارت‌ها · '+skills.join('، '):'',activities.length?'فعالیت‌ها · '+activities.map(a=>a.label).join('، '):''].filter(Boolean);
 function read(result){
   if(!result||result.ok!==true||typeof result.role!=='string'||!labels.has(clean(result.role)))return null;
   const candidate=labels.get(clean(result.role));
   if(target?(result.basis!=='target'||result.role!==target):
       (forbidden(candidate)||!(result.basis==='inferred'||(result.basis==='observed'&&role===result.role))))return null;
   const subset=(list,terms)=>Array.isArray(list)&&new Set(list).size===list.length&&list.every(v=>terms.includes(v));
   if(!subset(result.evidence,skills)||!subset(result.signals,body.signals))return null;
   const reasons=[...activities.filter(a=>result.signals.includes(a.id)).map(a=>a.label),...result.evidence];
   if(result.basis==='inferred'&&!reasons.length)return null;
   const label=result.basis==='target'?'هدف انتخابی تو':result.basis==='observed'?'عنوان تأییدشده در متن':'مسیر پیشنهادی هوش مصنوعی';
   return {role:candidate,basis:result.basis,description:[label+' · '+candidate,reasons.length?'بر پایهٔ '+reasons.join('، '):''].filter(Boolean).join('\n')}
 }
 return {body,terms,read}
}

export { discoveryPlan, jobs, rank, absorb, filterJobs, analyzeProfile, clean, skillMatch, cvSegments, evidenceOnly, skillKey, matchMeter, locations, normalizeCityName, cityKeys, asWords, asLocation, roleIndex, canonicalSkillIndex, skillGroups, skillsOf, sample, validLink, when }
