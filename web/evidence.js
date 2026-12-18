// Controlled professional activities. One bilingual recognition pattern per
// activity. No match text, line, name or company is returned to the caller.
const discoveryActivities = String.raw`dashboard|ساخت داشبورد|data analyst|تحلیلگر داده|building dashboards and reporting KPIs|SQL,Power BI,Excel,Tableau,Metabase,DAX,تحلیل داده,تحلیل فروش,گزارش‌گیری|(?:ساخت|طراحی|توسعه|تهیه|ایجاد|پیاده سازی) داشبورد|داشبورد.{0,58}(?:ساختم|طراحی کردم|طراحی کرده|ایجاد کردم|ساخته ام|پیاده کردم)|(?:built|created|designed|developed|maintained|building).{0,55}dashboards?
reporting|تحلیل گزارش‌های فروش|data analyst|تحلیلگر داده|analyzing sales figures and preparing reports|SQL,Power BI,Excel,تحلیل فروش,تحلیل داده|تحلیل (?:داده های |امار )?فروش|گزارش(?: های)? فروش.{0,48}(?:تهیه|تحلیل|ساختم|اماده کردم)|(?:analy[sz]ed|reported on).{0,35}sales|(?:prepared|automated).{0,30}sales reports?
etl|ساخت مسیر انتقال داده|data engineer|مهندس داده|building data pipelines and loading data warehouses|ETL,Airflow,Spark,Kafka,SQL,Python,PostgreSQL|(?:ساخت|طراحی|پیاده سازی).{0,25}(?:خط لوله داده|پایپ لاین داده|فرایند etl)|(?:built|developed|maintained|automated).{0,40}(?:data pipelines?|etl pipelines?)
forecast|مدل‌سازی پیش‌بینی|data scientist|دانشمند داده|training predictive models and forecasting demand|Python,R,Machine Learning,آمار,Pandas,NumPy|(?:اموزش|ساخت|طراحی) مدل.{0,30}پیش بینی|(?:trained|built|evaluated).{0,30}(?:predictive|forecasting|classification) models?
android|ساخت اپلیکیشن اندروید|android|توسعه‌دهنده اندروید|developing Android mobile applications|Android,Kotlin,Jetpack Compose,Java|(?:ساخت|توسعه|پیاده سازی).{0,40}(?:اپلیکیشن|برنامه|اپ).{0,18}اندروید|(?:built|developed|published|released).{0,30}android apps?
ios|توسعه اپلیکیشن iOS|ios developer|توسعه‌دهنده iOS|building iOS mobile applications|Swift,iOS|(?:ساخت|توسعه|پیاده سازی).{0,35}(?:اپلیکیشن|برنامه|اپ).{0,18}ios|(?:built|developed|published|released).{0,30}ios apps?
frontend|پیاده‌سازی صفحات وب|frontend developer|توسعه‌دهنده فرانت‌اند|implementing interactive responsive web interfaces|React,Vue,Angular,HTML,CSS,TypeScript,Next.js,JavaScript|(?:ساخت|پیاده سازی|توسعه).{0,45}(?:صفحات وب|رابط کاربری سایت|رابط کاربری وب)|(?:implemented|built|developed).{0,40}(?:web interfaces?|responsive (?:sites?|pages?|web)|landing pages?)
backend|ساخت سرویس سمت سرور|backend developer|توسعه‌دهنده بک‌اند|developing server APIs and backend services|Django,Node.js,FastAPI,ASP.NET,Spring Boot,GraphQL,Microservices,PostgreSQL,Python|(?:ساخت|توسعه|طراحی|پیاده سازی).{0,28}(?:وب سرویس|سرویس سمت سرور|api|میکروسرویس)|(?:built|implemented|developed).{0,30}(?:apis?\b|microservices|backend services)
deploy|خودکارسازی استقرار|devops|کارشناس دواپس|automating deployments and CI/CD pipelines|DevOps,CI/CD,Docker,Kubernetes,Jenkins,Terraform,Ansible,AWS,Linux|خودکارسازی (?:فرایند )?استقرار|(?:طراحی|ساخت|پیاده سازی).{0,20}ci/cd|automated deployments?|(?:built|maintained|managed).{0,25}ci/cd
testing|اجرای آزمون نرم‌افزار|software tester|آزمونگر نرم‌افزار|writing test cases and automating regression tests|Selenium,QA,تست نرم افزار|(?:نوشتن|اجرای|طراحی|تدوین).{0,23}(?:تست نرم افزار|تست کیس|سناریوهای تست)|(?:wrote|ran|automated|designed).{0,20}(?:regression tests?|test cases?|test suites?)
network|پیکربندی شبکه|network engineer|مهندس شبکه|configuring routers switches and computer networks|MikroTik,FortiGate,VMware,Linux|(?:پیکربندی|راه اندازی|تنظیم).{0,25}(?:روتر|سوییچ|سوئیچ|شبکه داخلی)|configured.{0,25}(?:routers?|switches|network devices)
helpdesk|رفع مشکلات کاربران|technical support|پشتیبان فنی|troubleshooting user devices and technical helpdesk tickets|پشتیبانی فنی,Linux,VMware|(?:رفع|حل).{0,20}(?:مشکلات فنی کاربران|مشکلات نرم افزاری)|(?:resolved|handled).{0,20}(?:technical|help ?desk|it support) tickets
design|طراحی نمونهٔ رابط|ux designer|طراح تجربه کاربر|prototyping user interfaces and usability testing|Figma,UX,UI,پژوهش کاربر,پروتوتایپ,سیستم طراحی|(?:طراحی|ساخت).{0,24}(?:وایرفریم|پروتوتایپ|رابط کاربری)|(?:designed|built|created).{0,28}(?:wireframes?|interactive prototypes?)|conducted usability tests?
graphic|طراحی هویت بصری|graphic designer|طراح گرافیک|designing logos packaging and visual identities|Illustrator,Photoshop,InDesign,طراحی گرافیک|طراحی (?:لوگو|پوستر|بسته بندی|هویت بصری)|designed.{0,20}(?:logos?|packaging|posters?|visual identit)
editing|تدوین ویدئو|video editor|تدوینگر ویدئو|editing video footage and clips|تدوین ویدئو,تولید محتوا|(?:تدوین|مونتاژ) (?:فیلم|کلیپ|ویدیو|ویدئو)|edited.{0,20}(?:videos?|footage|clips?)
product|تعیین اولویت محصول|product manager|مدیر محصول|prioritizing product roadmaps and product features|مدیریت محصول,تحلیل قیف,A/B Testing,پژوهش کاربر,Jira|(?:تدوین|طراحی|اولویت بندی).{0,20}(?:نقشه راه محصول|بک لاگ محصول|ویژگی های محصول)|prioriti[sz]ed.{0,25}(?:features|backlog)|(?:defined|owned).{0,20}product roadmap
project|برنامه‌ریزی پروژه|project manager|مدیر پروژه|coordinating project timelines and budgets|مدیریت پروژه,Scrum,برنامه‌ریزی,Jira,رهبری تیم|(?:زمان بندی|مدیریت بودجه|کنترل پیشرفت) پروژه|(?:managed|coordinated).{0,20}project (?:deadlines|schedules|timelines|budgets)
books|ثبت اسناد مالی|accountant|حسابدار|posting journal entries and preparing financial statements|حسابداری,ثبت اسناد حسابداری,دفترداری,گزارش مالی,سپیدار,صورت‌های مالی,Excel,بهای تمام‌شده|ثبت (?:سند|اسناد|سندهای) (?:مالی|حسابداری|روزانه)|(?:ثبت|تهیه|تنظیم) (?:صورت های |صورت)مالی|(?:posted|recorded|prepared).{0,18}(?:journal entries|financial statements)
bank|مغایرت‌گیری بانکی|accountant|حسابدار|reconciling bank accounts and financial transactions|مغایرت‌گیری بانکی,حسابداری,سپیدار,Excel|مغایرت گیری (?:حساب های |حساب |از حساب )?بانک|مغایرتگیری بانکی|حساب های بانکی.{0,30}تطبیق|تطبیق (?:تراکنش های |حساب های )بانک|reconcil(?:ed|ing).{0,25}bank|bank reconciliations?
tax|تنظیم اظهارنامه|tax accountant|حسابدار مالیاتی|filing tax returns and VAT declarations|مالیات,ارزش افزوده,حسابداری,سپیدار|(?:ارسال|تهیه|ثبت|تنظیم) اظهارنامه|(?:filed|prepared|submitted).{0,20}(?:tax returns?|vat declarations?)
payroll|محاسبه حقوق کارکنان|payroll|کارشناس حقوق و دستمزد|processing payroll and employee deductions|حقوق و دستمزد,منابع انسانی,Excel|(?:محاسبه|پرداخت|تهیه لیست) حقوق (?:و دستمزد|کارکنان|پرسنل)|(?:ran|processed|calculated).{0,15}payroll
audit|بررسی کنترل‌های داخلی|auditor|حسابرس|performing internal audits and assessing controls|حسابرسی داخلی,کنترل داخلی,ارزیابی ریسک|(?:بررسی|ارزیابی|ازمون) کنترل های داخلی|(?:performed|conducted).{0,16}internal audits?
finance|بررسی سود و زیان|financial analyst|تحلیلگر مالی|analyzing profitability and financial projections|تحلیل مالی,تحلیل سود و زیان,برنامه‌ریزی مالی,کنترل مالی,Excel|تحلیل (?:صورت های مالی|سود و زیان|سوداوری)|analy[sz]ed.{0,20}(?:profitability|financial statements)
recruit|غربال رزومه و مصاحبه|recruiter|کارشناس جذب و استخدام|screening resumes and interviewing job candidates|جذب و استخدام,مصاحبه شغلی,منابع انسانی|غربال(?:گری)? (?:رزومه|کارجویان)|برگزاری مصاحبه استخدامی|screened.{0,18}(?:resumes?|cvs?|candidates?)|interviewed.{0,20}(?:applicants?|candidates?)
contracts|تنظیم قرارداد|contract specialist|کارشناس قراردادها|drafting and reviewing commercial contracts|مذاکره|(?:تنظیم|تدوین|بازبینی) قرارداد|(?:drafted|reviewed).{0,20}(?:commercial )?contracts?
office|هماهنگی جلسات و مکاتبات|administrative assistant|دستیار اداری|scheduling office meetings and handling correspondence|Word,Office,PowerPoint|(?:تنظیم|هماهنگی) جلسات (?:مدیر|هیئت)|انجام مکاتبات اداری|scheduled.{0,20}(?:executive meetings?|appointments)|handled office correspondence
sales|جذب مشتری و فروش|salesperson|کارشناس فروش|prospecting clients and closing sales deals|فروش,CRM,جذب مشتری,مذاکره,فروش سازمانی,Salesforce|(?:جذب مشتریان جدید|عقد قرارداد فروش|مذاکره با مشتریان)|(?:closed.{0,15}(?:deals|sales)|prospected.{0,24}clients)
calls|فروش تلفنی|telephone sales|کارشناس فروش تلفنی|calling prospects to sell products|فروش تلفنی,فروش,CRM|(?:تماس با مشتریان.{0,15}فروش|انجام تماس های فروش)|(?:made|handled).{0,22}(?:sales calls|outbound calls)
support|پاسخ به درخواست مشتری|customer support|پشتیبان مشتریان|answering customer questions and resolving complaints|پشتیبانی مشتری,CRM,حفظ مشتری|(?:پاسخگویی|پاسخ) به (?:تیکت|سوالات|درخواست های مشتریان)|رسیدگی به شکایات|(?:answered|resolved|handled).{0,20}(?:customer (?:questions|complaints|queries|inquiries)|support tickets)
campaign|اجرای کمپین تبلیغاتی|performance marketing|بازاریابی عملکردی|running ad campaigns and tracking conversions|تحلیل کمپین,دیجیتال مارکتینگ,نرخ تبدیل,A/B Testing|(?:اجرای|مدیریت|تحلیل) کمپین های تبلیغاتی|(?:ran|managed|launched).{0,25}(?:ad campaigns?|paid ads)
social|مدیریت شبکه‌های اجتماعی|social media|کارشناس شبکه‌های اجتماعی|managing social media channels|شبکه‌های اجتماعی,اینستاگرام,تولید محتوا|مدیریت (?:صفحه اینستاگرام|شبکه های اجتماعی)|managed.{0,15}social media
writing|نگارش مقاله|content writer|نویسنده محتوا|writing blog posts and website articles|نویسندگی,تولید محتوا,SEO|(?:نگارش|تدوین|نوشتن) (?:مقاله|مقالات|محتوای سایت)|(?:wrote|authored).{0,22}(?:blog posts?|web articles?)
seo|بهینه‌سازی برای موتور جست‌وجو|seo|کارشناس سئو|improving search rankings and keyword research|SEO,WordPress,دیجیتال مارکتینگ|(?:تحقیق کلمات کلیدی|بهینه سازی رتبه سایت)|(?:conducted keyword research|improved search rankings)
stock|شمارش و کنترل موجودی|storekeeper|انباردار|counting inventory and receiving goods|انبارداری,کنترل موجودی,SAP|(?:شمارش|کنترل|ثبت) موجودی (?:انبار|کالا)|انبارگردانی|(?:counted|tracked|checked).{0,16}(?:inventory|warehouse stock)
orders|تأمین و خرید کالا|purchasing specialist|کارشناس خرید|sourcing suppliers and issuing purchase orders|خرید و تدارکات,مدیریت تأمین‌کننده,مذاکره,قیمت‌گذاری|(?:انتخاب|ارزیابی|شناسایی) تامین کنندگان|صدور سفارش خرید|(?:issued purchase orders|sourced suppliers)
dispatch|هماهنگی ارسال کالا|logistics|کارشناس لجستیک|coordinating shipments and freight delivery|زنجیره تأمین,مدیریت تأمین‌کننده,کنترل موجودی|هماهنگی (?:حمل و نقل|ارسال کالا|ارسال بار)|(?:coordinated|tracked).{0,20}(?:freight|shipments)
driving|رانندگی و تحویل بار|driver|راننده|driving vehicles and delivering goods||رانندگی (?:کامیون|خودرو|وانت)|(?:drove|driving).{0,18}(?:truck|van|delivery vehicle)
machine|ماشینکاری با CNC|CNC machinist|تراشکار CNC|machining parts on CNC lathes|CNC,ماشینکاری,نقشه‌خوانی|تراشکاری (?:قطعات|با دستگاه)|(?:machined|turned).{0,23}(?:cnc|lathe)
weld|اتصال قطعات فلزی|welder|جوشکار|welding steel parts and structures|جوشکاری,نقشه‌خوانی|جوشکاری (?:قطعات|سازه|لوله)|welded.{0,24}(?:steel|pipes|metal)
assembly|مونتاژ قطعات|assembler|مونتاژکار|assembling manufactured components|مونتاژ,نقشه‌خوانی|مونتاژ (?:قطعات|برد|محصول)|assembled.{0,23}(?:components|parts|devices)
quality|بازرسی کیفیت محصول|quality inspector|بازرس کیفیت|inspecting products for defects|کنترل کیفیت,کنترل موجودی|بازرسی (?:کیفیت|محصولات|قطعات)|(?:inspected|tested).{0,22}(?:products|parts).{0,16}defects
maintenance|سرویس تجهیزات|maintenance technician|تکنسین تعمیر و نگهداری|servicing and maintaining industrial equipment||تعمیر و نگهداری (?:تجهیزات|ماشین الات|دستگاه)|(?:serviced|maintained).{0,30}(?:industrial equipment|machinery)
structure|محاسبات سازه|structural engineer|مهندس سازه|designing load bearing structures and structural calculations|AutoCAD,نقشه‌خوانی|(?:انجام محاسبات سازه|طراحی سازه های)|(?:performed structural calculations|designed steel structures)
mechanical|طراحی قطعات مکانیکی|mechanical engineer|مهندس مکانیک|designing mechanical parts and machine components|SolidWorks,AutoCAD,نقشه‌خوانی|طراحی (?:قطعات مکانیکی|ماشین الات)|designed mechanical (?:parts|components)
nursing|پایش علائم حیاتی|nurse|پرستار|monitoring vital signs and providing patient care||(?:کنترل|ثبت|پایش|اندازه گیری) علائم حیاتی|(?:monitored|recorded|checked).{0,20}vital signs
pharmacy|تحویل دارو و نسخه‌پیچی|pharmacist|داروساز|dispensing prescriptions and checking drug interactions||بررسی تداخلات دارویی|تحویل دارو.{0,25}مشاوره|(?:dispensed prescriptions|checked drug interactions)
rehab|توان‌بخشی حرکتی|physiotherapist|فیزیوتراپیست|guiding therapeutic exercise and movement rehabilitation||(?:برنامه تمرینات توانبخشی|انجام فیزیوتراپی)|(?:guided therapeutic exercises|provided physiotherapy)
teaching|تدریس و تهیه طرح درس|teacher|معلم|teaching classes and preparing lesson plans||(?:تهیه|تدوین) طرح درس|تدریس (?:ریاضی|زبان|علوم|به دانش اموزان)|(?:prepared|developed).{0,16}lesson plans|taught.{0,16}(?:students|classes|mathematics)
translation|ترجمهٔ متون|translator|مترجم|translating written texts between languages|زبان انگلیسی|ترجمه (?:متون|اسناد|کتاب|مقالات)|translated.{0,24}(?:documents|articles|texts|manuals)
coffee|تهیه قهوه|barista|باریستا|preparing espresso and coffee drinks||تهیه (?:قهوه|اسپرسو)|(?:prepared|brewed).{0,16}(?:espresso|coffee)
cooking|تهیه غذا|cook|آشپز|preparing and cooking meals||طبخ (?:غذا|انواع)|پخت (?:غذا|و پز در)|(?:prepared|cooked).{0,16}meals`.split('\n').map(line=>{
  const [id,label,role,roleFa,hint,terms,...parts] = line.split('|')
  return {id,label,role,roleFa,hint,terms:terms.split(',').filter(Boolean),
    pattern:new RegExp(parts.join('|'),'iu')}
})

function discoverySignals(text) {
  const block=/\b(?:no|not|never|without|cannot|lack|lacking|unfamiliar|learning|learn|studying|student|would like|aspiring|aspire|interested|seeking|wish|want|plan|training|tutorial|course|aim|hoping|looking for|responsibilities include)\b|n['’]t\b|نیست|ندار|نداشت|ندید|نکرد|نشد|نداد|نداده|نتوان|نساخت|نمی |بدون|فاقد|(?:^|\s)نه\s|یادگیر|یاد می|اموزش|اموخت|اموزم|فراگیر|دانشجو|دوره |کارگاه |قصد|علاقه|مایل|می خواهم|میخوام|می خوام|هدف|ارزو|میخواهم|دنبال|تمایل|اشنایی با|وظایف شامل|شرایط احراز/iu
  const lines=String(text||'').slice(0,32000).normalize('NFKC').replace(/[يى]/g,'ی')
    .replace(/ك/g,'ک').replace(/[آأإ]/g,'ا').replace(/[‌‍]/g,' ').replace(/[ـً-ٟ]/g,'')
    .replace(/https?:\/\/\S+|\S+@\S+/gi,' ')
    .split(/[\n؛;!?؟]+|\.(?=\s|$)|\s+(?:ولی|اما|but|however)\s+/i)
  const found=new Map()
  for (const raw of lines) {
    const part=raw.replace(/\s+/g,' ').trim()
    if (!part || part.length>750 || block.test(part)) continue
    for (const {id,label,pattern} of discoveryActivities) {
      if (!found.has(id)&&pattern.test(part)) found.set(id,{id,label})
      if (found.size===8) return [...found.values()]
    }
  }
  return [...found.values()]
}

export { discoveryActivities, discoverySignals }
