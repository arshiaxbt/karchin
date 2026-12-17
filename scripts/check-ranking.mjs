// Offline diagnosis only. Assesses the shared matcher on fabricated examples.
// The examples and expected outcomes were fixed before testing this revision.
// Indices in roleQueries refer to the zero-based synthetic vacancy list.
import { rank, jobs } from '../web/matcher.js'

const roles = [
  ["کارشناس توسعه کسب‌وکار","CRM,Excel"],
  ["فروشنده حضوری","CRM"],
  ["مدیر پروژه نرم‌افزار","Scrum,Jira"],
  ["طراح محصول دیجیتال","Figma"],
  ["Product Owner","Agile,Scrum"],
  ["طراح گرافیک","Photoshop"],
  ["کنترل کیفیت نرم‌افزار","Selenium,Python"],
  ["بازرس کنترل کیفیت مواد غذایی","HACCP"],
  ["مدیر حساب مشتریان","CRM,Excel"],
  ["حسابدار مالیاتی","Excel"],
  ["کارشناس مدیریت منابع انسانی","Excel"],
  ["مهندس شبکه","Cisco,Linux"],
  ["Site Reliability Engineer","Docker,Kubernetes"],
  ["توسعه‌دهنده بک‌اند","Python,Django"],
  ["مهندس داده","SQL,Airflow"],
  ["تحلیلگر کسب‌وکار","BPMN"],
  ["تحلیلگر داده","SQL,Excel"],
  ["کارشناس امنیت شبکه","Cisco,SIEM"],
  ["کارشناس محتوای دیجیتال","SEO"],
  ["کارشناس سئوی فنی","SEO"],
  ["پشتیبان نرم‌افزار","SQL"],
  ["کارشناس خرید خارجی","Excel"],
  ["تدوینگر ویدیو","Premiere"],
  ["کارشناس لجستیک","Excel"]
]

const roleQueries = [
  ["Business Development Specialist, CRM and partner acquisition",0],
  ["فروش حضوری در فروشگاه سابقه دارم و فقط فروشنده حضوری می‌خواهم.",1],
  ["مدیر پروژه نرم‌افزاری، آشنا به اسکرام و جیرا",2],
  ["UX/UI Designer with Figma, experienced in product design",3],
  ["مالک محصول با تجربهٔ کار در تیم اسکرام",4],
  ["طراح گرافیک، فتوشاپ و طراحی بنر، علاقه‌ای به طراحی محصول ندارم",5],
  ["Software QA specialist, manual and automated testing using Selenium",6],
  ["بازرس کنترل کیفیت در کارخانه صنایع غذایی HACCP",7],
  ["Key account manager with 4 years CRM experience",8],
  ["حسابدار با سابقهٔ تهیهٔ اظهارنامهٔ مالیاتی در Excel",9],
  ["HR specialist, recruiting, onboarding and payroll",10],
  ["کارشناس شبکه‌های کامپیوتری با مدرک Cisco",11],
  ["SRE - Kubernetes, Docker, monitoring and incident management",12],
  ["Python backend engineer, Django REST API",13],
  ["Data Engineer, SQL pipelines, Airflow",14],
  ["تحلیلگر فرایندهای کسب و کار، آشنا با BPMN",15],
  ["Data Analyst سابقه کار در فروش دارم. فقط تحلیل داده می‌خواهم. SQL",16],
  ["کارشناس امنیت شبکۀ سازمانی SIEM",17],
  ["تولید کننده محتوای سایت با رعایت اصول سئو",18],
  ["Technical SEO specialist, search console",19],
  ["کارشناس پشتیبانی نرم افزار با دو سال تجربه SQL",20],
  ["کارشناس بازرگانی خارجی، خرید خارجی و واردات",21],
  ["Video editor, Adobe Premiere",22],
  ["کارشناس لجستیک، اکسل و حمل‌ونقل",23],
  ["داروساز دارای پروانه، مسلط به نرم افزار پخش و Excel، متقاضی فقط داروخانه",-1],
  ["Dentist, Excel, Word. No sales roles.",-1],
  ["فقط موقعیت شغلی مربی یوگا می‌خواهم، سابقه تولید محتوا داشته‌ام",-1],
  ["جراح عمومی، به کار در حوزه فروش تمایل ندارم",-1],
  ["مهندس کشاورزی با سابقه در باغبانی، مسلط به اکسل",-1],
  ["پیشخدمت رستوران با تجربهٔ خدمات مشتریان",-1]
]

const evidence = [
  ["پایتون بلد نیستم؛ سه سال با SQL کار کرده‌ام","sql"],
  ["با Python و SQL آشنایی ندارم",""],
  ["تجربهٔ SQL دارم ولی هنوز Python کار نکرده‌ام","sql"],
  ["No Python experience; production SQL dashboards","sql"],
  ["strong SQL, interested in learning Python","sql"],
  ["تسلط کامل به Python و SQL","python+sql"],
  ["در حال فراگیری Python هستم. کار با SQL","sql"],
  ["Python: beginner learning, SQL: advanced","sql"],
  ["Seeking a role using Python and SQL.",""],
  ["دنبال کار با SQL و Python هستم",""],
  ["Python یا SQL در آگهی خواسته شده.",""],
  ["Not proficient in SQL or Python",""],
  ["مسلط به SQL ولی فاقد تجربه Python","sql"],
  ["برنامه‌نویسی پایتون انجام داده‌ام، SQL نمی‌دانم","python"],
  ["Experienced in Python but not SQL","python"],
  ["I have used SQL and Python daily for reporting","python+sql"]
]

const group = [
  ["SQL and Tableau",2],
  ["Python and Power BI",1],
  ["SQL",1],
  ["Tableau",1],
  ["SQL، مسلط به Power BI و Tableau",2],
  ["SQL, no experience with Tableau or Power BI",1]
]

const pairs = [
  ["Java Developer","JavaScript Developer"],
  ["C Developer","C++ Developer"],
  ["C# Developer","C Developer"],
  ["Go Engineer","Django Engineer"],
  ["R Developer","React Developer"],
  ["UI Designer","UI/UX Researcher"],
  ["Product Designer","Product Manager"],
  ["مهندس فروش","کارشناس پیش فروش"],
  ["SQL Developer","NoSQL Developer"],
  ["توسعه‌دهنده React","توسعه‌دهنده React Native"]
]

const filter = [
  {"remoteOnly":true},
  {"minSalary":30000000},
  {"city":"مشهد"},
  {"remoteOnly":true,"city":"مشهد","minSalary":30000000}
]

function check(name, samples, qualifies) {
  const passed = samples.filter(qualifies).length
  console.log(name, passed + '/' + samples.length)
}
const vacancy = (title, extra={}) => ({ title, company:'نمونه', city:'تهران', ...extra })
jobs.length = 0
jobs.push(...roles.map(([title,list],index) => vacancy(title,{skills:list.split(','), index})))
for (const n of [1,5]) {
  check('Expected role in top '+n, roleQueries.filter(q => q[1] >= 0),
    ([q,id]) => rank(q).slice(0,n).some(row => row.j.index === id))
}
check('No result on unrelated input', roleQueries.filter(q => q[1] === -1), ([q]) => !rank(q).length)

jobs.length = 0
jobs.push(vacancy('Data Analyst',{requiredSkills:['Python','SQL']}))
check('Exact supported skills', evidence, ([q,expected]) =>
  rank('Data Analyst. '+q)[0]?.reqHit.map(k => k.toLowerCase()).sort().join('+') === expected)

jobs.length = 0
jobs.push(vacancy('Data Analyst',{requiredSkills:['SQL'],alternativeSkillGroups:[['Power BI','Tableau']]}))
check('Number of satisfied requirement groups', group, ([q,expected]) =>
  rank('Data Analyst. '+q)[0]?.reqHit.length === expected)

check('Exact title beats similar title', pairs, ([title,other]) => {
  jobs.length = 0
  jobs.push(vacancy(other),vacancy(title))
  return rank(title)[0]?.j.title === title
})

jobs.length = 0
for (const city of ['تهران','مشهد']) {
  for (const workMode of ['remote','onsite',null]) {
    for (const max of [15000000,40000000,null]) {
      jobs.push(vacancy('Data Analyst',{city,workMode,
        compensation:max ? {max,currency:'IRT',period:'month'} : null}))
    }
  }
}
check('Hard filters', filter, p => {
  const eligible = jobs.filter(j => (!p.city || p.city === j.city) &&
    (!p.remoteOnly || j.workMode === 'remote') && (!p.minSalary || j.compensation?.max >= p.minSalary))
  const result = rank('Data Analyst','',p)
  return result.length === eligible.length && result.every(r => eligible.includes(r.j))
})

// A second set was held back after the first diagnostic had been shared.
const otherVacancies = [
  "کارشناس بازاریابی دیجیتال",
  "کارشناس تحلیل بازار",
  "طراح صنعتی",
  "کارشناس خرید و تدارکات",
  "مدیر دفتر",
  "پشتیبان مشتریان",
  "رئیس حسابداری",
  "کارشناس حقوقی",
  "متخصص جذب و استخدام",
  "مدیر ارتباط با مشتریان",
  "مدیر انبار",
  "کارشناس آموزش و توسعه",
  "کارشناس فروش بیمه",
  "مدیر فروش منطقه‌ای",
  "برنامه‌ریز تولید",
  "کارشناس برند"
]
const otherQueries = [
  ["Digital Marketing Specialist, email campaigns",0],
  ["Market researcher, مصرف‌کننده و تحقیقات بازار",1],
  ["industrial designer, product prototypes",2],
  ["متخصص تدارکات و تامین کالا، آشنا با Excel",3],
  ["Office Manager and executive assistant",4],
  ["Customer support agent for online orders",5],
  ["سرپرست حسابداری، حساب‌های دریافتنی و اکسل",6],
  ["legal counsel for contracts",7],
  ["Talent Acquisition Specialist",8],
  ["CRM manager, customer retention",9],
  ["مدیر انبارداری و کنترل موجودی",10],
  ["Learning and Development Specialist",11],
  ["نماینده فروش بیمه عمر",12],
  ["Regional Sales Manager in FMCG",13],
  ["Production planner, inventory planning",14],
  ["Brand specialist, advertising",15],
  ["مربی شنا، مسلط به ارتباط با مشتری",-1],
  ["Emergency medical technician with Microsoft Office",-1],
  ["فقط طراح لباس می‌خواهم، قبلاً در فروش بوده‌ام",-1],
  ["استاد دانشگاه علوم تربیتی، سابقه تدریس و آموزش",-1],
  ["کارشناس تغذیه، تجربه مشاوره بیمار و پاسخگویی",-1],
  ["مهندس کشاورزی با سابقه کشت گلخانه‌ای",-1]
]
const otherSkills = [
  ["I deploy Docker, but I have not worked with AWS","docker"],
  ["مسلط به Docker. قصد دارم AWS را بعداً یاد بگیرم","docker"],
  ["بدون تجربه در داکر، مسلط به AWS","aws"],
  ["آشنایی با AWS و Docker ندارم",""],
  ["Docker in production; planning to study AWS","docker"],
  ["کار با داکر را دوست دارم یاد بگیرم. در AWS سرویس راه‌اندازی کردم.","aws"],
  ["AWS required by client, Docker optional",""],
  ["کار عملی با AWS ندارم اما Docker را هر روز استفاده می‌کنم","docker"],
  ["درک خوبی از AWS و Docker دارم","aws+docker"],
  ["Docker and AWS, 4 years experience","aws+docker"],
  ["Requirements: Docker, AWS",""],
  ["تجربه با AWS و بدون تجربه در Docker","aws"]
]

jobs.length=0
jobs.push(...otherVacancies.map((title,index) => vacancy(title,{index})))
for (const n of [1,5]) {
  check('Second set expected role in top '+n, otherQueries.filter(q => q[1] >= 0),
    ([q,id]) => rank(q).slice(0,n).some(row => row.j.index === id))
}
check('Second set unrelated queries', otherQueries.filter(q => q[1] === -1), ([q]) => !rank(q).length)
jobs.length = 0
jobs.push(vacancy('DevOps Engineer',{requiredSkills:['Docker','AWS']}))
check('Second set supported skills', otherSkills, ([q,expected]) =>
  rank('DevOps Engineer. '+q)[0]?.reqHit.map(k => k.toLowerCase()).sort().join('+') === expected)

// Longer Persian descriptions with related roles, career changes and negation.
const nearbyRoles = [
  ["کارشناس تحلیل داده","SQL","Python"],
  ["کارشناس تحلیل کسب‌وکار","BPMN"],
  ["کارشناس مهندسی داده","SQL","Airflow"],
  ["طراح رابط کاربری","Figma"],
  ["توسعه‌دهنده رابط کاربری","React","TypeScript"],
  ["کارشناس شبکه","Linux"],
  ["کارشناس شبکه‌های اجتماعی","Instagram"],
  ["کارشناس فروش نرم‌افزار","CRM"],
  ["کارشناس پشتیبانی نرم‌افزار","SQL"],
  ["حسابدار فروش","Excel"],
  ["سرپرست حسابداری","Excel"],
  ["مدیر محصول","Jira"],
  ["مدیر پروژه","Jira"]
]
const profiles = [
  ["دو سال گزارش موجودی و فروش تهیه کرده‌ام. با SQL هر روز کار می‌کنم اما تا امروز با Python کار نکرده‌ام. دنبال موقعیت تحلیل داده‌ام.",0,["SQL"]],
  ["برای تیم خدمات، مسیر ثبت سفارش را با BPMN مستند کرده‌ام. حالا به دنبال تحلیل کسب‌وکار هستم. تحلیل داده مدنظرم نیست.",1,["BPMN"]],
  ["تجربه‌ام تحلیل داده بود. در پروژهٔ آخر انتقال داده را با SQL و Airflow پیاده کردم. هدف شغلی من مهندسی داده است.",2,["SQL","Airflow"]],
  ["مدتی برنامه‌نویس فرانت‌اند بودم. دیگر دنبال کدنویسی نیستم. به‌عنوان طراح رابط کاربری با Figma کار کرده‌ام و همان نقش را می‌خواهم.",3,["Figma"]],
  ["به دنبال کار توسعه‌دهنده رابط کاربری هستم. کامپوننت‌ها را با React پیاده کردم. فعلاً TypeScript را تازه دارم یاد می‌گیرم.",4,["React"]],
  ["چند سال مسئول زیرساخت شرکت بوده‌ام. با Linux کار می‌کنم. برای سمت کارشناس شبکه آماده‌ام.",5,["Linux"]],
  ["برای یک مجموعه تقویم محتوا نوشته‌ام و Instagram را مدیریت کرده‌ام. اکنون دنبال مدیریت شبکه‌های اجتماعی هستم.",6,["Instagram"]],
  ["تا پارسال کارشناس پشتیبانی نرم‌افزار بودم. حالا می‌خواهم وارد فروش نرم‌افزار شوم. سابقهٔ استفاده از CRM را ندارم.",7,[]],
  ["دورهٔ کوتاه فروش گذرانده‌ام. ترجیح می‌دهم روی رفع خطای مشتریان متمرکز شوم و فقط پشتیبانی نرم‌افزار می‌خواهم. با SQL آشنا هستم.",8,["SQL"]],
  ["من حسابدار فروش هستم. با Excel فاکتور و سند حسابداری ثبت می‌کنم. دنبال کار در تیم فروش نیستم.",9,["Excel"]],
  ["سابقه‌ام مدیریت پروژه است. می‌خواهم به مدیریت محصول تغییر مسیر بدهم. از Jira برای برنامه‌ریزی تیم استفاده کرده‌ام.",11,["Jira"]],
  ["من پزشک متخصص پوست هستم. برای کار در کلینیک دنبال نوبت عصر می‌گردم. از Excel برای پرونده‌ها استفاده کرده‌ام.",-1,[]]
]
jobs.length = 0
jobs.push(...nearbyRoles.map(([title,...requiredSkills],index) => vacancy(title,{index,requiredSkills})))
const relevant = profiles.filter(q => q[1] >= 0)
for (const n of [1,5]) {
  check('Persian paragraph expected role in top '+n, relevant,
    ([q,id]) => rank(q).slice(0,n).some(row => row.j.index === id))
}
check('Persian paragraph unrelated query', profiles.filter(q => q[1] === -1), ([q]) => !rank(q).length)
check('Persian paragraph supported skills on the target role', relevant, ([q,id,expected]) => {
  const match = rank(q).find(row => row.j.index === id)
  return match && [...match.reqHit].sort().join('/') === [...expected].sort().join('/')
})
