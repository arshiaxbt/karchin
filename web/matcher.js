const jobs=[];
const clean = s => ' '+String(s).normalize('NFKC').replace(/(?:\.NET\b|\bNET\.|دات[‌\s]*نت)/ig,' dotnet ').replace(/(?:#C\b|\bC\s*#)/gi,' csharp ').replace(/C\+\+/gi,' cpp ').replace(/C#/gi,' csharp ').toLowerCase().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/https?:\/\/\S+|www\.\S+|\S+@\S+/g,' ').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[أإآ]/g,'ا').replace(/[ةۀ]/g,'ه').replace(/[\u0640\u064b-\u065f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+های? /g,' ').replace(/ +/g,' ').trim()+' ';
const aliases = [
'WordPress|وردپرس|ورد پرس','PHP|پی اچ پی','Laravel|لاراول','Flutter|فلاتر','Angular|انگولار','Django|جنگو','Vue|vuejs|ویو جی اس','Next.js|nextjs|نکست جی اس','PostgreSQL|postgres|پستگرس','MongoDB|مونگو دی بی','Git|گیت','Scrum|اسکرام','PowerPoint|پاورپوینت','AutoCAD|اتوکد','Illustrator|ایلاستریتور','تست نرم افزار|software testing','دیجیتال مارکتینگ|digital marketing|بازاریابی دیجیتال','حقوق و دستمزد|payroll','حسابداری|accounting|accountant|حسابدار',
'React|ری اکت|ریکت|reactjs','JavaScript|جاوا اسکریپت|جاوااسکریپت|js','TypeScript|تایپ اسکریپت|ts','SEO|سئو','Node.js|nodejs|نود جی اس','QA|تضمین کیفیت|quality assurance','Go|golang|گو لنگ|گولنگ','Python|پایتون','Kotlin|کاتلین','Android|اندروید','Java|جاوا','Kafka|کافکا','SQL|اس کیو ال|اسکیوال','Airflow|ایرفلو','Kubernetes|کوبرنتیز|کوبرنتس|k8s','Docker|داکر','DevOps|دوآپس|دو اپس|دواپس','Spark|اسپارک','Power BI|powerbi|پاور بی آی|پاوربی آی','Linux|لینوکس','Jetpack Compose|جت پک کامپوز','Microservices|میکروسرویس|microservice','آمار|statistics','رهبری تیم|سرپرستی تیم|team leadership|team lead','معماری نرم‌افزار|software architecture','سیستم‌های توزیع‌شده|distributed systems','جستجوی معنایی|semantic search','یادگیری ماشین|machine learning|ml','طراحی آزمایش|experiment design','LLM|llms|large language models','Excel|اکسل','Word|ورد','Google Sheets|گوگل شیت|گوگل شیتس','Office|آفیس','CRM|مدیریت ارتباط با مشتری','مدیریت پروژه|project management|project manager','مذاکره|negotiation|negotiations','برنامه‌ریزی|planning','فروش|sales|selling','فروش تلفنی|telesales|telemarketing|phone sales','فروش حضوری|فروش میدانی|field sales','مدیریت حساب|account management','تحلیل فروش|sales analysis','توسعه کسب‌وکار|business development','توسعه بازار|market development','گزارش مالی|financial reporting','بازاریابی محصول|product marketing','بازاریابی میدانی|field marketing','جذب مشتری|customer acquisition','حفظ مشتری|retention','تحلیل کمپین|campaign analysis|campaign analytics','تحقیقات بازار|market research','نویسندگی|copywriting|کپی رایتینگ','شبکه‌های اجتماعی|social media|سوشال مدیا|شبکه اجتماعی','پشتیبانی مشتری|customer support|customer service|پشتیبانی مشتریان','بازاریابی رشد|growth marketing','نرخ تبدیل|conversion rate','حسابداری|accountant|accounting|حسابدار','مالیات|tax|taxation','ارزش افزوده|vat','Photoshop|فتوشاپ','Illustrator|ایلوستریتور','InDesign|ایندیزاین','Figma|فیگما','UX|تجربه کاربر|تجربه کاربری|user experience','UI|رابط کاربری|user interface','پژوهش کاربر|user research|ux research|تحقیق کاربر','پروتوتایپ|prototyping|prototype','سیستم طراحی|دیزاین سیستم|design system|design systems','منابع انسانی|human resources|hr|hrbp','گزارش‌گیری|reporting','تنخواه|petty cash','حسابرسی داخلی|internal audit|internal auditor','کنترل داخلی|internal control','ارزیابی ریسک|risk assessment','مدیریت تأمین‌کننده|vendor management|supplier management','قیمت‌گذاری|pricing','تحلیل داده|data analysis|data analytics|آنالیز داده','مدیریت فروش|sales management','زبان انگلیسی|english|انگلیسی','تحلیل مالی|financial analysis','برنامه‌ریزی استراتژیک|strategic planning','اینستاگرام|instagram','تولید محتوا|content creation','تدوین ویدئو|تدوین ویدیو|video editing','برنامه‌ریزی مالی|financial planning','تحلیل سود و زیان|p l analysis','کنترل مالی|financial control','جذب و استخدام|recruitment|recruiting|talent acquisition|جذب نیرو','صدور بلیت|ticketing|صدور بلیط','گردشگری|tourism','مدیریت محصول|product management|product manager','تحلیل قیف|funnel analysis','A/B Testing|ab testing|تست ای بی'
].map(v=>v.split('|').map(clean));
const dict=new Map();
for(const group of aliases)for(const v of group)dict.set(v,group);
const roleText="android:اندروید|android|کاتلین|kotlin|Jetpack Compose\nios:برنامه نویس ios|ios developer|swiftui|توسعه دهنده آی او اس\nmobile:برنامه نویس موبایل|توسعه دهنده موبایل|mobile developer|mobile engineer|mobile app|موبایل دولوپر|react native|فلاتر|flutter\nfrontend:فرانت اند|فرانتند|صفحه آرایی وب|frontend|front end|React|reactjs|vue|vuejs|angular|next js|nextjs|ری اکت|ریکت|انگولار\nbackend:بک اند|بکند|سمت سرور|backend|back end|server side|asp net|django|laravel|nodejs|node js|spring boot|جنگو|لاراول|نود جی اس\nfullstack:فول استک|فولستک|تمام پشته|full stack|fullstack|فول استک وب\ndotnet:دات نت|داتنت|dotnet|csharp|asp net\nsoftware:مهندس نرم افزار|توسعه نرم افزار|توسعه دهنده نرم افزار|برنامه نویس|برنامه نویسی|software engineer|software developer|programmer|software development\nqa:تست نرم افزار|آزمون نرم افزار|کنترل کیفیت نرم افزار|تضمین کیفیت نرم افزار|تست اتوماسیون|تستر|تست خودکار|تست دستی|qa|sdet|software testing|quality assurance|test engineer|test automation|software tester|selenium|playwright\nembedded:امبدد|میکروکنترلر|میکرو کنترلر|سیستم نهفته|سیستم تعبیه شده|embedded|firmware|stm32|میکروکنترولر\ndesktop:برنامه نویس دسکتاپ|توسعه دسکتاپ|desktop|ide engineer|توسعه ابزار برنامه نویسی|محیط توسعه یکپارچه\nvision:پردازش تصویر|بینایی ماشین|بینایی کامپیوتر|computer vision|image processing|opencv\ndata:تحلیلگر داده|تحلیل گر داده|تحلیل داده|آنالیز داده|دیتا آنالیست|دیتا انالیست|data analyst|data analytics|data analysis|تحلیلگر دیتا|آنالیست داده|کسب و کار تحلیلی|business analytics\nbi:هوش تجاری|هوش کسب و کار|business intelligence|bi developer|bi analyst|bi engineer|توسعه دهنده bi|کارشناس bi|داده نمایی|گزارش سازی|تحلیل داشبورد\ndataeng:مهندسی داده|مهندس داده|مهندسی دیتا|مهندس دیتا|دیتا انجینیر|data engineering|data engineer|data pipeline|زیرساخت داده|پردازش کلان داده\nscience:دانشمند داده|دانشمند علم داده|علم داده|علوم داده|دیتا ساینس|data scientist|data science\nml:یادگیری ماشین|یادگیری ماشینی|مهندس یادگیری عمیق|machine learning|ml engineer|deep learning|مهندس مدل سازی\nai:هوش مصنوعی|هوش ماشینی|artificial intelligence|ai engineer|applied ai|مهندس ai|برنامه نویس ai|مدل زبانی بزرگ|پردازش زبان طبیعی|nlp engineer\nmlops:پلتفرم یادگیری ماشین|ml platform|mlops|ml ops|استقرار مدل\nquant:کوانت|مالی کمی|تحلیلگر کمی|quantitative|quant analyst|quant researcher\ndba:پایگاه داده|ادمین دیتابیس|دیتابیس|بانک اطلاعاتی|dba|database administrator|database admin|database engineer\nsql:sql developer|توسعه دهنده sql|برنامه نویس sql|توسعه sql\ndevops:دواپس|دواپز|دو اپس|دو اپز|دیواپس|دیو اپس|دیو اپز|دوآپس|devops|dev ops|دِو اُپس|دوآپس\nsre:پایداری سایت|قابلیت اطمینان سایت|پایداری سرویس|مهندس پایداری|sre|site reliability|reliability engineer\ninfra:زیرساخت|زیر ساخت|infrastructure|مهندسی ابر|cloud engineer|platform engineer\nsysadmin:ادمین سیستم|مدیر سیستم|مدیریت سرور|راهبر سیستم|سیستم ادمین|sysadmin|system administrator|systems administrator|system admin|linux administrator\nnetwork:مهندس شبکه|کارشناس شبکه|مدیر شبکه|زیرساخت شبکه|مدیریت شبکه|بهینه سازی شبکه|مهندسی شبکه|شبکه کامپیوتری|network engineer|network specialist|network administrator|network optimization|ccna|ccnp\nsecurity:امنیت اطلاعات|امنیت شبکه|امنیت نرم افزار|امنیت سایبری|عملیات امنیت|امنیت فناوری|امنیت سیستم|cyber security|cybersecurity|information security|security engineer|appsec|soc|siem|تحلیلگر امنیت\nit:فناوری اطلاعات|کارشناس it|it specialist|it support|کارشناس فناوری\nhelpdesk:پشتیبانی فنی|هلپ دسک|هلپدسک|help desk|helpdesk|technical support|service desk|پشتیبان فنی|cloud support|پشتیبانی نرم افزار|پشتیبان نرم افزار\nproduct:مدیر محصول|مدیریت محصول|مالک محصول|صاحب محصول|کارشناس محصول|پروداکت منیجر|پروداکت اونر|product manager|product owner|product management|مدیر تولید نرم افزار\nux:طراح محصول|طراحی محصول|تجربه کاربری|تجربه کاربر|رابط کاربری|طراحی رابط|ui ux|ux ui|product designer|product design|ux designer|ui designer|ux researcher|user experience\ndesign:گرافیست|طراح گرافیک|طراحی گرافیک|graphic designer|graphic design|creative designer|مدیر هنری|art director\nvideo:ویدیوگرافر|ویدئوگرافر|تدوین ویدیو|تدوینگر|فیلمبردار|videographer|video editor|video production\nproject:مدیریت پروژه|مدیر پروژه|کنترل پروژه|پروژه چابک|pmo|project manager|project management|project control|مدیر طرح\nscrum:اسکرام|scrum master|agile coach|scrum|مدیریت پروژه چابک\nprocess:سیستم ها و روش ها|سیستم و روش|بهبود فرایند|بهبود فرآیند|مدیریت فرایند|مدیریت فرآیند|bpms|process improvement|systems and methods\nbusiness:تحلیل کسب و کار|تحلیلگر کسب و کار|تحلیل گر کسب و کار|business analyst|business analysis|تحلیل کسب وکار\nsystem:تحلیل سیستم|تحلیلگر سیستم|تحلیل گر سیستم|system analyst|systems analyst\nhr:منابع انسانی|سرمایه انسانی|اچ ار|human resources|human resource|hr|hrbp|people operations\nrecruit:جذب و استخدام|استخدام و جذب|جذب نیرو|کارشناس استخدام|جذب استعداد|recruitment|talent acquisition|recruiter|recruiting|headhunter\npayroll:حقوق و دستمزد|محاسبه حقوق|حقوق دستمزد|payroll|جبران خدمات|compensation and benefits\npeople:توسعه سازمانی|مدیریت عملکرد|آموزش سازمانی|organization development|organizational development|learning development|learning and development|performance management\nexecutive:دستیار اجرایی|منشی|مسئول دفتر|مدیر دفتر|دستیار مدیرعامل|office manager|executive assistant|secretary\nadmin:امور اداری|کارمند اداری|کارشناس اداری|office administrator|admin specialist|administrative assistant|administrative officer|امور دفتری\nlegal:کارشناس قراردادها|کارشناس قرارداد|واحد حقوقی|مشاوره حقوقی|کارشناس امور حقوقی|پیگیری دعاوی|مشاور قراردادها|contract specialist|contract manager|legal counsel|کارشناس حقوقی|حقوقی و قرارداد|مدیریت قرارداد|وکیل|مشاور حقوقی|legal|lawyer|contracts specialist\naccounting:حسابداری|حسابدار|دفتر داری|دفترداری|دفاتر قانونی|ثبت اسناد مالی|accountant|accounting|bookkeeping|bookkeeper\nfinance:مدیر مالی|مدیریت مالی|کارشناس مالی|سرپرست مالی|تحلیل مالی|تامین مالی|تأمین مالی|برنامه و بودجه|مالی و اجراییات|financial analyst|financial manager|finance|financial planning|cfo|fp a\ntreasury:خزانه|خزانه داری|treasury|cash management\ninvestment:سرمایه گذاری|بازار سرمایه|اوراق بدهی|تحلیل سهام|معامله گر|securities|investment|portfolio manager|trader\naudit:حسابرسی|حسابرس|internal audit|auditor\nrisk:مدیریت ریسک|ریسک اعتباری|risk|مبارزه با پولشویی|مبارزه با پول شویی|compliance|aml\nsales:فروش|فروشنده|ویزیتور|بازاریاب حضوری|sales|فروشندگی|telesales|telemarketing|بازاریاب تلفنی|کارشناس بازرگانی\nfield:فروش مویرگی|فروش حضوری|ویزیتور|فروش میدانی|field sales|فروش عمده|فروشگاه ها\nphone:فروش تلفنی|بازاریابی تلفنی|بازاریاب تلفنی|telesales|telemarketing|inside sales|phone sales\nclient:مدیریت حساب|اکانت منیجر|مدیر حساب مشتری|مدیر ارتباط با مشتریان|مدیر مشتری|account manager|account management|account executive|key account\nserviceops:Consigner Support|service support\ncall:مرکز تماس|کال سنتر|تماس ورودی|پاسخگویی تلفنی|call center|contact center|تلفن ورودی\nsupport:کارشناس پشتیبانی|مرکز تماس|کال سنتر|کال‌سنتر|پشتیبانی مشتریان|پشتیبان مشتریان|پشتیبانی کاربران|خدمات مشتریان|امور مشتریان|ارتباط با مشتریان|ارتباط با مشتری|مرکز ارتباط|پاسخگویی تلفنی|customer service|customer support|customer care|call center|contact center|customer relations|customer success|پشتیبانی مشتری\ngrowth:بازاریابی رشد|رشد کسب و کار|growth marketing|growth marketer|community growth|growth manager\nmarketing:بازاریابی|مارکتینگ|تبلیغات|marketing|marketing manager|بازاریاب\ncampaign:کمپین|کمپین تبلیغاتی|campaign|partnership|پرفورمنس مارکتینگ|performance marketing\nsocial:شبکه اجتماعی|شبکه های اجتماعی|سوشال مدیا|social media|ادمین اینستاگرام\ncontent:محتوا|نویسنده تبلیغاتی|کپی رایتر|content writer|content marketing|copywriter|content creation\nbrand:برند|branding|brand|مدیر خلاقیت|creative manager\nseo:سئو|seo|search engine optimization|رشد ترافیک وب\nbizdev:توسعه کسب و کار|توسعه بازار|business development|business developer\nlogistics:لجستیک|زنجیره تامین|زنجیره تأمین|حمل و نقل|logistics|supply chain|last mile|supply planning|مدیریت پخش\ndistribution:توزیع|سرپرست پخش|مدیر پخش|distribution|dispatch|last mile|تحویل مرسوله\nfleet:ناوگان|fleet|هماهنگی رانندگان|برنامه ریزی حمل\nwarehouse:انباردار|انبارداری|انبار|انبار دار|warehouse|inventory management\ndriver:راننده|رانندگی|driver|پیک موتوری\nservice:نیروی خدمات|کارمند خدمات|کارگر خدمات|نظافت|خدمات عمومی|general services|cleaner\nmechanic:مهندسی مکانیک|مهندس مکانیک|کارآموز مکانیک|کارآموزی مکانیک|مهندسی مکانيک|mechanical engineering|mechanical engineer|مکانیک صنعتی\nelectric:تکنسین برق|مهندسی برق|مهندس برق|electrical engineer|electrician\nelectronics:الکترونیک|مهندس سخت افزار|طراحی سخت افزار|مدار چاپی|pcb|electronics engineer|hardware engineer\nhardware:سخت افزار|hardware|تعمیرات کامپیوتر\nassembly:مونتاژ|اپراتور تولید|assembly|production operator\ntechnician:تکنسین فنی|تاسیسات|نگهداری تجهیزات|maintenance technician\noptical:فیبر نوری|fiber optic\nmedical:پزشک|پزشکی|دندانپزشک|دندان پزشک|پرستار|پرستاری|داروساز|دامپزشک|روانشناس|فیزیوتراپی|dentist|physician|doctor|nurse|pharmacist\nteaching:معلم|آموزگار|دبیر ریاضی|مدرس|teacher|tutor\nfood:آشپز|سرآشپز|شیرینی پز|باریستا|chef|cook|barista\ncivil:مهندس عمران|مهندسی عمران|معمار ساختمان|civil engineer|architectural designer\ntranslate:مترجم|ترجمه|translator|interpreter";
const asWords=x=>clean(x).replace(/ (?:ارشد|سینیور|جونیور|senior|junior|sr|jr|lead|تازه کار) /g,' ');
const asLocation=x=>clean(x).replace(/ /g,'');
const locations={tehran:'تهران',mashhad:'مشهد',isfahan:'اصفهان',esfahan:'اصفهان',tabriz:'تبریز',shiraz:'شیراز',karaj:'کرج',ahvaz:'اهواز',kerman:'کرمان',rasht:'رشت',bandarabbas:'بندرعباس',zahedan:'زاهدان'};
const roleIndex=roleText.split('\n').map(line=>{const [id,desc]=line.split(':');return [id,desc.split('|').map(s=>[s,clean(s)]).sort((a,b)=>b[1].length-a[1].length)]});
const nearby={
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
 const drop=(field,...others)=>{if(facts.has(field))for(const o of others)facts.delete(o)};
 drop('helpdesk','support');drop('accounting','sales','field','finance');drop('data','marketing');drop('product','ai','software');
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
function yearsIn(raw){
 const text=clean(raw).replace(/ (یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده) سال /g,(_,p)=>' '+('یک دو سه چهار پنج شش هفت هشت نه ده'.split(' ').indexOf(p)+1)+' سال ');
 const m=text.match(/ (\d{1,2}) (?:سال(?:ه)? (?:سابقه|تجربه|فعالیت|کار|در)|(?:years?|yrs?) (?:of |in )?(?:experience|exp|working|as)) /);
 if(m&&+m[1]<61)return +m[1];
 return null
}
const generic=/^(?:کارشناس|کارمند|مسئول|امور|متخصص|مدیر|سرپرست|مدیریت|مهندس|مهندسی|تکنسین|مشاور|پروژه|عمومی|استخدام|همکار|تهران|آقا|اقا|خانم|تمام|وقت|حضوری|دورکاری|کاراموز|توسعه|برنامه|نویس|طراحی|نرم|افزار|اموزش|بیمه|امنیت|مشتری|فنی|انجام|تیم|سابقه|سال|مدل|مرتبط|های|گروه|شرکت|سازمانی|محصول|سیستم|پشتیبانی|با|برای|کار|برق|داده|اطلاعات|senior|junior|software|specialist|expert|manager|business|head|developer|engineer|team|lead|officer|the|for|and|intern|assistant|operations|support|design|data|software|product|development|system|systems|platform)$/;
const hardIgnore=/^(?:word|ورد|اکسل|excel|office|microsoft office|powerpoint|پاورپوینت|google sheets|git|طراحی|مشتری|برق|بیمه|توسعه|نگارش|مدیریت|پشتیبانی|امنیت|اموزش|طراح|فنی|نرم افزار|برنامه نویسی|marketing|software|data|design|support|product|financial|کسب و کار|تجربه|گزارش|مهارت)$/;
function profile(raw,forced){
 const original=String(raw).normalize('NFKC').replace(/(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/\S+|https?:\/\/\S+|\S+@\S+/gi,' ');
 const negative=[],positive=[];
 for(const clause of original.split(/[;؛،,\n.!؟]+/)){
  if(/(?:نمی[\s‌]?خواهم|نمی[\s‌]?خواهم|نمی[\s‌]?خوام|تمایل ندارم|علاقه ندارم|مدنظر نیست|تجربه ندارم|بلد نیستم|آشنا نیستم|بدون تجربه در|not interested in|no experience (?:in|with)|not seeking|avoid roles|not looking for|no background in)/i.test(clause))negative.push(clause);
  else if(/^\s*(نه |غیر از |not |except |excluding )/i.test(clause))negative.push(clause);
  else positive.push(clause)
 }
 const text=positive.join(' ، '), cv=clean(text);
 const intent=Array.from(text.matchAll(/(?:به\s*دنبال|دنبالِ?|در جست[\s‌]?و?جو[یي]?|شغل هدف|موقعیت (?:هدف|مورد ?نظر)|عنوان شغلی هدف|علاقه[\s‌]?مند به|هدف شغلی|هدفم|شغل دلخواه|فعلاً? فقط|صرفاً|looking for|seeking|target(?:ing)?(?: role)?|interested in|خواه[ا]?ن)([^\n،؛;.!]{1,120})/gi)).at(-1);
 const focus=clean(forced||intent?.[1]||'');
 const targeted=focus.trim().length>1&&!/^(?:دورکاری|کار|شغل|استخدام|کار تمام وقت|فرصت شغلی|remote|a job|work|job|موقعیت شغلی|همکاری)$/.test(focus.trim());
 let jobText=targeted?focus:cv;
 let roles=skillsOf(asWords(jobText));roleHints(jobText,roles);
 if(!roles.size&&!forced&&targeted&&/(?:دورکار|remote|تمام وقت|پاره وقت|همکاری|موقعیت مناسب|similar|same field|related role|relevant position|مشابه|همین حوزه|همین زمینه)/.test(jobText)){jobText=cv;roles=skillsOf(asWords(jobText));roleHints(jobText,roles)}
 const priority=[...roles.values()].sort((a,b)=>a.pos-b.pos)[0]?.pos??0;
 const excluded=skillsOf(asWords(clean(negative.join(' '))));
 const seniority=levelOf(focus)||levelOf(cv.slice(0,110).replace(/(?:mentoring|منتورینگ|آموزش|training|مدیر مستقیم|گزارش به) .{0,38}/g,' ')),years=yearsIn(text);
 return {cv,roles,priority,jobText,excluded,seniority,years,targeted:jobText!==cv,remote:/ (?:دورکاری|دور کار|remote|دور کاری) /.test(cv),remoteOnly:/(?:فقط|صرفا|تنها) (?:کار |همکاری )?(?:دورکاری|دور کار|دور کاری)|(?:remote only|only remote)/.test(cv)}
}
function skillMatch(cv,skill){
 const k=clean(skill);
 return (dict.get(k)||[k]).some(word=>cv.includes(word))
}
function isRoleSecondary(role,roles,priority){const ev=roles.get(role.id);return ev&&ev.pos-priority>95&&priority<32&&roles.size>1}
function relevantEvidence(hit,title){return hit.filter(x=>!title.includes(clean(x))).length}
function rank(raw,forced=''){
 const p=profile(raw,forced),out=[];
 const {cv,jobText,roles}=p;
 const tokens=new Set(jobText.trim().split(' '));
 const cityWords=new Set(jobs.map(j=>j.city).filter(Boolean).map(asLocation));
 const cityNames=new Set(jobs.map(j=>j.city).filter(c=>c&&c!=='شهر نامشخص'&&cv.includes(clean(c))));
 for(const [e,f] of Object.entries(locations))if(cv.includes(clean(e)))cityNames.add(f);
 for(const j of jobs){
  if(p.remoteOnly&&!j.remote)continue;
  const full=clean(j.title),title=asWords(full),jr=skillsOf(title);
  if([...jr.keys()].some(k=>p.excluded.has(k)))continue;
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
  if(!role&&!jr.size){
    const distinct=[...new Set(title.trim().split(' ').filter(k=>k.length>2&&!generic.test(k)&&!cityWords.has(k)&&!/^\d+$/.test(k)))];
    const common=distinct.filter(k=>tokens.has(k));
    if((common.length>=2&&common.length>=distinct.length*.5)||(distinct.length===1&&common[0]?.length>=5&&jobText.includes(title))){
     const phrase=common.slice(0,3).join(' ');
     role={label:phrase,target:phrase,direct:true,weight:94}
    }
  }
  const required=j.requiredSkills||[],preferred=j.preferredSkills||[],alternatives=j.alternativeSkillGroups||[];
  const reqHit=required.filter(s=>skillMatch(cv,s)),reqGap=required.filter(s=>!skillMatch(cv,s));
  for(const group of alternatives){
   const matched=group.find(k=>skillMatch(cv,k));
   if(matched)reqHit.push(matched);else reqGap.push(group.join(' یا '))
  }
  const prefHit=preferred.filter(s=>skillMatch(cv,s));
  const contextual=j.skills.filter(k=>!generic.test(clean(k).trim())&&!hardIgnore.test(clean(k).trim())&&!required.includes(k)&&!preferred.includes(k)&&skillMatch(cv,k));
  const hit=Array.from(new Set([...reqHit,...prefHit,...contextual]));
  if(!role&&!(reqHit.length>=2&&reqHit.length>reqGap.length&&!roles.size&&!p.targeted))continue;
  if(!role)role={label:reqHit.join(' + '),target:'مهارت‌های الزامی',direct:false,weight:55,combo:true};
  if(!role.direct&&p.targeted)continue;
  if(role.direct&&isRoleSecondary(role,roles,p.priority)&&!hit.length)continue;
  const adjacentAllowed=['software','backend','frontend','fullstack','dotnet','devops','sre','data','bi','dataeng','mobile','logistics','distribution','fleet','ai','ml','science','marketing','hr','recruit','accounting','finance','security','network','sysadmin','project','scrum','helpdesk','support','sales','phone','field','client'].includes(role.id);
  if(!role.direct&&!role.combo&&!adjacentAllowed&&relevantEvidence(hit,title)===0)continue;
  const relevant=hit.filter(x=>!title.includes(clean(x))&&(!role.label||!clean(role.label).includes(clean(x))));
  const jl=levelOf(clean(j.requirements?.seniority||j.title));
  const sameLevel=jl&&jl===p.seniority;
  const mismatch=!!jl&&!!p.seniority&&!sameLevel;
  const isIntern=jl==='intern',entry=p.seniority==='intern'||p.seniority==='junior';
  const high=['senior','lead','manager'].includes(jl);
  if(p.seniority==='intern'&&p.targeted&&!isIntern)continue;
  if(!role.direct&&((high&&entry)||(isIntern&&!entry)))continue;
  const location=cityNames.has(j.city),remote=p.remote&&j.remote;
  const min=j.requirements?.minYears,yearsKnown=Number.isFinite(min)&&Number.isFinite(p.years),short=yearsKnown&&p.years<min;
  const levelAdjustment=sameLevel?14:isIntern&&!entry?-18:high&&entry?-23:high&&p.years!==null&&p.years<2?-13:mismatch?-6:0;
  const coverage=reqHit.length+reqGap.length;
  const score=role.weight+(role.direct?0:-3)+(location?12:0)+(remote?12:0)+levelAdjustment+(short?-15:yearsKnown?5:0)+(coverage?(reqHit.length-reqGap.length)*20/coverage:0)+Math.min(6,prefHit.length*3)+Math.min(9,relevant.length*3);
  if(score<42)continue;
  out.push({j,role,hit,reqHit,reqGap,prefHit,location,remote,sameLevel,mismatch,jl,score,yearsKnown,short,min,seniority:p.seniority,years:p.years,targeted:p.targeted});
 }
 const directCount=out.filter(x=>x.role.direct).length;
 return out.filter(x=>x.role.direct||directCount<5||x.hit.length>=2).sort((a,b)=>b.score-a.score||Date.parse(b.j.postedAt||b.j.checkedAt)-Date.parse(a.j.postedAt||a.j.checkedAt))
}
const sample='کارشناس فروش با سه سال تجربهٔ فروش تلفنی، مذاکره و ارتباط با مشتریان در تهران. مسلط به CRM و Excel.';
const validLink=s=>/^(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/[^\s/?#]+\/?(?:[?#]\S*)?$/i.test(s);
const filterJobs=(rows,city,remote)=>rows.filter(({j})=>(!city||j.city===city)&&(!remote||j.remote===true));
/* KARCHIN_ABSORB */const compact=x=>String(x??'').replace(/\s+/g,' ').trim();
const when=t=>Number.isFinite(Date.parse(t))?new Date(t).toLocaleString('fa-IR',{timeZone:'Asia/Tehran',month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'}):'زمان نامشخص';
const skillTerms=['SQL','Python','Airflow','ETL','Power BI','Tableau','Metabase','Deep Learning','LLM','RAG','JavaScript','TypeScript','React','Vue','Next.js','Node.js','ASP.NET','C++','C#','PHP','Laravel','Flutter','Swift','iOS','Angular','Django','SEO','QA','Git','Scrum','SAP','AutoCAD','SolidWorks','PowerPoint','WordPress','Linux','Kafka','Redis','Kubernetes','Docker','Java','Android','Kotlin','Figma','Photoshop','Illustrator','Excel','CRM','Google Sheets','PostgreSQL','MongoDB','Oracle','Salesforce','Power BI','VMware','MikroTik','FortiGate','CI/CD','جذب و استخدام','تحلیل مالی','تحلیل داده','مذاکره','تولید محتوا','حسابداری','حقوق و دستمزد','تست نرم‌افزار','سیستم طراحی','شبکه‌های اجتماعی','یادگیری ماشین','گزارش‌گیری','دیجیتال مارکتینگ'];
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
  const j={title,requiredSkills:x.requiredSkills||[],preferredSkills:x.preferredSkills||[],alternativeSkillGroups:x.alternativeSkillGroups||[],requirements:x.requirements||{},saveKey:x.applyOnBoard?key:u.href,applyOnBoard:!!x.applyOnBoard,company:compact(x.company),url:u.href,city:compact(x.city)||'شهر نامشخص',source:compact(x.sourceName)||u.hostname,checkedAt:x.lastSeen,postedAt:x.postedAt,expiresAt:x.expiresAt,workMode:x.workMode,remote:x.workMode==='hybrid'?null:typeof x.remote==='boolean'?x.remote:null,description,skills:Array.from(new Set(tags))};
  unique.set(key,j)
 }
 return [...unique.values()].sort((a,b)=>Date.parse(b.checkedAt)-Date.parse(a.checkedAt))
}

export { jobs, rank, absorb, filterJobs }
