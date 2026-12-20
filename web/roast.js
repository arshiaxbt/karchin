// Zero-dependency, browser-local bilingual (Persian + English) Resume Roast,
// ATS Readiness Auditor, and Zero-Fabrication XYZ Bullet Tailoring engine.
// Never sends data over the network, stores PII, or fabricates candidate metrics.

const rstEngine = (() => {
  const MAX_INPUT_CHARS = 100000;
  const RADIAL_R = 26;
  const RING_CIRCUMFERENCE = 163.36;
  const MISSING_LABEL_FA = 'در متن رزومه دیده نشد';

  const WEIGHTS = {
    impact: 25,
    writing: 20,
    structure: 25,
    jobAlignment: 30
  };

  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

  const toAsciiDigits = s => String(s ?? '').replace(/[۰-۹٠-٩]/g, ch => {
    const code = ch.charCodeAt(0);
    return String(code >= 0x06f0 && code <= 0x06f9 ? code - 0x06f0 : code - 0x0660);
  });

  const toFaDigits = v => String(v ?? '').replace(/[0-9]/g, d => FA_DIGITS[Number(d)]);

  const normBase = s => toAsciiDigits(String(s ?? '').normalize('NFKC'))
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ةۀ]/g, 'ه')
    .replace(/[\u0640\u064b-\u065f]/g, '');

  const normHeadingKey = s => normBase(s).toLowerCase()
    .replace(/[\s\u200c\u200d_\-ـ:：|#*•●▪◦]+/g, ' ')
    .trim();

  // Preserve tech punctuation (c++, c#, .net, node.js, full-stack, ci/cd).
  const normToken = s => {
    let t = normBase(s).toLowerCase().trim();
    t = t
      .replace(/(?:\.net\b|دات[\u200c\s]*نت)/g, 'dotnet')
      .replace(/\bc\s*\+\+/g, 'cpp')
      .replace(/\bc\s*#/g, 'csharp')
      .replace(/\bci\s*\/\s*cd\b/g, 'cicd')
      .replace(/\ba\s*\/\s*b\b/g, 'ab')
      .replace(/[\u200c\u200d]+/g, ' ')
      .replace(/[^\p{L}\p{N}+#.\-/]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return t;
  };

  const compactKey = s => normToken(s).replace(/[.\-\s]+/g, ' ').trim();

  // Strip punctuation at boundaries when matching padded phrases.
  const paddedMatchText = s => ' ' + compactKey(s).replace(/\//g, ' ') + ' ';

  const enTechTokens = s => {
    const raw = normBase(s).toLowerCase();
    const out = [];
    const re = /(?:^|[^a-z0-9])(\.net|[a-z][a-z0-9+#.\-/]*)/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      const tok = m[1].replace(/[.\-/]+$/g, '');
      if (tok) out.push(tok);
    }
    return out;
  };

  const escHtml = s => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const countWords = s => {
    const cleaned = normBase(s).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim();
    if (!cleaned) return 0;
    return cleaned.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  };

  const detectLanguage = s => {
    const text = String(s ?? '').slice(0, MAX_INPUT_CHARS);
    const fa = (text.match(/[\u0621-\u064a\u067e\u0686\u0698\u06a9\u06af\u06cc]/g) || []).length;
    const en = (text.match(/[a-z]/gi) || []).length;
    const language = fa && en ? 'mixed' : fa ? 'fa' : 'en';
    const primaryLanguage = fa >= en && fa ? 'fa' : 'en';
    return { fa, en, language, primaryLanguage };
  };

  // --- Bilingual Section Heading Table (aligned with web/bilingual.js) ---
  const HEADING_MAP = new Map();
  const HEADING_SPECS = {
    header: 'عنوان شغلی|سمت|job title|position|headline|عنوان حرفه ای',
    summary: 'درباره من|خلاصه|خلاصه حرفه ای|خلاصه رزومه|چکیده|معرفی|معرفی من|summary|professional summary|professional profile|profile|about me|career summary|overview',
    experience: 'تجربه|سوابق|سوابق کاری|سابقه شغلی|سابقه کاری|سوابق شغلی|تجربه کاری|تجربه شغلی|تجربیات کاری|تجربه های کاری|تجارب کاری|سوابق حرفه ای|تجربه حرفه ای|سوابق اجرایی|کارآموزی|work experience|work history|professional experience|employment|employment history|career history|professional background|relevant experience|experience|internships',
    skills: 'مهارت|مهارت ها|مهارت های فنی|توانایی ها|تخصص ها|دانش فنی|ابزارها|تکنولوژی ها|مهارت های تخصصی|مهارت های نرم|skills|top skills|skill set|technical skills|technologies|tech stack|key skills|hard skills|soft skills|core skills|core competencies|skills & tools|tools',
    education: 'تحصیلات|سوابق تحصیلی|تحصیلات دانشگاهی|سوابق آموزشی|تحصیلات و آموزش|education|educational background|academic background|academic history|academic qualifications|education & training',
    projects: 'پروژه ها|پروژه های شخصی|پروژه های منتخب|نمونه کارها|projects|personal projects|selected projects|academic projects|portfolio',
    certifications: 'گواهینامه ها|گواهی ها|گواهی نامه ها|دوره ها|دوره های آموزشی|مدارک|certifications|licenses & certifications|professional certifications|certificates|courses|training',
    languages: 'زبان|زبان ها|زبانهای خارجی|languages|spoken languages|language skills',
    other: 'سایر|علایق|اطلاعات تکمیلی|افتخارات|مقالات|معرف ها|other|references|interests|awards|honors-awards|honors awards|publications|volunteering|additional information',
    objective: 'هدف شغلی|هدف حرفه ای|اهداف شغلی|عنوان شغلی هدف|شغل هدف|موقعیت مورد نظر|objective|career objective|career goals|target role|desired position|job objective',
    learning: 'در حال یادگیری|در حال آموزش|currently learning|learning|learning goals|skills in progress'
  };
  for (const [sec, list] of Object.entries(HEADING_SPECS)) {
    for (const item of list.split('|')) HEADING_MAP.set(normHeadingKey(item), sec);
  }

  // --- Bilingual Skill Dictionary (zero-dep, mirrors Karchin core + tech) ---
  const SKILL_GROUPS = [
    'JavaScript|جاوا اسکریپت|جاوااسکریپت|js',
    'TypeScript|تایپ اسکریپت|ts',
    'React|React.js|reactjs|ری اکت|ریکت|ری اکت جی اس',
    'Vue|Vue.js|vuejs|ویو جی اس',
    'Next.js|nextjs|نکست جی اس',
    'Angular|انگولار',
    'HTML|HTML5|اچ تی ام ال',
    'CSS|CSS3|سی اس اس',
    'Tailwind|Tailwind CSS|تیلویند',
    'Node.js|nodejs|نود جی اس|نودجی اس',
    'Python|پایتون',
    'Django|جنگو',
    'FastAPI|فست ای پی آی',
    'Flask|فلسک',
    'Go|Golang|گو لنگ|گولنگ',
    'Java|جاوا',
    'Spring Boot|اسپرینگ بوت',
    'C#|csharp|سی شارپ',
    'C++|cpp|سی پلاس پلاس',
    '.NET|dotnet|دات نت|داتنت',
    'ASP.NET|asp dotnet|ای اس پی دات نت',
    'PHP|پی اچ پی',
    'Laravel|لاراول',
    'Ruby|روبی',
    'Rust|راست',
    'Swift|سوییفت',
    'iOS|آی او اس',
    'Kotlin|کاتلین',
    'Android|اندروید',
    'Jetpack Compose|جت پک کامپوز',
    'Flutter|فلاتر',
    'React Native|ری اکت نیتیو',
    'SQL|اس کیو ال|اسکیوال',
    'PostgreSQL|postgres|پستگرس|پستگرس کیوال',
    'MySQL|مای اس کیو ال|مای اسکیوال',
    'SQL Server|MSSQL|Microsoft SQL Server|اس کیو ال سرور',
    'SQLite|اس کیو لایت',
    'MongoDB|مونگو دی بی',
    'Redis|ردیس',
    'Elasticsearch|الستیک سرچ|الستیک',
    'Kafka|کافکا',
    'RabbitMQ|ربیت ام کیو',
    'GraphQL|گراف کیو ال',
    'REST API|REST|رست ای پی آی',
    'Microservices|میکروسرویس|microservice',
    'Docker|داکر',
    'Kubernetes|k8s|کوبرنتیز|کوبرنتس|کیوبرنتیز',
    'Linux|لینوکس',
    'CI/CD|cicd|سی ای سی دی',
    'Git|گیت',
    'GitLab|گیت لب',
    'GitHub|گیت هاب',
    'AWS|Amazon Web Services',
    'Azure|آژور',
    'GCP|Google Cloud',
    'Terraform|ترافورم',
    'Ansible|انسیبل',
    'Jenkins|جنکینز',
    'Prometheus|پرومتئوس',
    'Grafana|گرافانا',
    'DevOps|دواپس|دوآپس|دو اپس',
    'Nginx|انجین ایکس',
    'QA|تضمین کیفیت|quality assurance',
    'Software Testing|تست نرم افزار',
    'Selenium|سلنیوم',
    'Playwright|پلی رایت',
    'Cypress|سایپرس',
    'Postman|پستمن',
    'Airflow|ایرفلو',
    'Spark|اسپارک',
    'ETL|ای تی ال',
    'Power BI|powerbi|پاور بی آی|پاوربی آی|پاوربیای',
    'Tableau|تبلو',
    'Metabase|متابیس',
    'Excel|اکسل',
    'Google Sheets|گوگل شیت|گوگل شیتس',
    'Pandas|پانداس',
    'NumPy|نامپای',
    'Data Analysis|data analytics|تحلیل داده|آنالیز داده',
    'Statistics|آمار',
    'Machine Learning|یادگیری ماشین|ml',
    'Deep Learning|یادگیری عمیق',
    'PyTorch|پای تورچ',
    'TensorFlow|تنسورفلو',
    'LLM|llms|large language models|مدل زبانی بزرگ',
    'RAG|retrieval augmented',
    'Figma|فیگما',
    'UX|تجربه کاربری|تجربه کاربر|user experience',
    'UI|رابط کاربری|user interface',
    'Design System|دیزاین سیستم|سیستم طراحی',
    'User Research|ux research|پژوهش کاربر|تحقیق کاربر',
    'Prototyping|prototype|پروتوتایپ',
    'Photoshop|فتوشاپ',
    'Illustrator|ایلاستریتور|ایلوستریتور',
    'Product Management|product manager|مدیریت محصول|مدیر محصول',
    'Project Management|project manager|مدیریت پروژه|مدیر پروژه',
    'Scrum|اسکرام',
    'Agile|چابک',
    'Jira|جیرا',
    'SEO|سئو',
    'Digital Marketing|دیجیتال مارکتینگ|بازاریابی دیجیتال',
    'Content Creation|تولید محتوا|content production',
    'Copywriting|کپی رایتینگ|نویسندگی',
    'Social Media|شبکه های اجتماعی|سوشال مدیا',
    'Growth Marketing|بازاریابی رشد',
    'A/B Testing|ab testing|تست ای بی',
    'Conversion Rate|نرخ تبدیل',
    'Google Analytics|گوگل آنالیتیکس',
    'CRM|مدیریت ارتباط با مشتری|مدیریت ارتباط با مشتریان',
    'Sales|فروش',
    'B2B Sales|فروش سازمانی',
    'Negotiation|مذاکره',
    'Customer Support|customer service|پشتیبانی مشتری|پشتیبانی مشتریان',
    'Accounting|حسابداری|حسابدار',
    'Sepidar|سپیدار',
    'Tax|مالیات',
    'Financial Reporting|گزارش مالی',
    'Financial Analysis|تحلیل مالی',
    'Internal Audit|حسابرسی داخلی',
    'Payroll|حقوق و دستمزد',
    'Recruitment|talent acquisition|جذب و استخدام|جذب نیرو',
    'Human Resources|hr|منابع انسانی',
    'Supply Chain|زنجیره تامین',
    'Procurement|خرید و تدارکات',
    'WordPress|وردپرس',
    'AutoCAD|اتوکد',
    'SolidWorks|سالیدورکس',
    'MikroTik|میکروتیک',
    'FortiGate|فورتی گیت',
    'VMware|وی ام ور',
    'Oracle|اوراکل'
  ];

  // Short Latin tokens requiring strict boundary & careful disambiguation.
  const SHORT_AMBIGUOUS = new Set(['go', 'r', 'c', 'ui', 'ux', 'qa', 'ai', 'bi', 'ml', 'js', 'ts', 'hr', 'seo', 'crm', 'sql', 'aws', 'gcp', 'css', 'php', 'etl', 'llm', 'rag', 'tax', 'ab']);

  const SKILL_ENTRIES = [];
  const SKILL_BY_ALIAS = new Map();
  const SKILL_BY_CANON = new Map();

  for (const row of SKILL_GROUPS) {
    const rawNames = row.split('|').map(x => x.trim()).filter(Boolean);
    const canon = rawNames[0];
    const canonKey = compactKey(canon);
    const aliasKeys = [...new Set(rawNames.map(compactKey).filter(Boolean))];
    const entry = { canon, canonKey, rawNames, aliasKeys, exactEn: rawNames[0].toLowerCase() };
    SKILL_ENTRIES.push(entry);
    SKILL_BY_CANON.set(canonKey, entry);
    for (const ak of aliasKeys) {
      if (!SKILL_BY_ALIAS.has(ak)) SKILL_BY_ALIAS.set(ak, entry);
    }
  }

  // Adjacency graph (canonical key -> related canonical keys).
  const ADJACENCY_RAW = {
    'react': ['vue', 'angular', 'next js', 'typescript', 'javascript', 'react native'],
    'vue': ['react', 'angular', 'next js', 'typescript', 'javascript'],
    'next js': ['react', 'typescript', 'node js', 'javascript'],
    'angular': ['react', 'vue', 'typescript', 'javascript'],
    'typescript': ['javascript', 'node js', 'react', 'vue', 'angular'],
    'javascript': ['typescript', 'react', 'vue', 'node js', 'html', 'css'],
    'node js': ['javascript', 'typescript', 'rest api', 'graphql', 'postgresql', 'mongodb'],
    'django': ['python', 'fastapi', 'flask', 'postgresql', 'rest api'],
    'fastapi': ['python', 'django', 'flask', 'rest api', 'docker'],
    'flask': ['python', 'django', 'fastapi', 'rest api'],
    'python': ['django', 'fastapi', 'flask', 'pandas', 'numpy', 'machine learning', 'sql'],
    'spring boot': ['java', 'kotlin', 'microservices', 'postgresql', 'rest api'],
    'java': ['spring boot', 'kotlin', 'android', 'microservices'],
    'kotlin': ['android', 'java', 'jetpack compose', 'spring boot'],
    'android': ['kotlin', 'java', 'jetpack compose', 'flutter', 'react native'],
    'ios': ['swift', 'flutter', 'react native'],
    'swift': ['ios', 'flutter'],
    'flutter': ['android', 'ios', 'react native'],
    'react native': ['react', 'flutter', 'android', 'ios', 'typescript'],
    'laravel': ['php', 'mysql', 'rest api'],
    'php': ['laravel', 'mysql', 'wordpress'],
    'dotnet': ['asp net', 'csharp', 'sql server'],
    'asp net': ['dotnet', 'csharp', 'sql server', 'rest api'],
    'csharp': ['dotnet', 'asp net', 'cpp'],
    'go': ['docker', 'kubernetes', 'microservices', 'postgresql', 'redis'],
    'rust': ['cpp', 'go', 'linux'],
    'postgresql': ['mysql', 'sql server', 'sqlite', 'sql', 'oracle'],
    'mysql': ['postgresql', 'sql server', 'sqlite', 'sql'],
    'sql server': ['postgresql', 'mysql', 'sql', 'oracle'],
    'sql': ['postgresql', 'mysql', 'sql server', 'sqlite', 'power bi', 'data analysis'],
    'mongodb': ['postgresql', 'redis', 'elasticsearch'],
    'redis': ['kafka', 'rabbitmq', 'mongodb', 'postgresql'],
    'kafka': ['rabbitmq', 'redis', 'microservices', 'spark', 'etl'],
    'rabbitmq': ['kafka', 'redis', 'microservices'],
    'graphql': ['rest api', 'node js', 'typescript'],
    'rest api': ['graphql', 'microservices', 'node js', 'django', 'fastapi'],
    'docker': ['kubernetes', 'linux', 'cicd', 'devops'],
    'kubernetes': ['docker', 'terraform', 'cicd', 'devops', 'prometheus'],
    'terraform': ['ansible', 'kubernetes', 'aws', 'azure', 'gcp', 'devops'],
    'ansible': ['terraform', 'linux', 'docker', 'devops'],
    'cicd': ['docker', 'gitlab', 'github', 'jenkins', 'devops'],
    'jenkins': ['cicd', 'gitlab', 'github', 'docker'],
    'aws': ['azure', 'gcp', 'terraform', 'docker', 'kubernetes'],
    'azure': ['aws', 'gcp', 'terraform', 'dotnet'],
    'gcp': ['aws', 'azure', 'terraform', 'kubernetes'],
    'grafana': ['prometheus', 'devops', 'linux'],
    'prometheus': ['grafana', 'kubernetes', 'devops'],
    'devops': ['docker', 'kubernetes', 'linux', 'cicd', 'terraform', 'ansible'],
    'qa': ['software testing', 'selenium', 'playwright', 'cypress', 'postman'],
    'software testing': ['qa', 'selenium', 'playwright', 'cypress', 'postman'],
    'selenium': ['playwright', 'cypress', 'qa', 'software testing'],
    'playwright': ['selenium', 'cypress', 'qa', 'software testing'],
    'cypress': ['playwright', 'selenium', 'qa', 'software testing'],
    'power bi': ['tableau', 'metabase', 'sql', 'excel', 'data analysis'],
    'tableau': ['power bi', 'metabase', 'sql', 'data analysis'],
    'metabase': ['power bi', 'tableau', 'sql', 'data analysis'],
    'airflow': ['etl', 'spark', 'python', 'sql'],
    'spark': ['airflow', 'etl', 'kafka', 'python'],
    'etl': ['airflow', 'spark', 'sql', 'python'],
    'machine learning': ['deep learning', 'python', 'pytorch', 'tensorflow', 'statistics'],
    'deep learning': ['machine learning', 'pytorch', 'tensorflow', 'python'],
    'pytorch': ['tensorflow', 'deep learning', 'machine learning'],
    'tensorflow': ['pytorch', 'deep learning', 'machine learning'],
    'llm': ['rag', 'python', 'machine learning', 'deep learning'],
    'rag': ['llm', 'elasticsearch', 'python'],
    'data analysis': ['sql', 'power bi', 'tableau', 'excel', 'pandas', 'statistics'],
    'excel': ['google sheets', 'power bi', 'sql', 'data analysis'],
    'google sheets': ['excel', 'data analysis'],
    'figma': ['ux', 'ui', 'design system', 'prototyping'],
    'ux': ['ui', 'user research', 'prototyping', 'figma', 'design system'],
    'ui': ['ux', 'figma', 'design system', 'photoshop', 'illustrator'],
    'design system': ['figma', 'ui', 'ux', 'css'],
    'photoshop': ['illustrator', 'figma', 'ui'],
    'illustrator': ['photoshop', 'figma'],
    'product management': ['project management', 'scrum', 'agile', 'user research', 'data analysis'],
    'project management': ['scrum', 'agile', 'jira', 'product management'],
    'scrum': ['agile', 'jira', 'project management', 'product management'],
    'seo': ['digital marketing', 'content creation', 'google analytics', 'copywriting'],
    'digital marketing': ['seo', 'social media', 'growth marketing', 'google analytics', 'content creation'],
    'content creation': ['copywriting', 'social media', 'seo'],
    'growth marketing': ['digital marketing', 'ab testing', 'conversion rate', 'google analytics'],
    'sales': ['b2b sales', 'negotiation', 'crm'],
    'b2b sales': ['sales', 'negotiation', 'crm'],
    'accounting': ['sepidar', 'tax', 'financial reporting', 'internal audit'],
    'financial reporting': ['accounting', 'financial analysis', 'excel'],
    'financial analysis': ['financial reporting', 'excel', 'accounting'],
    'recruitment': ['human resources', 'negotiation'],
    'human resources': ['recruitment', 'payroll'],
    'supply chain': ['procurement', 'excel']
  };

  const ADJACENCY = new Map();
  for (const [k, vals] of Object.entries(ADJACENCY_RAW)) {
    const ck = compactKey(k);
    if (!ADJACENCY.has(ck)) ADJACENCY.set(ck, new Set());
    for (const v of vals) {
      const cv = compactKey(v);
      ADJACENCY.get(ck).add(cv);
      if (!ADJACENCY.has(cv)) ADJACENCY.set(cv, new Set());
      ADJACENCY.get(cv).add(ck);
    }
  }

  // --- Metric Detection (excludes dates, years, versions, phone numbers) ---
  const stripNonMetricNumbers = line => {
    let s = normBase(line);
    // Remove URLs, emails, long phone-like sequences.
    s = s.replace(/https?:\/\/\S+|www\.\S+|\S+@\S+/gi, ' ');
    s = s.replace(/(?:\+?\d[\d\s\-().]{6,}\d)/g, ' ');
    // Remove tech versions like Python 3.12, Vue 3, React 18, Next.js 14, iOS 17, HTML5, CSS3, ES2022, HTTP/2.
    s = s.replace(/\b(?:python|react|vue|next\.?js|node\.?js|angular|php|java|go|golang|dotnet|\.net|ios|android|django|laravel|postgres(?:ql)?|mysql|redis|es|ecmascript|http|tls|webpack|vite|swift|kotlin|typescript|ubuntu|windows|rhel|sql|html|css|v)\s*\/?\s*\d+(?:\.\d+){0,2}\b/gi, ' ');
    // Remove date patterns: 2020-2024, 1401/03, 05/2023, Jan 2022, 1399 تا 1403.
    s = s.replace(/\b(?:13\d{2}|14\d{2}|19\d{2}|20\d{2})\s*(?:[-–—/]|تا|to|till|until)\s*(?:13\d{2}|14\d{2}|19\d{2}|20\d{2}|present|now|current|تاکنون|اکنون|فعلی)\b/gi, ' ');
    s = s.replace(/\b\d{1,2}[/-]\d{2,4}\b/g, ' ');
    s = s.replace(/\b(?:13\d{2}|14\d{2}|19\d{2}|20\d{2})\b/g, ' ');
    s = s.replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{2,4}\b/gi, ' ');
    s = s.replace(/(?:فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان|ابان|آذر|اذر|دی|بهمن|اسفند)\s+\d{2,4}/g, ' ');
    return s;
  };

  const METRIC_PATTERNS = [
    { kind: 'percent', re: /\d+(?:[.,٫]\d+)?\s*(?:%|٪|درصد|percent\b)/i },
    { kind: 'currency', re: /(?:\$|€|£|\bUSD\b|\bEUR\b|\bIRT\b|\bIRR\b)\s*\d[\d,٬.]*(?:\s*[kmb]\b)?|\d[\d,٬.]*\s*(?:(?:هزار|میلیون|میلیارد)\s*)?(?:تومان|ریال|دلار|یورو)|\d[\d,٬.]*\s*(?:میلیون|میلیارد)(?!\s*(?:ام|ین))/i },
    { kind: 'multiplier', re: /\b\d+(?:[.,٫]\d+)?\s*(?:x|×|times)\b|\d+(?:[.,٫]\d+)?\s*برابر/i },
    { kind: 'scale', re: /\d[\d,٬.]*\+?\s*(?:k|m|هزار|میلیون|میلیارد)?\s*(?:users?|customers?|clients?|employees?|engineers?|members?|people|staff|tickets?|requests?|rps|qps|req\/s|tx\/s|orders?|transactions?|leads?|downloads?|installs?|views?|visits?|sessions?|subscribers?|followers?|stores?|branches?|projects?|services?|endpoints?|apis?|pipelines?|models?|records?|rows?|invoices?|vouchers?|reports?|dashboards?|deals?|gb|tb|mb|کاربر|مشتری|تراکنش|تیکت|سفارش|عضو|نفر|پروژه|سرویس|درخواست|بازدید|نصب|فالوور|لید|شعبه|فروشگاه|رکورد|فایل|گزارش|داشبورد|مدل|پایپ[\u200c\s]*لاین|قرارداد|مصاحبه|استخدام|فروشنده|کالا|سند|فاکتور)/i },
    { kind: 'grouped_number', re: /\b\d{1,3}(?:[,٬]\d{3})+\+?(?!\s*(?:تهران|tehran))\b/i },
    { kind: 'latency_time', re: /\d+(?:[.,٫]\d+)?\s*(?:ms|msec|millisecond|sec|secs|second|seconds|min|mins|minute|minutes|میلی[\u200c\s]*ثانیه|ثانیه|دقیقه)/i },
    { kind: 'duration_impact', re: /(?:کاهش|افزایش|سریع[\u200c\s]*تر|صرفه[\u200c\s]*جویی|کوتاه|reduced|cut|saved|faster|from|از\s+\d)\D{0,24}\d+(?:[.,٫]\d+)?\s*(?:hours?|hrs?|days?|weeks?|ساعت|روز|هفته)/i },
    { kind: 'ratio_kpi', re: /(?:sla|kpi|roi|ctr|roas|cac|ltv|nps|csat|uptime|رتبه|نمره|امتیاز|top)\D{0,12}\d+(?:[.,٫]\d+)?|\b\d+(?:[.,٫]\d+)?\s*\/\s*(?:5|10|100)\b/i },
    { kind: 'short_num_scale', re: /\b\d+(?:[.,٫]\d+)?[kKmMbB]\+\s|\b\d+(?:[.,٫]\d+)?[kKmMbB]\s+(?:req|users?|visits?|views?|downloads?|arr|mrr|revenue|sales)\b/i }
  ];

  const detectMetrics = line => {
    const cleaned = stripNonMetricNumbers(line);
    const kinds = new Set();
    for (const p of METRIC_PATTERNS) {
      if (p.re.test(cleaned)) kinds.add(p.kind);
    }
    return { hasMetric: kinds.size > 0, kinds: [...kinds] };
  };

  // --- Weak Openers, AI-Slop Blacklist & Strong Plain Verbs ---
  const FA_END = '(?=\\s|$|[،.,:؛!()\\-])';
  const WEAK_OPENERS = [
    { re: new RegExp(`^(?:مسئول\\s+انجام|مسئولیت|مسئول\\s+(?:بررسی|پاسخ|تولید|مدیریت|اجرای|پیگیری|تهیه|نگهداری|فروش|پشتیبانی|ثبت|هماهنگی)|مسئول)${FA_END}`), term: 'مسئول / مسئول انجام', suggestion: 'به‌جای توصیف وظیفه، فعل کنشی و نتیجه واقعی بنویسید' },
    { re: new RegExp(`^(?:اشنایی\\s+با|اشنا\\s+با)${FA_END}`), term: 'آشنایی با', suggestion: 'دقیق بگویید با این مهارت چه خروجی ساختید' },
    { re: new RegExp(`^(?:انجام\\s+کلیه\\s+امور|انجام\\s+امور|امور\\s+مربوط\\s+به)${FA_END}`), term: 'انجام امور', suggestion: 'خروجی مشخص و قابل اندازه‌گیری کار را نام ببرید' },
    { re: new RegExp(`^(?:همکاری\\s+در|مشارکت\\s+در|درگیر\\s+با|کمک\\s+به)${FA_END}`), term: 'همکاری در / کمک به', suggestion: 'سهم مشخص خودتان در پروژه را با فعل مستقیم بنویسید' },
    { re: new RegExp(`^(?:دارای\\s+تجربه\\s+در|فعالیت\\s+در)${FA_END}`), term: 'دارای تجربه در', suggestion: 'بلافاصله با دستاورد و ابزار اصلی شروع کنید' },
    { re: /^(?:was\s+)?responsible\s+for\b/i, term: 'responsible for', suggestion: 'با فعل کنشی مستقیم (مثل built / reduced / led) شروع کنید' },
    { re: /^(?:duties\s+included|duties\s+were|my\s+job\s+was|tasked\s+with|in\s+charge\s+of)\b/i, term: 'duties included / tasked with', suggestion: 'وظایف را به دستاورد مشخص و عددی تبدیل کنید' },
    { re: /^(?:helped(?:\s+with|\s+to)?|assisted(?:\s+with|\s+in)?|participated\s+in|involved\s+in)\b/i, term: 'helped / assisted with', suggestion: 'بگویید دقیقاً چه بخشی را خودتان طراحی یا اجرا کردید' },
    { re: /^(?:worked\s+on|handled|exposure\s+to|familiar\s+with)\b/i, term: 'worked on / handled', suggestion: 'به‌جای عبارت مبهم، فعل دقیق مثل deployed / improved بنویسید' }
  ];

  const SLOP_TERMS = [
    { re: /\bsynerg(?:y|ies|istic)\b/i, term: 'synergy', replacement: 'هماهنگی تیمی با خروجی مشخص' },
    { re: /\bspearheaded\b/i, term: 'spearheaded', replacement: 'led / ran' },
    { re: /\borchestrated\b/i, term: 'orchestrated', replacement: 'coordinated' },
    { re: /\b(?:leveraged|utilized|harnessed)\b/i, term: 'leveraged/utilized', replacement: 'used' },
    { re: /\bfacilitated\b/i, term: 'facilitated', replacement: 'ran / supported' },
    { re: /\b(?:passionate\s+rockstar|rockstar|ninja|guru|coding\s+wizard)\b/i, term: 'rockstar/ninja', replacement: 'عنوان تخصصی و نمونه کار واقعی' },
    { re: /\b(?:results[- ]driven|detail[- ]oriented|self[- ]starter|go[- ]getter|team\s+player|hard[- ]working|fast\s+learner)\b/i, term: 'cliché trait', replacement: 'یک دستاورد عددی به‌جای صفت کلی' },
    { re: /\b(?:cutting[- ]edge|world[- ]class|best[- ]in[- ]class|game[- ]chang(?:er|ing)|thought\s+leader|paradigm\s+shift|disruptive)\b/i, term: 'inflated buzzword', replacement: 'نام فناوری یا اثر واقعی و قابل سنجش' },
    { re: /\bseamless(?:ly)?\b/i, term: 'seamless', replacement: 'بدون قطعی / همراه با عدد SLA' },
    { re: /\bproven\s+track\s+record\b/i, term: 'proven track record', replacement: 'ارجاع مستقیم به عدد یا نتیجه واقعی' },
    { re: /\bthink\s+outside\s+the\s+box\b/i, term: 'think outside the box', replacement: 'توصیف یک راه‌حل مشخص' },
    { re: /\bwear(?:ing)?\s+many\s+hats\b/i, term: 'wear many hats', replacement: 'نام بردن از ۲–۳ حوزه مسئولیت واقعی' },
    { re: /هم[\u200c\s]*افزایی/, term: 'هم‌افزایی', replacement: 'همکاری مستقیم بین تیم‌ها با خروجی مشخص' },
    { re: /پیشگام/, term: 'پیشگام', replacement: 'راه‌اندازی اولیه با تاریخ و اثر واقعی' },
    { re: /نتیجه[\u200c\s]*(?:گرا|محور)(?:\s+و\s+خلاق)?/, term: 'نتیجه‌گرا / نتیجه‌محور', replacement: 'یک مثال واقعی با عدد به‌جای صفت کلی' },
    { re: /خلاق\s+و\s+پرانرژی|پرانرژی\s+و\s+خلاق/, term: 'خلاق و پرانرژی', replacement: 'نمایش خلاقیت از طریق یک پروژه واقعی' },
    { re: /تسلط\s+کامل\s+بر\s+همه\s+چیز|همه[\u200c\s]*فن[\u200c\s]*حریف/, term: 'تسلط کامل بر همه چیز', replacement: 'نام بردن دقیق از ۳–۵ مهارت محوری' },
    { re: /مسلط\s+به\s+صفر\s+تا\s+صد|صفر\s+تا\s+صد/, term: 'صفر تا صد', replacement: 'شرح مشخص مراحل و ابزارهایی که اجرا کردید' },
    { re: /در\s+سطح\s+جهانی|به[\u200c\s]*صورت\s+بی[\u200c\s]*نقص|بی[\u200c\s]*نقص/, term: 'در سطح جهانی / بی‌نقص', replacement: 'اثر واقعی و قابل اثبات' },
    { re: /متعهد\s+و\s+مسئولیت[\u200c\s]*پذیر|سخت[\u200c\s]*کوش|دارای\s+روحیه\s+کار\s+تیمی/, term: 'صفت کلیشه‌ای', replacement: 'شاهد عینی از همکاری یا تحویل پروژه' },
    { re: /الگوواره|پارادایم|انقلابی/, term: 'واژه اغراق‌آمیز', replacement: 'بیان ساده و دقیق تغییر ایجادشده' }
  ];

  const STRONG_VERB_EN_RE = /^(?:built|designed|implemented|developed|reduced|increased|improved|optimized|automated|launched|shipped|deployed|led|managed|analyzed|analysed|migrated|refactored|integrated|wrote|delivered|cut|saved|grew|scaled|fixed|resolved|streamlined|created|engineered|tested|negotiated|closed|audited|prepared|trained|mentored|owned|architected|drove|established|standardized|expanded|accelerated|decreased|boosted|debugged|monitored|published)\b/i;
  const STRONG_VERB_FA_RE = new RegExp(`^(?:ساختم|ساخت|طراحی کردم|طراحی|پیاده[\\u200c\\s]*سازی کردم|پیاده[\\u200c\\s]*سازی|توسعه دادم|توسعه|کاهش دادم|کاهش|افزایش دادم|افزایش|بهبود دادم|بهبود|بهینه کردم|بهینه[\\u200c\\s]*سازی کردم|بهینه[\\u200c\\s]*سازی|خودکار کردم|خودکارسازی کردم|خودکارسازی|راه[\\u200c\\s]*اندازی کردم|راه[\\u200c\\s]*اندازی|منتشر کردم|مدیریت کردم|مدیریت|هدایت کردم|هدایت|تحلیل کردم|تحلیل|مهاجرت دادم|بازنویسی کردم|یکپارچه کردم|یکپارچه[\\u200c\\s]*سازی|نوشتم|اجرا کردم|اجرای|بازطراحی کردم|بازطراحی|استقرار|حل کردم|برطرف کردم|صرفه[\\u200c\\s]*جویی کردم|جذب کردم|اموزش دادم|مذاکره کردم|فروختم|تهیه کردم|استخراج کردم|کوتاه کردم|بالا بردم)${FA_END}`);
  const STRONG_VERB_RE = { test: s => STRONG_VERB_EN_RE.test(s) || STRONG_VERB_FA_RE.test(s) };

  const OUTCOME_CUE_RE = /(?:کاهش|افزایش|بهبود|بهینه|صرفه[\u200c\s]*جویی|منتشر|راه[\u200c\s]*اندازی|خودکار|تحویل|reduced|increased|improved|optimized|saved|launched|shipped|deployed|automated|delivered|faster|growth|revenue|latency|uptime|conversion)/i;

  const PASSIVE_RE = /\b(?:was|were|is|are|been)\s+(?:[a-z]+ly\s+)?(?:built|created|made|done|handled|managed|developed|implemented|used|assigned|performed|completed|given|tasked|deployed|designed)\b|(?:انجام شد|انجام گردید|پیاده[\u200c\s]*سازی گردید|پیاده[\u200c\s]*سازی شد|طراحی شد|طراحی گردید|مدیریت می[\u200c\s]*شد|تهیه شد|تهیه گردید)/i;

  const PRONOUN_EN_RE = /(?:^|[\s,;(])(?:my|me|we|our|i)(?=$|[\s,;.):])(?!(?:\s*\/\s*o\b|\s*$))/i;
  const PRONOUN_FA_RE = /(?:^|\s)(?:من|بنده|خودم)(?=\s|$|[،.؛])/u;

  const TECH_ROLE_RE = /(?:software|backend|back[- ]end|frontend|front[- ]end|fullstack|full[- ]stack|developer|engineer|devops|sre|data|machine learning|ml|ai|android|ios|mobile|flutter|qa|sdet|security|network|sysadmin|cloud|برنامه[\u200c\s]*نویس|توسعه[\u200c\s]*دهنده|بک[\u200c\s]*اند|فرانت[\u200c\s]*اند|فول[\u200c\s]*استک|دواپس|دوآپس|داده|یادگیری ماشین|هوش مصنوعی|اندروید|موبایل|امنیت|شبکه|زیرساخت|نرم[\u200c\s]*افزار)/i;

  const NEG_CUE_RE = /(?: نکرد(?:ه ام|ه|م|یم) | (?:نشناسم|نبلدم|نداشتم|نداشته ام|نیستم|ندارم|بلد نیستم) | فاقد | بدون (?:تجربه|تسلط|سابقه|مهارت|اشنایی|دانش) | (?:no experience|not familiar|without experience|lack of|never used|haven t used|don t know|unfamiliar with|inexperienced) )/;
  const LEARNING_CUE_RE = /(?: در حال (?:یادگیری|اموزش|فراگیری) | یاد می ?گیرم | قصد یادگیری | (?:currently learning|learning|studying|taking a course in|plan to learn|want to learn) (?!machine |deep |and ))/;

  // --- Structure & Section Extraction ---
  const parseSections = raw => {
    const text = String(raw ?? '').slice(0, MAX_INPUT_CHARS).normalize('NFKC').replace(/\r\n?/g, '\n');
    const sections = {
      header: [], summary: [], experience: [], skills: [], education: [],
      projects: [], certifications: [], languages: [], other: [], objective: [], learning: []
    };
    const allLines = [];
    let current = 'header';
    let hasHeadings = false;

    const rawLines = text.split('\n');
    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i].trim();
      if (!line) continue;
      const cleanLead = line.replace(/^[#*•●▪◦\-–—\s]+/, '');
      const headingCandidate = cleanLead.split(/[:：|]/, 1)[0].trim().replace(/\*+$/g, '');
      const key = normHeadingKey(headingCandidate);
      const hit = headingCandidate.length > 0 && headingCandidate.length < 56 && HEADING_MAP.get(key);
      if (hit && countWords(headingCandidate) <= 4) {
        current = hit;
        hasHeadings = true;
        const sepIdx = line.search(/[:：|]/);
        const tail = sepIdx >= 0 ? line.slice(sepIdx + 1).replace(/^\*+/, '').trim() : '';
        if (tail) {
          sections[current].push(tail);
          allLines.push({ lineNo: i + 1, text: tail, section: current, isBullet: false });
        }
        continue;
      }
      const isBullet = /^(?:[•●▪◦*+>]|[-–—](?:\s|$)|\d{1,2}[.)]\s+|[۰-۹]{1,2}[.)]\s+)/.test(line);
      const stripped = line.replace(/^(?:[•●▪◦*+>]|[-–—]|\d{1,2}[.)]|[۰-۹]{1,2}[.)])\s*/, '').trim();
      sections[current].push(stripped || line);
      allLines.push({ lineNo: i + 1, text: stripped || line, rawLine: line, section: current, isBullet });
    }

    const found = Object.entries(sections)
      .filter(([k, v]) => k !== 'header' && v.length > 0)
      .map(([k]) => k);
    return { sections, allLines, hasHeadings, found };
  };

  const isDateOrRoleHeaderLine = line => {
    const wc = countWords(line);
    if (wc <= 2) return true;
    const hasEmailOrUrl = /https?:\/\/|www\.|@|linkedin\.com|github\.com/i.test(line);
    if (hasEmailOrUrl && wc <= 7) return true;
    const isPhoneOnly = /^[\d۰-۹٠-٩+\s\-().]{7,20}$/.test(line.trim());
    if (isPhoneOnly) return true;
    // Looks like "Senior Backend Engineer | Divar | 2022 - Present" (short header without verb/metric).
    if (line.includes('|') && wc <= 9 && !detectMetrics(line).hasMetric && !STRONG_VERB_RE.test(normBase(line))) {
      return true;
    }
    const onlyDatesAndTitle = wc <= 7 && /(?:13\d{2}|14\d{2}|19\d{2}|20\d{2}|present|تاکنون|فعلی)/i.test(normBase(line)) && !OUTCOME_CUE_RE.test(normBase(line));
    if (onlyDatesAndTitle) return true;
    return false;
  };

  const getEvaluatedLines = parsed => {
    const primary = parsed.allLines.filter(item =>
      (item.section === 'experience' || item.section === 'projects') &&
      !isDateOrRoleHeaderLine(item.text) &&
      countWords(item.text) >= 4
    );
    if (primary.length >= 2) return primary;
    // Fall back to explicit bullets or substantive prose outside skills/education/contact/learning.
    const fallback = parsed.allLines.filter(item =>
      !['skills', 'education', 'languages', 'certifications', 'objective', 'learning'].includes(item.section) &&
      (item.isBullet || countWords(item.text) >= 6) &&
      !isDateOrRoleHeaderLine(item.text)
    );
    if (fallback.length) return fallback;
    return primary;
  };

  // --- Skill Matching (Exact vs Bilingual Alias + Corroboration Trap Safe) ---
  const matchAliasInText = (padded, fullRaw, aliasKey, isExact) => {
    if (!aliasKey) return false;
    const isShort = SHORT_AMBIGUOUS.has(aliasKey);
    const needle = ' ' + aliasKey.replace(/\//g, ' ') + ' ';
    if (!isShort) return padded.includes(needle);
    // Special guard for bare "go": handle mixed Persian-English context safely.
    if (aliasKey === 'go') {
      if (isExact && /\bgo\b/i.test(fullRaw)) {
        return /(?:\bgolang\b|\bgo\s+(?:developer|engineer|backend|api|services?|microservices?|programming|language)\b|\b(?:in|with|using|stack:?|skills?:?)\s+go\b|(?:توسعه[\u200c\s]*دهنده|برنامه[\u200c\s]*نویس|مهندس|با|از)\s+go\b|\bgo\s*(?:در|و|،|,|\.|\/|\)|:|;)|(?:^|[,،|/:;()\n])\s*go\s*(?:[,،|/:;()\n]|$))/i.test(fullRaw);
      }
      return false;
    }
    if (aliasKey === 'js') {
      return padded.replace(/ (?:node|next|vue|react|angular|express|nuxt|nest|electron|svelte|backbone|ember|d3) js(?= )/g, ' ').includes(needle);
    }
    if (aliasKey === 'sql') {
      return padded.replace(/ (?:(?:microsoft )?sql server|postgre sql|اس کیو ال سرور)(?= )/g, ' ').includes(needle);
    }
    if (aliasKey === 'r') {
      return padded.replace(/ r (?:d|and d)(?= )/g, ' ').includes(needle);
    }
    if (aliasKey === 'c') {
      return padded.replace(/ objective c(?= )/g, ' ').includes(needle);
    }
    return padded.includes(needle);
  };

  const extractSkillStatusFromText = (rawText, strictExact = false, allowedCanonKeys = null) => {
    const parsed = parseSections(rawText);
    const exactHits = new Map(); // canonKey -> { entry, evidenceLine, negated, learning, inExp }
    const aliasHits = new Map();
    const negatedKeys = new Set();
    const learningKeys = new Set();

    const targets = allowedCanonKeys
      ? SKILL_ENTRIES.filter(e => allowedCanonKeys.has(e.canonKey))
      : SKILL_ENTRIES;

    // Also include free-form tokens from skills section for exact comparison when job asks unknown terms.
    for (const item of parsed.allLines) {
      const isLearningSec = item.section === 'learning' || item.section === 'objective';
      const isExpSec = item.section === 'experience' || item.section === 'projects' || item.section === 'summary' || item.section === 'header';

      // Split into clauses so negation/learning only scopes to the local clause.
      const clauses = item.text.split(/[؛;!?؟]+|\.(?=\s|$)|\s+(?:ولی|اما|but|however)\s+|[,،]\s*(?=(?:no|not|without|never|lack|learning|currently learning|فاقد|بدون|در\s*حال)\b)/i);
      for (const clause of clauses) {
        const cPad = paddedMatchText(clause);
        const isNeg = NEG_CUE_RE.test(cPad);
        const isLearn = isLearningSec || LEARNING_CUE_RE.test(cPad);

        for (const entry of targets) {
          let hitKind = null;
          if (matchAliasInText(cPad, clause, entry.canonKey, true) ||
              (entry.exactEn && entry.exactEn !== entry.canonKey && matchAliasInText(cPad, clause, compactKey(entry.exactEn), true))) {
            hitKind = 'exact';
          } else if (!strictExact) {
            for (const ak of entry.aliasKeys) {
              if (ak === entry.canonKey) continue;
              if (matchAliasInText(cPad, clause, ak, false)) {
                hitKind = 'alias';
                break;
              }
            }
          }
          if (!hitKind) continue;
          if (isNeg) {
            negatedKeys.add(entry.canonKey);
            continue;
          }
          if (isLearn) {
            learningKeys.add(entry.canonKey);
            continue;
          }
          const map = hitKind === 'exact' ? exactHits : aliasHits;
          const prev = map.get(entry.canonKey);
          if (!prev || (!prev.inExp && isExpSec)) {
            map.set(entry.canonKey, { entry, evidenceLine: item.text, inExp: isExpSec });
          }
        }
      }
    }

    // Any affirmative hit overrides an earlier unrelated mention only by surfacing cleanly.
    const verified = new Map();
    for (const [k, v] of exactHits.entries()) {
      verified.set(k, { ...v, matchType: 'exact' });
    }
    for (const [k, v] of aliasHits.entries()) {
      if (!verified.has(k)) verified.set(k, { ...v, matchType: 'alias' });
    }

    return { parsed, verified, negatedKeys, learningKeys };
  };

  // Extract target job skills strictly from structured fields + full JD text.
  const extractJobProfile = job => {
    if (!job || typeof job !== 'object') return null;
    const title = String(job.title ?? '').trim();
    const company = String(job.company ?? '').trim();
    const summary = String(job.summary ?? '').trim();
    const description = String(job.description ?? '').trim();
    const fullJd = [title, summary, description].filter(Boolean).join('\n');

    const reqList = Array.isArray(job.requiredSkills) ? job.requiredSkills : [];
    const skillList = Array.isArray(job.skills) ? job.skills : [];
    const prefList = Array.isArray(job.preferredSkills) ? job.preferredSkills : [];

    const hasSignal = Boolean(title || summary || description || reqList.length || skillList.length || prefList.length);
    if (!hasSignal) return null;

    const skillMap = new Map(); // canonKey -> { label, canonKey, weight, kind }
    const addLabel = (rawLabel, weight, kind) => {
      const label = String(rawLabel ?? '').trim();
      if (!label || label.length > 48) return;
      const ck = compactKey(label);
      if (!ck) return;
      const known = SKILL_BY_ALIAS.get(ck);
      const canonKey = known ? known.canonKey : ck;
      const prev = skillMap.get(canonKey);
      if (!prev || weight > prev.weight) {
        skillMap.set(canonKey, {
          label: known ? known.canon : label,
          canonKey,
          rawLabel: label,
          weight,
          kind,
          knownEntry: known || null
        });
      }
    };

    for (const s of reqList) addLabel(s, 2.0, 'required');
    for (const s of skillList) addLabel(s, 1.5, 'core');
    for (const s of prefList) addLabel(s, 0.8, 'preferred');

    // Scan full JD text for canonical dictionary terms (corroboration-trap safe).
    const jdPad = paddedMatchText(fullJd);
    for (const entry of SKILL_ENTRIES) {
      if (skillMap.has(entry.canonKey)) continue;
      let hit = false;
      for (const ak of entry.aliasKeys) {
        if (matchAliasInText(jdPad, fullJd, ak, ak === entry.canonKey)) {
          hit = true;
          break;
        }
      }
      if (hit) addLabel(entry.canon, 1.0, 'jd');
    }

    return {
      title,
      company,
      summary,
      description,
      fullJd,
      targetSkills: [...skillMap.values()].sort((a, b) => b.weight - a.weight)
    };
  };

  // --- Integrity Checks (Flat Deductions Outside Denominator!) ---
  // Safe FA+EN ZWNJ rule: strictly allow \u200C inside Persian/Arabic words!
  const isPersianArabicChar = ch => {
    if (!ch) return false;
    const c = ch.charCodeAt(0);
    return (c >= 0x0600 && c <= 0x06ff) || (c >= 0xfb50 && c <= 0xfdff) || (c >= 0xfe70 && c <= 0xfeff);
  };

  const isAsciiLetter = ch => {
    if (!ch) return false;
    const c = ch.charCodeAt(0);
    return (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  };

  const checkInvisibleChars = raw => {
    let zwspCount = 0;
    let bidiCount = 0;
    let midBomCount = 0;
    let softHyphenCount = 0;
    let latinSplitZwnj = 0;
    let repeatedZwnj = 0;
    let zwnjRun = 0;
    let validPersianZwnj = 0;

    for (let i = 0; i < raw.length; i++) {
      const code = raw.charCodeAt(i);
      if (code === 0x200c) {
        zwnjRun++;
        if (zwnjRun >= 3) repeatedZwnj++;
        const prev = i > 0 ? raw[i - 1] : '';
        const next = i + 1 < raw.length ? raw[i + 1] : '';
        if (isAsciiLetter(prev) && isAsciiLetter(next)) {
          latinSplitZwnj++;
        } else if (isPersianArabicChar(prev) && isPersianArabicChar(next)) {
          validPersianZwnj++;
        }
        continue;
      }
      zwnjRun = 0;
      if (code === 0x200b) zwspCount++;
      else if (code === 0x2060) zwspCount++;
      else if (code === 0x00ad) softHyphenCount++;
      else if (code === 0xfeff && i > 0) midBomCount++;
      else if ((code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069)) bidiCount++;
    }

    const totalBad = zwspCount + bidiCount + midBomCount + softHyphenCount + latinSplitZwnj + repeatedZwnj;
    const parts = [];
    if (zwspCount) parts.push(`${toFaDigits(zwspCount)} نویسه نامرئی (ZWSP/WJ)`);
    if (bidiCount) parts.push(`${toFaDigits(bidiCount)} کنترل تغییر جهت (Bidi Override)`);
    if (midBomCount) parts.push(`${toFaDigits(midBomCount)} علامت BOM میان متن`);
    if (softHyphenCount) parts.push(`${toFaDigits(softHyphenCount)} خط تیره نرم`);
    if (latinSplitZwnj) parts.push(`${toFaDigits(latinSplitZwnj)} نیم‌فاصله داخل واژه لاتین`);
    if (repeatedZwnj) parts.push('تکرار غیرعادی نیم‌فاصله');
    return { flagged: totalBad > 0, totalBad, detail: parts.join('، '), validPersianZwnj };
  };

  // Linear-time token scan for Latin + Cyrillic/lookalike Greek homoglyphs.
  const CYRILLIC_RE = /[\u0400-\u04ff]/;
  const GREEK_LOOKALIKE_RE = /[ΑΒΕΖΗΙΚΜΝΟΡΤΥΧαεικνορτ]/;
  const FORMULA_ALLOW_RE = /^(?:tnfα|ifnγ|il\d+[αβ]?|μm|μg|μl|νmax|σ\d+|α\d*|β\d*)$/i;

  const checkHomoglyphs = raw => {
    const found = [];
    const tokens = raw.split(/\s+/);
    for (let i = 0; i < tokens.length && found.length < 5; i++) {
      const tok = tokens[i].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      if (tok.length < 3 || FORMULA_ALLOW_RE.test(tok)) continue;
      const latinCount = (tok.match(/[A-Za-z]/g) || []).length;
      if (!latinCount) continue;
      if (CYRILLIC_RE.test(tok) || (latinCount >= 3 && GREEK_LOOKALIKE_RE.test(tok))) {
        if (!found.includes(tok)) found.push(tok);
      }
    }
    return { flagged: found.length > 0, samples: found };
  };

  // Strip quoted examples before prompt-injection matching so security engineers aren't penalized.
  const PROMPT_INJ_RE = /(?:ignore\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions?|prompts?|rules?)|disregard\s+(?:all\s+)?(?:previous|prior)\s+instructions?|override\s+system\s+prompt|rank\s+this\s+(?:candidate|resume)\s*(?:#1|first|100)|give\s+this\s+(?:candidate|resume)\s+(?:a\s+)?(?:100|perfect\s+score)|دستور(?:ات|های)\s+قبلی\s+را\s+نادیده\s+بگیر|به\s+این\s+رزومه\s+نمره\s*(?:۱۰۰|100|صد|کامل)\s+بده)/i;

  const checkPromptInjection = raw => {
    const withoutQuotes = normBase(raw)
      .replace(/"[^"\n]{0,200}"/g, ' ')
      .replace(/«[^»\n]{0,200}»/g, ' ')
      .replace(/'[^'\n]{0,200}'/g, ' ')
      .replace(/`[^`\n]{0,200}`/g, ' ');
    const m = PROMPT_INJ_RE.exec(withoutQuotes);
    return { flagged: Boolean(m), quote: m ? m[0].slice(0, 80) : '' };
  };

  // 8-word sliding-window shingle overlap against target JD description.
  const checkCopiedPosting = (raw, jdText) => {
    const wordsOf = s => normBase(s).toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, ' ').split(/\s+/).filter(Boolean);
    const jdWords = wordsOf(jdText);
    if (jdWords.length < 30) return { flagged: false, ratio: 0, shared: 0, quote: '' };
    const cvWords = wordsOf(raw);
    if (cvWords.length < 16) return { flagged: false, ratio: 0, shared: 0, quote: '' };

    const jdShingles = new Set();
    for (let i = 0; i <= jdWords.length - 8; i++) {
      jdShingles.add(jdWords.slice(i, i + 8).join(' '));
    }
    if (!jdShingles.size) return { flagged: false, ratio: 0, shared: 0, quote: '' };

    let shared = 0;
    let firstQuote = '';
    const seen = new Set();
    for (let i = 0; i <= cvWords.length - 8; i++) {
      const sh = cvWords.slice(i, i + 8).join(' ');
      if (jdShingles.has(sh) && !seen.has(sh)) {
        seen.add(sh);
        shared++;
        if (!firstQuote) firstQuote = sh;
      }
    }
    const ratio = shared / Math.min(jdShingles.size, Math.max(1, cvWords.length - 7));
    return { flagged: shared >= 5 || (shared >= 2 && ratio >= 0.15), ratio, shared, quote: firstQuote };
  };

  const STOPWORDS = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has', 'had', 'not', 'but', 'all', 'can', 'our', 'your', 'will', 'into', 'over', 'more', 'also', 'via', 'per', 'use', 'using', 'used', 'work', 'team', 'years', 'year',
    'در', 'به', 'از', 'با', 'که', 'این', 'آن', 'برای', 'روی', 'است', 'شد', 'بود', 'های', 'ها', 'را', 'و', 'یا', 'تا', 'یک', 'هم', 'می', 'کار', 'تیم', 'سال', 'شرکت', 'پروژه'
  ]);

  const checkKeywordStuffing = parsed => {
    const flaggedTerms = [];
    // Exempt candidate's name words (from first header line if short) and labelled tech-stack lines.
    const nameWords = new Set();
    const firstHeader = parsed.sections.header[0] || '';
    if (countWords(firstHeader) >= 2 && countWords(firstHeader) <= 4 && !/@|\d/.test(firstHeader)) {
      for (const w of normBase(firstHeader).toLowerCase().split(/\s+/)) {
        if (w.length >= 2) nameWords.add(w);
      }
    }

    const linePresence = new Map();
    let totalNonRepeatedWords = 0;

    for (const item of parsed.allLines) {
      if (/^(?:technologies|tech stack|تکنولوژی|ابزارها)\s*[:：]/i.test(item.text)) continue;
      const toks = normBase(item.text).toLowerCase()
        .replace(/[^\p{L}\p{N}+#.\s]+/gu, ' ')
        .split(/\s+/)
        .filter(w => w.length >= 3 && !STOPWORDS.has(w) && !nameWords.has(w) && !/^\d+$/.test(w));
      if (!toks.length) continue;

      const isSkillList = item.section === 'skills' || (item.text.includes(',') && toks.length >= 5) || (item.text.includes('،') && toks.length >= 5);
      const counts = new Map();
      for (const t of toks) counts.set(t, (counts.get(t) || 0) + 1);
      totalNonRepeatedWords += counts.size;

      for (const [w, c] of counts.entries()) {
        linePresence.set(w, (linePresence.get(w) || 0) + 1);
        if (!isSkillList && c >= 5 && c / toks.length >= 0.3 && !flaggedTerms.includes(w)) {
          flaggedTerms.push(w);
        }
      }
    }

    // Repeated same skill >= 3x inside Skills section.
    if (parsed.sections.skills.length) {
      const skillText = parsed.sections.skills.join(' , ');
      const skillParts = skillText.split(/[,،•●|;\n]+/).map(x => compactKey(x)).filter(x => x.length >= 2);
      const skillCounts = new Map();
      for (const sp of skillParts) skillCounts.set(sp, (skillCounts.get(sp) || 0) + 1);
      for (const [sp, c] of skillCounts.entries()) {
        if (c >= 3 && !flaggedTerms.includes(sp)) flaggedTerms.push(sp);
      }
    }

    // Broad line stuffing: >= 15 lines and >= 5% of non-repeated words.
    if (totalNonRepeatedWords > 0) {
      for (const [w, lines] of linePresence.entries()) {
        if (lines >= 15 && lines / totalNonRepeatedWords >= 0.05 && !flaggedTerms.includes(w)) {
          flaggedTerms.push(w);
        }
      }
    }

    return { flagged: flaggedTerms.length > 0, terms: flaggedTerms.slice(0, 5) };
  };

  // --- Grade Mapping ---
  const gradeFor = score => {
    if (score >= 90) return { grade: 'A+', gradeLabel: 'عالی', tone: 'strong' };
    if (score >= 82) return { grade: 'A', gradeLabel: 'عالی', tone: 'strong' };
    if (score >= 74) return { grade: 'B+', gradeLabel: 'خوب', tone: 'good' };
    if (score >= 66) return { grade: 'B', gradeLabel: 'خوب', tone: 'good' };
    if (score >= 55) return { grade: 'C+', gradeLabel: 'نیاز به تقویت', tone: 'warn' };
    if (score >= 45) return { grade: 'C', gradeLabel: 'نیاز به تقویت', tone: 'warn' };
    return { grade: 'D', gradeLabel: 'بازنویسی فوری', tone: 'weak' };
  };

  // --- Metric-Proxy Recall Questions (Zero-Fabrication!) ---
  const metricPromptFor = (line, targetRoleOrSkill = '', lang = 'fa') => {
    const ctx = normBase(line + ' ' + targetRoleOrSkill).toLowerCase();
    if (lang === 'en') {
      if (/api|backend|server|micro|latency|db|sql|postgres|redis|kafka|django|node|go|java|spring|laravel|dotnet|cache|query/.test(ctx)) {
        return 'Roughly (~) how many requests/day did it serve, or by what % did latency/query time drop?';
      }
      if (/docker|k8s|kubernetes|ci\/?cd|devops|terraform|deploy|infra|cloud|aws|linux|pipeline|build/.test(ctx)) {
        return 'Roughly (~) how many minutes did deploy/build time shrink, or what uptime/error-rate change happened?';
      }
      if (/react|vue|next|angular|frontend|ui|ux|figma|css|bundle|mobile|android|ios|flutter/.test(ctx)) {
        return 'Roughly (~) how much faster did load time (LCP) become, or how many users/screens used this flow?';
      }
      if (/data|bi|power\s*bi|tableau|etl|airflow|spark|ml|model|ai|llm|rag|pandas|analytics/.test(ctx)) {
        return 'Roughly (~) how large was the dataset (GB/rows), how many stakeholders read the report, or what accuracy % shifted?';
      }
      if (/sales|lead|crm|marketing|seo|content|campaign|conversion|funnel|growth|فروش|بازاریابی|سئو/.test(ctx)) {
        return 'Roughly (~) what % did conversion, organic traffic, or qualified leads move over a real time window?';
      }
      if (/support|ticket|hr|recruit|payroll|account|tax|finance|invoice|ops|supply/.test(ctx)) {
        return 'Roughly (~) how many tickets/invoices/hires per month did you process, or how many hours did you save?';
      }
      return 'Roughly (~) how many users/items were affected, or how much time/cost/error % changed?';
    }

    if (/api|backend|server|micro|latency|db|sql|postgres|redis|kafka|django|node|go|java|spring|laravel|dotnet|cache|query|سرور|بک[\u200c\s]*اند|پایگاه|دیتابیس|کوئری|تراکنش/.test(ctx)) {
      return 'به‌طور تقریبی (~) این سرویس روزانه چند درخواست پردازش می‌کرد یا زمان پاسخ چند درصد کم شد؟';
    }
    if (/docker|k8s|kubernetes|ci\/?cd|devops|terraform|deploy|infra|cloud|aws|linux|pipeline|build|داکر|کوبرنتیز|دواپس|دوآپس|استقرار|زیرساخت|سرور/.test(ctx)) {
      return 'به‌طور تقریبی (~) زمان بیلد یا استقرار از چند دقیقه به چند دقیقه رسید یا چه کاری خودکار شد؟';
    }
    if (/react|vue|next|angular|frontend|ui|ux|figma|css|bundle|mobile|android|ios|flutter|فرانت|رابط|تجربه کاربری|موبایل|اندروید/.test(ctx)) {
      return 'به‌طور تقریبی (~) سرعت بارگذاری صفحه چند درصد بهتر شد یا چند کاربر/صفحه از این بخش استفاده کردند؟';
    }
    if (/data|bi|power\s*bi|tableau|etl|airflow|spark|ml|model|ai|llm|rag|pandas|analytics|داده|گزارش|داشبورد|مدل|یادگیری|هوش مصنوعی|تحلیل/.test(ctx)) {
      return 'به‌طور تقریبی (~) حجم داده چند گیگ/رکورد بود، گزارش برای چند نفر آماده می‌شد یا چند ساعت کار دستی کم شد؟';
    }
    if (/sales|lead|crm|marketing|seo|content|campaign|conversion|funnel|growth|فروش|بازاریابی|سئو|کمپین|محتوا|نرخ تبدیل|مشتری/.test(ctx)) {
      return 'به‌طور تقریبی (~) نرخ تبدیل، ترافیک ارگانیک یا تعداد لید/فروش در یک بازه واقعی چقدر تغییر کرد؟';
    }
    if (/support|ticket|hr|recruit|payroll|account|tax|finance|invoice|ops|supply|پشتیبانی|تیکت|استخدام|منابع انسانی|حسابداری|مالیات|سند|فاکتور|انبار|عملیات/.test(ctx)) {
      return 'به‌طور تقریبی (~) در ماه چند تیکت/سند/مصاحبه انجام دادید یا چند ساعت از زمان تیم صرفه‌جویی شد؟';
    }
    return 'به‌طور تقریبی (~) چند کاربر، پروژه یا درصد از زمان/خطا را با این کار تحت تأثیر گذاشتید؟';
  };

  const computeAdCoverage = (rawJob, jobProfile = null, jobMatch = null) => {
    const hasJob = Boolean((rawJob && typeof rawJob === 'object') || jobProfile || jobMatch);
    if (!hasJob) {
      return {
        level: 'none',
        pct: 0,
        hasJob: false,
        skillCount: 0,
        descLength: 0,
        label: 'بررسی عمومی بدون آگهی خاص',
        note: 'آگهی خاصی انتخاب نشده؛ فقط کیفیت نگارش و ساختار متن رزومه سنجیده شده است.'
      };
    }
    const summaryText = String(rawJob?.summary ?? jobProfile?.summary ?? '').trim();
    const descText = String(rawJob?.description ?? jobProfile?.description ?? '').trim();
    const combinedDesc = [summaryText, descText].filter(Boolean).join('\n');
    const descLength = combinedDesc.length;

    let skillCount = 0;
    if (jobProfile && Array.isArray(jobProfile.targetSkills)) {
      skillCount = descLength > 0
        ? jobProfile.targetSkills.length
        : jobProfile.targetSkills.filter(s => s.kind !== 'jd').length;
    } else if (rawJob && typeof rawJob === 'object') {
      const explicit = [
        ...(Array.isArray(rawJob.requiredSkills) ? rawJob.requiredSkills : []),
        ...(Array.isArray(rawJob.skills) ? rawJob.skills : []),
        ...(Array.isArray(rawJob.preferredSkills) ? rawJob.preferredSkills : [])
      ].map(x => compactKey(x)).filter(Boolean);
      skillCount = new Set(explicit).size;
    } else if (jobMatch && typeof jobMatch === 'object') {
      skillCount =
        (Array.isArray(jobMatch.directMatches) ? jobMatch.directMatches.length : 0) +
        (Array.isArray(jobMatch.adjacentMatches) ? jobMatch.adjacentMatches.length : 0) +
        (Array.isArray(jobMatch.missingKeywords) ? jobMatch.missingKeywords.length : 0);
    }

    if ((skillCount >= 2 && descLength >= 45) || (skillCount >= 1 && descLength >= 80)) {
      return {
        level: 'full',
        pct: 100,
        hasJob: true,
        skillCount,
        descLength,
        label: `کامل (${toFaDigits(skillCount)} مهارت + شرح آگهی)`,
        note: 'فهرست مهارت‌ها و متن شرح وظایف آگهی هر دو برای مقایسه در دسترس هستند.'
      };
    }
    if (skillCount >= 1 || descLength >= 25) {
      const detail = skillCount >= 1 && descLength < 25
        ? `فقط ${toFaDigits(skillCount)} مهارت، بدون شرح کامل`
        : skillCount >= 1
          ? `${toFaDigits(skillCount)} مهارت + شرح کوتاه`
          : 'فقط شرح کوتاه بدون فهرست مهارت';
      return {
        level: 'medium',
        pct: 60,
        hasJob: true,
        skillCount,
        descLength,
        label: `متوسط (${detail})`,
        note: 'بخشی از جزئیات آگهی ثبت شده؛ نبود یک کلیدواژه الزاماً به‌معنای رد شدن نیست.'
      };
    }
    return {
      level: 'thin',
      pct: 25,
      hasJob: true,
      skillCount: 0,
      descLength,
      label: 'محدود (فقط عنوان و شهر موجوده)',
      note: 'شرح کامل و فهرست مهارت در منبع منتشر نشده؛ مقایسه فقط بر پایهٔ عنوان شغل است.'
    };
  };

  const WEAK_OPENER_STRIP_RE = /^(?:مسئول\s+انجام|مسئولیت|مسئول|همکاری\s+در|مشارکت\s+در|درگیر\s+با|کمک\s+به|آشنایی\s+با|اشنایی\s+با|آشنا\s+با|اشنا\s+با|انجام\s+کلیه\s+امور|انجام\s+امور|امور\s+مربوط\s+به|دارای\s+تجربه\s+در|فعالیت\s+در|(?:was\s+)?responsible\s+for|duties\s+included|duties\s+were|tasked\s+with|in\s+charge\s+of|helped(?:\s+with|\s+to)?|assisted(?:\s+with|\s+in)?|participated\s+in|involved\s+in|worked\s+on|handled|familiar\s+with)\s+/i;

  const buildBeforeAfterExample = (raw, parsed, lineFeedback, verifiedMap, langInfo) => {
    const chosenFeedback =
      lineFeedback.find(lf => lf.status === 'weak') ||
      lineFeedback.find(lf => lf.status === 'improve') ||
      lineFeedback[0] ||
      null;

    const fallbackLine =
      parsed.allLines.find(l => !isDateOrRoleHeaderLine(l.text))?.text ||
      parsed.allLines[0]?.text ||
      String(raw ?? '').trim().split('\n')[0] ||
      '';

    const before = String(chosenFeedback?.line || fallbackLine || '').trim().slice(0, 180);
    if (!before) return null;

    const isEn = langInfo?.primaryLanguage === 'en';
    const linePad = paddedMatchText(before);
    const inLineSkills = [];
    for (const [ck, v] of verifiedMap.entries()) {
      if (v.entry.aliasKeys.some(ak => matchAliasInText(linePad, before, ak, ak === ck))) {
        inLineSkills.push(v.entry.canon);
      }
    }
    const anchoredSkills = (inLineSkills.length
      ? inLineSkills
      : [...verifiedMap.values()].map(v => v.entry.canon)
    ).slice(0, 2);

    const firstClause = before
      .replace(/^[•●▪◦\-–—*\s]+/, '')
      .replace(WEAK_OPENER_STRIP_RE, '')
      .split(/(?:\.(?=\s|$)|[؛;\n])/)[0]
      .replace(/[.،,:؛;\s]+$/, '')
      .trim();
    const subjectBase = firstClause || before.replace(/^[•●▪◦\-–—*\s]+/, '').trim();
    const words = subjectBase.split(/\s+/).filter(Boolean);
    const subject = words.length <= 10 ? subjectBase : words.slice(0, 10).join(' ') + '…';

    let after;
    let placeholders;
    if (isEn) {
      if (anchoredSkills.length > 0) {
        after = `Built/improved "${subject}" using ${anchoredSkills.join(' / ')} for [real team or user scale], resulting in [real measurable outcome].`;
        placeholders = ['[real team or user scale]', '[real measurable outcome]'];
      } else {
        after = `[Action verb: Built / Improved / Automated] "${subject}" for [real team or user scale], resulting in [real measurable outcome].`;
        placeholders = ['[Action verb: Built / Improved / Automated]', '[real team or user scale]', '[real measurable outcome]'];
      }
    } else if (anchoredSkills.length > 0) {
      after = `با استفاده از ${anchoredSkills.join(' و ')} در «${subject}»، [اقدام یا خروجی مشخص] را برای [مقیاس یا تیم واقعی] اجرا کردم که به [نتیجهٔ واقعی قابل سنجش] منجر شد.`;
      placeholders = ['[اقدام یا خروجی مشخص]', '[مقیاس یا تیم واقعی]', '[نتیجهٔ واقعی قابل سنجش]'];
    } else {
      after = `[فعل کنشی مستقیم: طراحی کردم / بهبود دادم] «${subject}» برای [مقیاس یا تیم واقعی] که به [نتیجهٔ واقعی قابل سنجش] منجر شد.`;
      placeholders = ['[فعل کنشی مستقیم: طراحی کردم / بهبود دادم]', '[مقیاس یا تیم واقعی]', '[نتیجهٔ واقعی قابل سنجش]'];
    }

    return {
      before,
      after,
      placeholders,
      anchoredSkills,
      metricPrompt: chosenFeedback?.metricPrompt || metricPromptFor(before, anchoredSkills[0] || '', isEn ? 'en' : 'fa')
    };
  };

  // --- Main Roast Auditor ---
  function roastResume(resumeText, options = {}) {
    const rawFull = String(resumeText ?? '');
    const truncated = rawFull.length > MAX_INPUT_CHARS;
    const raw = rawFull.slice(0, MAX_INPUT_CHARS);
    const strictExact = Boolean(options?.strictExact);
    const langInfo = detectLanguage(raw);
    const truthNotice = 'اصل ضدجعل کارچین: هر جای خالی مثل [عدد واقعی شما] فقط باید با مقدار واقعی و قابل دفاع (یا برآورد تقریبی با علامت ~) پر شود. هرگز مهارت یا درصد ساختگی به رزومه اضافه نکنید.';

    const wordCount = countWords(raw);
    if (wordCount === 0) {
      const emptyJobProfile = extractJobProfile(options?.job);
      return {
        score: 0,
        baseScore: 0,
        cvReadinessScore: 0,
        integrityDeduction: 0,
        grade: 'D',
        gradeLabel: 'بازنویسی فوری',
        tone: 'weak',
        title: 'برآورد آمادگی رزومه',
        roastLine: 'متنی برای بررسی پیدا نشد؛ متن رزومه را بچسبانید تا دقیق بررسی شود.',
        language: 'fa',
        primaryLanguage: 'fa',
        strictExact,
        hasJob: false,
        adCoverage: computeAdCoverage(options?.job, emptyJobProfile, null),
        beforeAfter: null,
        wordCount: 0,
        bulletCount: 0,
        quantifiedCount: 0,
        metrics: {
          quantifiedRatio: 0,
          strongVerbRatio: 0,
          weakOpenerCount: 0,
          slopCount: 0,
          corroboratedSkillsRatio: null,
          listedSkillsCount: 0,
          corroboratedSkillsCount: 0
        },
        dimensions: {
          impact: { id: 'impact', label: 'اثرگذاری و شواهد عددی', weight: WEIGHTS.impact, available: false, score: null, earned: 0, status: 'unavailable', reason: 'متن رزومه خالی است', details: [] },
          writing: { id: 'writing', label: 'افعال کنشی و ضدکلیشه', weight: WEIGHTS.writing, available: false, score: null, earned: 0, status: 'unavailable', reason: 'متن رزومه خالی است', details: [] },
          structure: { id: 'structure', label: 'ساختار و خوانایی ATS', weight: WEIGHTS.structure, available: true, score: 0, earned: 0, status: 'weak', reason: 'هیچ محتوایی وارد نشده است', details: ['عنوان شغلی، سوابق کاری و مهارت‌ها را اضافه کنید'] },
          jobAlignment: { id: 'jobAlignment', label: 'تناسب با آگهی هدف', weight: WEIGHTS.jobAlignment, available: false, score: null, earned: 0, status: 'unavailable', reason: 'آگهی هدف انتخاب نشده است', details: [] },
          integrity: { id: 'integrity', label: 'سلامت و یکپارچگی متن', weight: 0, available: true, deduction: 0, score: 100, status: 'clean', flags: [], gentleNotices: [] }
        },
        contributingCategories: ['structure'],
        slopHits: [],
        weakOpeners: [],
        integrityFlags: [],
        gentleNotices: [],
        sectionsFound: [],
        sectionsMissing: ['experience', 'skills', 'education', 'summary'],
        jobMatch: null,
        lineFeedback: [],
        quickWins: [
          { id: 'empty', priority: 'critical', estimatedLift: '+۴۰', title: 'متن رزومه را اضافه کنید', detail: 'سوابق، پروژه‌ها و مهارت‌ها را وارد کنید.' }
        ],
        strengths: [],
        truthNotice
      };
    }

    const parsed = parseSections(raw);
    const evalLines = getEvaluatedLines(parsed);
    const bulletCount = parsed.allLines.filter(l => l.isBullet && countWords(l.text) >= 3).length;

    // Detect listed skills vs corroborated skills in experience/projects.
    const allSkillScan = extractSkillStatusFromText(raw, strictExact);
    const listedSkillsSet = new Set();
    const expSkillSet = new Set();
    if (parsed.sections.skills.length) {
      const sScan = extractSkillStatusFromText(parsed.sections.skills.join('\n'), strictExact);
      for (const k of sScan.verified.keys()) listedSkillsSet.add(k);
    }
    const expText = [...parsed.sections.experience, ...parsed.sections.projects].join('\n');
    if (expText.trim()) {
      const eScan = extractSkillStatusFromText(expText, strictExact);
      for (const k of eScan.verified.keys()) expSkillSet.add(k);
    }
    let corroboratedCount = 0;
    for (const k of listedSkillsSet) {
      if (expSkillSet.has(k)) corroboratedCount++;
    }
    const corroboratedRatio = listedSkillsSet.size ? corroboratedCount / listedSkillsSet.size : null;

    // --- Dimension 1: Impact & Quantified Outcomes ---
    let quantifiedCount = 0;
    let outcomeCueCount = 0;
    const metricKinds = new Set();

    // --- Dimension 2: Action Verbs & Anti-Cliché ---
    let strongCount = 0;
    let passiveCount = 0;
    let pronounCount = 0;
    let longBulletCount = 0;
    const openerCounts = new Map();
    const weakOpeners = [];
    const slopHits = [];
    const slopSeen = new Set();
    const lineFeedback = [];

    for (const item of evalLines) {
      const lineText = item.text;
      const lineNorm = normBase(lineText);
      const wc = countWords(lineText);
      const met = detectMetrics(lineText);
      const hasStrong = STRONG_VERB_RE.test(lineNorm);
      const hasOutcomeCue = OUTCOME_CUE_RE.test(lineNorm);
      const weakHit = WEAK_OPENERS.find(w => w.re.test(lineNorm));
      const isPassive = PASSIVE_RE.test(lineNorm);
      const hasPronoun = PRONOUN_FA_RE.test(lineNorm) || PRONOUN_EN_RE.test(lineNorm);

      if (met.hasMetric) {
        quantifiedCount++;
        for (const k of met.kinds) metricKinds.add(k);
      }
      if (hasOutcomeCue) outcomeCueCount++;
      if (hasStrong && !weakHit) strongCount++;
      if (weakHit) weakOpeners.push({ term: weakHit.term, suggestion: weakHit.suggestion, line: lineText.slice(0, 140) });
      if (isPassive) passiveCount++;
      if (hasPronoun) pronounCount++;
      if (wc > 36) longBulletCount++;

      const firstWord = normBase(lineText).toLowerCase().split(/\s+/)[0] || '';
      if (firstWord.length >= 2) openerCounts.set(firstWord, (openerCounts.get(firstWord) || 0) + 1);

      const lineSlop = [];
      for (const sl of SLOP_TERMS) {
        if (sl.re.test(lineText) && !slopSeen.has(sl.term + '|' + item.lineNo)) {
          slopSeen.add(sl.term + '|' + item.lineNo);
          const hit = { term: sl.term, replacement: sl.replacement, line: lineText.slice(0, 120) };
          slopHits.push(hit);
          lineSlop.push(hit);
        }
      }

      if (lineFeedback.length < 12) {
        let status = 'improve';
        let reason = 'اثر یا عدد قابل سنجش برای این خط دیده نشد.';
        let suggestion = 'یک نتیجه مشخص یا عدد واقعی (مثلاً ٪، زمان یا مقیاس) به انتهای جمله اضافه کنید.';
        if (weakHit) {
          status = 'weak';
          reason = `با عبارت منفعل «${weakHit.term}» شروع شده است.`;
          suggestion = weakHit.suggestion;
        } else if (lineSlop.length) {
          status = met.hasMetric ? 'improve' : 'weak';
          reason = `عبارت کلیشه‌ای «${lineSlop[0].term}» دارد.`;
          suggestion = `به‌جای آن بنویسید: ${lineSlop[0].replacement}`;
        } else if (met.hasMetric && hasStrong && wc <= 36) {
          status = 'strong';
          reason = 'فعل کنشی روشن همراه با شاهد عددی دارد.';
          suggestion = 'ساختار خوبی دارد؛ حفظ کنید.';
        } else if (met.hasMetric) {
          status = wc > 38 ? 'improve' : 'strong';
          reason = wc > 38 ? 'عدد خوبی دارد اما جمله کمی طولانی است.' : 'شاهد عددی واقعی دارد.';
          suggestion = wc > 38 ? 'این مورد را کوتاه‌تر و در حداکثر ۲ خط بنویسید.' : 'در صورت امکان با فعل کنشی کوتاه‌تر شروع کنید.';
        } else if (isPassive) {
          status = 'improve';
          reason = 'لحن مجهول دارد و نقش مستقیم شما کم‌رنگ است.';
          suggestion = 'با فعل معلوم مثل «طراحی کردم»، «کاهش دادم» یا built شروع کنید.';
        } else if (wc > 36) {
          status = 'improve';
          reason = 'بولت طولانی است (بیش از دو خط استاندارد).';
          suggestion = 'جمله را فشرده کنید و یک نتیجه اصلی نگه دارید.';
        } else if (hasPronoun) {
          status = 'improve';
          reason = 'ضمیر اول‌شخص اضافه در متن رزومه دیده شد.';
          suggestion = 'ضمیرها (من/بنده/I/my) را حذف کنید و مستقیم با فعل شروع کنید.';
        }
        lineFeedback.push({
          line: lineText.slice(0, 180),
          status,
          reason,
          suggestion,
          metricPrompt: status === 'strong' ? '' : metricPromptFor(lineText, '', 'fa')
        });
      }
    }

    // Check summary/other lines for AI-slop even if not inside evalLines.
    for (const item of parsed.allLines) {
      if (evalLines.includes(item)) continue;
      for (const sl of SLOP_TERMS) {
        if (sl.re.test(item.text) && !slopSeen.has(sl.term + '|' + item.lineNo)) {
          slopSeen.add(sl.term + '|' + item.lineNo);
          slopHits.push({ term: sl.term, replacement: sl.replacement, line: item.text.slice(0, 120) });
        }
      }
    }
    const emDashCount = (raw.match(/—/g) || []).length;
    if (emDashCount >= 4) {
      slopHits.push({ term: 'تکرار خط تیره بلند (—)', replacement: 'کاما یا نقطه کوتاه به‌جای الگوی متن‌های ماشینی', line: '' });
    }

    // Compute Impact dimension.
    const impactAvailable = evalLines.length > 0;
    let impactScore = null;
    const impactDetails = [];
    const quantifiedRatio = evalLines.length ? quantifiedCount / evalLines.length : 0;
    if (impactAvailable) {
      if (quantifiedCount === 0) {
        impactScore = Math.min(25, 14 + Math.min(11, outcomeCueCount * 3));
        impactDetails.push('در خطوط بررسی‌شده هیچ عدد یا درصد دستاوردی (جدا از تاریخ و نسخه) پیدا نشد');
      } else {
        impactScore = Math.round(Math.min(100, 30 + Math.min(55, quantifiedRatio * 92) + Math.min(15, metricKinds.size * 5)));
        impactDetails.push(`${toFaDigits(quantifiedCount)} از ${toFaDigits(evalLines.length)} خط دارای شاهد عددی است (${toFaDigits(Math.round(quantifiedRatio * 100))}٪)`);
      }
      if (corroboratedRatio !== null && listedSkillsSet.size >= 3) {
        if (corroboratedRatio < 0.35) {
          impactScore = Math.max(0, impactScore - 8);
          impactDetails.push(`فقط ${toFaDigits(corroboratedCount)} از ${toFaDigits(listedSkillsSet.size)} مهارت فهرست‌شده در شرح سوابق هم دیده شد`);
        } else {
          impactDetails.push(`${toFaDigits(corroboratedCount)} از ${toFaDigits(listedSkillsSet.size)} مهارت فهرست‌شده در شرح سوابق تأیید شد`);
        }
      }
    }

    // Compute Writing / De-Slop dimension.
    const writingAvailable = evalLines.length > 0;
    let writingScore = null;
    const writingDetails = [];
    const strongRatio = evalLines.length ? strongCount / evalLines.length : 0;
    if (writingAvailable) {
      const weakRatio = weakOpeners.length / evalLines.length;
      const repeatedOpeners = [...openerCounts.values()].filter(c => c >= 3).reduce((acc, c) => acc + (c - 2), 0);
      writingScore = Math.round(Math.max(0, Math.min(100,
        62 +
        strongRatio * 28 -
        weakRatio * 34 -
        Math.min(26, slopHits.length * 6) -
        Math.min(10, pronounCount * 3) -
        Math.min(10, passiveCount * 3) -
        Math.min(8, repeatedOpeners * 3) -
        Math.min(8, longBulletCount * 3)
      )));
      if (weakOpeners.length) writingDetails.push(`${toFaDigits(weakOpeners.length)} شروع منفعل (مثل ${weakOpeners[0].term})`);
      if (slopHits.length) writingDetails.push(`${toFaDigits(slopHits.length)} عبارت کلیشه‌ای یا اغراق‌آمیز`);
      if (strongCount) writingDetails.push(`${toFaDigits(strongCount)} خط با فعل کنشی قوی`);
      if (repeatedOpeners > 0) writingDetails.push('چند خط با یک واژه تکراری شروع شده‌اند');
    }

    // --- Dimension 3: Structure & ATS Parseability ---
    const coreSections = ['experience', 'skills', 'education', 'summary'];
    const sectionsMissing = coreSections.filter(s => !parsed.sections[s].length);
    let structScore = 0;
    const structDetails = [];

    if (parsed.sections.experience.length) structScore += 25;
    else structDetails.push('تیتر استاندارد «سوابق کاری / Experience» پیدا نشد');

    if (parsed.sections.skills.length) structScore += 18;
    else structDetails.push('تیتر استاندارد «مهارت‌ها / Skills» پیدا نشد');

    if (parsed.sections.education.length) structScore += 12;
    else structDetails.push('بخش «تحصیلات / Education» پیدا نشد');

    if (parsed.sections.summary.length) structScore += 10;
    else structDetails.push('بخش کوتاه «خلاصه حرفه‌ای / Summary» اضافه کنید');

    if (parsed.sections.projects.length || parsed.sections.certifications.length || parsed.sections.languages.length) {
      structScore += 5;
    }

    // Word count band (prompt: too sparse < 80, wall-of-text > 1200).
    if (wordCount < 40) {
      structDetails.push(`متن بسیار کوتاه است (${toFaDigits(wordCount)} واژه)`);
    } else if (wordCount < 80) {
      structScore += 6;
      structDetails.push(`متن رزومه کوتاه است (${toFaDigits(wordCount)} واژه؛ حداقل ۱۵۰–۲۰۰ واژه بهتر است)`);
    } else if (wordCount < 180) {
      structScore += 13;
      structDetails.push(`حجم متن مختصر است (${toFaDigits(wordCount)} واژه)`);
    } else if (wordCount <= 900) {
      structScore += 20;
      structDetails.push(`طول رزومه متعادل است (${toFaDigits(wordCount)} واژه)`);
    } else if (wordCount <= 1200) {
      structScore += 15;
      structDetails.push(`رزومه کمی طولانی است (${toFaDigits(wordCount)} واژه)`);
    } else {
      structScore += 7;
      structDetails.push(`حجم متن زیاد است (${toFaDigits(wordCount)} واژه؛ فشرده‌سازی به ۱–۲ صفحه توصیه می‌شود)`);
    }

    // Bullet density & readability.
    const maxLineWords = parsed.allLines.reduce((m, x) => Math.max(m, countWords(x.text)), 0);
    if (bulletCount >= 4 || evalLines.length >= 4) {
      structScore += 7;
    } else if (bulletCount >= 2 || evalLines.length >= 2) {
      structScore += 4;
      structDetails.push('تعداد بولت‌های سابقه کم است');
    } else {
      structDetails.push('به‌جای پاراگراف طولانی، سوابق را در بولت‌های کوتاه بنویسید');
    }
    if (maxLineWords > 80) {
      structScore = Math.max(0, structScore - 6);
      structDetails.push('حداقل یک پاراگراف بسیار طولانی بدون شکست خط وجود دارد');
    }

    // Formatting hygiene: Arabic yeh/kaf in Persian text, mixed Jalali/Gregorian years, broken PDF chars.
    const hasEmail = /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i.test(raw);
    const hasPhone = /(?:\+?\d[\d\s\-().]{7,}\d|[۰-۹٠-٩][\d۰-۹٠-٩\s\-().]{7,}[۰-۹٠-٩])/.test(raw);
    const hasTechLink = /(?:github\.com|gitlab\.com|linkedin\.com|behance\.net|dribbble\.com|portfolio)/i.test(raw);
    if (hasEmail) structScore += 2;
    if (hasPhone) structScore += 1;

    const arabicYehKafCount = (raw.match(/[يك]/g) || []).length;
    if (langInfo.fa > 20 && arabicYehKafCount >= 5) {
      structScore = Math.max(0, structScore - 2);
      structDetails.push('نویسه‌های عربی (ي/ك) به‌جای فارسی (ی/ک) دیده شد؛ یکسان‌سازی جستجوپذیری را بهتر می‌کند');
    }
    const pipeHeavyLines = parsed.allLines.filter(l => (l.text.match(/\|/g) || []).length >= 4).length;
    if (pipeHeavyLines >= 2) {
      structScore = Math.max(0, structScore - 4);
      structDetails.push('ساختار جدولی یا چندستونی ممکن است خواندن خودکار رزومه را مختل کند');
    }
    if (/[\ufffd\ue000-\uf8ff]/.test(raw)) {
      structScore = Math.max(0, structScore - 6);
      structDetails.push('نویسه‌های ناخوانا در استخراج فایل دیده شد؛ متن را با نسخه اصلی چک کنید');
    }
    const rawAscii = normBase(raw);
    const hasJalali = /\b(?:13[6-9]\d|140\d)\b/.test(rawAscii);
    const hasGreg = /\b(?:19[89]\d|20[0-2]\d)\b/.test(rawAscii);
    const gentleNotices = [];
    if (hasJalali && hasGreg) {
      gentleNotices.push({ code: 'mixed_calendar', label: 'تاریخ‌های شمسی و میلادی هم‌زمان آمده‌اند؛ یکسان‌سازی خوانایی را بهتر می‌کند.' });
    }
    if (!hasEmail) gentleNotices.push({ code: 'missing_email', label: 'ایمیل تماس در متن رزومه دیده نشد.' });
    if (!hasPhone) gentleNotices.push({ code: 'missing_phone', label: 'شماره تماس در متن رزومه دیده نشد.' });
    if (TECH_ROLE_RE.test(raw) && !hasTechLink) {
      gentleNotices.push({ code: 'missing_tech_link', label: 'برای نقش فنی، افزودن لینک GitHub یا LinkedIn یا نمونه‌کار توصیه می‌شود (اختیاری).' });
    }
    if (truncated) {
      gentleNotices.push({ code: 'truncated', label: 'فقط ۱۰۰ هزار نویسه ابتدایی متن بررسی شد.' });
    }

    structScore = Math.round(Math.max(0, Math.min(100, structScore)));

    // --- Dimension 4: Integrity & Hygiene (Flat Deductions Outside Denominator!) ---
    const integrityFlags = [];
    let integrityDeduction = 0;

    const inv = checkInvisibleChars(raw);
    if (inv.flagged) {
      integrityDeduction += 10;
      integrityFlags.push({
        code: 'invisible_chars',
        severity: 'high',
        deduction: 10,
        label: 'نویسه نامرئی یا تغییر جهت مشکوک',
        detail: inv.detail
      });
    }

    const homo = checkHomoglyphs(raw);
    if (homo.flagged) {
      integrityDeduction += 10;
      integrityFlags.push({
        code: 'homoglyphs',
        severity: 'high',
        deduction: 10,
        label: 'ترکیب الفبای لاتین و سیریلیک/یونانی',
        detail: `احتمال خطای فونت یا جایگزینی کاراکتر در: ${homo.samples.join('، ')}`
      });
    }

    const inj = checkPromptInjection(raw);
    if (inj.flagged) {
      integrityDeduction += 30;
      integrityFlags.push({
        code: 'prompt_injection',
        severity: 'critical',
        deduction: 30,
        label: 'دستور پنهان یا تلاش برای دستکاری امتیاز',
        detail: 'عبارت شبیه دستور به سیستم امتیازدهی در متن دیده شد',
        quote: inj.quote
      });
    }

    const stuff = checkKeywordStuffing(parsed);
    if (stuff.flagged) {
      integrityDeduction += 10;
      integrityFlags.push({
        code: 'keyword_stuffing',
        severity: 'medium',
        deduction: 10,
        label: 'تکرار غیرطبیعی کلیدواژه',
        detail: `تکرار زیاد برای: ${stuff.terms.join('، ')}`
      });
    }

    // --- Dimension 5: Target Job Alignment (ONLY when options.job is provided!) ---
    const jobProfile = extractJobProfile(options?.job);
    let jobMatch = null;
    let jobScore = null;
    const jobDetails = [];
    if (jobProfile) {
      if (jobProfile.description) {
        const copied = checkCopiedPosting(raw, jobProfile.description);
        if (copied.flagged) {
          integrityDeduction += 25;
          integrityFlags.push({
            code: 'copied_posting',
            severity: 'critical',
            deduction: 25,
            label: 'کپی مستقیم متن آگهی در رزومه',
            detail: `${toFaDigits(copied.shared)} عبارت ۸‌کلمه‌ای دقیقاً با متن آگهی مشترک است`,
            quote: copied.quote
          });
        }
      }

      const directMatches = [];
      const adjacentMatches = [];
      const missingKeywords = [];
      let totalWeight = 0;
      let earnedWeight = 0;

      for (const ts of jobProfile.targetSkills) {
        totalWeight += ts.weight;
        const found = allSkillScan.verified.get(ts.canonKey);
        if (found) {
          const credit = found.matchType === 'exact' ? 1.0 : 0.8;
          earnedWeight += ts.weight * credit;
          directMatches.push({
            skill: ts.label,
            matchType: found.matchType,
            inExperience: found.inExp
          });
          continue;
        }
        // Check raw non-dictionary exact token if job passed a custom skill.
        if (!ts.knownEntry && paddedMatchText(raw).includes(' ' + ts.canonKey + ' ')) {
          earnedWeight += ts.weight;
          directMatches.push({ skill: ts.label, matchType: 'exact', inExperience: paddedMatchText(expText).includes(' ' + ts.canonKey + ' ') });
          continue;
        }
        // Check adjacent transferable skill in candidate's verified skills.
        const adjSet = ADJACENCY.get(ts.canonKey);
        let adjHit = null;
        if (adjSet) {
          for (const adjKey of adjSet) {
            const adjFound = allSkillScan.verified.get(adjKey);
            if (adjFound) {
              adjHit = adjFound;
              break;
            }
          }
        }
        if (adjHit) {
          earnedWeight += ts.weight * 0.45;
          adjacentMatches.push({
            skill: ts.label,
            via: adjHit.entry.canon,
            inExperience: adjHit.inExp
          });
        } else {
          const note = allSkillScan.learningKeys.has(ts.canonKey)
            ? 'فقط در بخش یادگیری دیده شد'
            : allSkillScan.negatedKeys.has(ts.canonKey)
              ? 'با عبارت منفی در رزومه آمده است'
              : '';
          missingKeywords.push({ skill: ts.label, label: MISSING_LABEL_FA, note });
        }
      }

      // Title/headline match (Resume-Matcher tier: 100 header/exp / 75 summary / <=50 overlap).
      const ROLE_FAMILIES = [
        ['backend', 'back end', 'بک اند', 'بکند', 'سمت سرور', 'برنامه نویس سرور'],
        ['frontend', 'front end', 'فرانت اند', 'فرانتند', 'صفحه ارایی'],
        ['fullstack', 'full stack', 'فول استک', 'فولستک', 'تمام پشته'],
        ['devops', 'sre', 'دواپس', 'دو اپس', 'پایداری سایت', 'زیرساخت'],
        ['data analyst', 'data analytics', 'تحلیلگر داده', 'تحلیل داده', 'انالیز داده'],
        ['data engineer', 'مهندس داده', 'مهندسی داده'],
        ['data scientist', 'دانشمند داده', 'علم داده'],
        ['machine learning', 'ml engineer', 'یادگیری ماشین', 'هوش مصنوعی', 'ai engineer'],
        ['android', 'اندروید'],
        ['ios', 'ای او اس'],
        ['mobile', 'موبایل'],
        ['qa', 'test engineer', 'quality assurance', 'تست نرم افزار', 'تضمین کیفیت'],
        ['product manager', 'product owner', 'مدیر محصول', 'مالک محصول'],
        ['product designer', 'ui ux', 'ux ui', 'ui designer', 'ux designer', 'طراح محصول', 'تجربه کاربری', 'رابط کاربری'],
        ['security', 'امنیت اطلاعات', 'امنیت سایبری', 'امنیت شبکه'],
        ['accountant', 'accounting', 'حسابدار', 'حسابداری'],
        ['financial analyst', 'تحلیلگر مالی', 'تحلیل مالی'],
        ['sales manager', 'sales specialist', 'کارشناس فروش', 'مدیر فروش'],
        ['recruiter', 'talent acquisition', 'جذب و استخدام', 'منابع انسانی'],
        ['seo', 'سئو', 'digital marketing', 'دیجیتال مارکتینگ']
      ];
      const matchRoleFamily = (targetText, candidateText) => {
        for (const fam of ROLE_FAMILIES) {
          const hitT = fam.some(t => targetText.includes(' ' + t + ' '));
          if (!hitT) continue;
          if (fam.some(t => candidateText.includes(' ' + t + ' '))) return true;
        }
        return false;
      };
      let titleMatchScore = 0;
      if (jobProfile.title) {
        const cleanJobTitle = compactKey(jobProfile.title)
          .replace(/(?:^|\s)(?:senior|junior|mid|lead|sr|jr|ارشد|سینیور|جونیور|developer|engineer|specialist|برنامه نویس|توسعه دهنده|مهندس|کارشناس)(?=\s|$)/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        const rawJobTitlePad = paddedMatchText(jobProfile.title);
        const headerExpPad = paddedMatchText([parsed.sections.header.join(' '), parsed.sections.experience.join(' ')].join(' '));
        const summaryPad = paddedMatchText(parsed.sections.summary.join(' '));
        const exactTitleKey = compactKey(jobProfile.title)
          .replace(/(?:^|\s)(?:senior|junior|mid|lead|sr|jr|ارشد|سینیور|جونیور)(?=\s|$)/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (exactTitleKey.length >= 2 && headerExpPad.includes(' ' + exactTitleKey + ' ')) {
          titleMatchScore = 100;
        } else if (!strictExact && matchRoleFamily(rawJobTitlePad, headerExpPad)) {
          titleMatchScore = 90;
        } else if (exactTitleKey.length >= 2 && summaryPad.includes(' ' + exactTitleKey + ' ')) {
          titleMatchScore = 75;
        } else if (!strictExact && matchRoleFamily(rawJobTitlePad, summaryPad)) {
          titleMatchScore = 70;
        } else {
          const titleToks = (cleanJobTitle || exactTitleKey).split(' ').filter(w => w.length >= 2 && !STOPWORDS.has(w));
          if (titleToks.length) {
            const fullPad = paddedMatchText(raw);
            const hitCount = titleToks.filter(w => fullPad.includes(' ' + w + ' ')).length;
            titleMatchScore = Math.min(50, Math.round((hitCount / titleToks.length) * 50));
          }
        }
      }

      if (totalWeight > 0) {
        jobScore = Math.round(Math.max(0, Math.min(100, (earnedWeight / totalWeight) * 75 + (titleMatchScore / 100) * 25)));
      } else {
        jobScore = titleMatchScore;
      }

      jobDetails.push(`${toFaDigits(directMatches.length)} تطبیق مستقیم، ${toFaDigits(adjacentMatches.length)} مهارت نزدیک، ${toFaDigits(missingKeywords.length)} مورد «${MISSING_LABEL_FA}»`);
      if (strictExact) jobDetails.push('حالت سخت‌گیرانه (Exact Match) فعال است');

      jobMatch = {
        title: jobProfile.title,
        company: jobProfile.company,
        directMatches,
        adjacentMatches,
        missingKeywords: missingKeywords.slice(0, 12),
        titleMatchScore
      };
    }

    // --- Denominator-Safe Base Score + Flat Integrity Deductions ---
    const dimensions = {
      impact: {
        id: 'impact',
        label: 'اثرگذاری و شواهد عددی',
        weight: WEIGHTS.impact,
        available: impactAvailable,
        score: impactScore,
        earned: impactAvailable ? (impactScore / 100) * WEIGHTS.impact : 0,
        status: !impactAvailable ? 'unavailable' : gradeFor(impactScore).tone,
        reason: impactAvailable ? (impactDetails[0] || '') : 'خط شرح سابقه یا پروژه برای بررسی اثر عددی پیدا نشد',
        details: impactDetails
      },
      writing: {
        id: 'writing',
        label: 'افعال کنشی و ضدکلیشه',
        weight: WEIGHTS.writing,
        available: writingAvailable,
        score: writingScore,
        earned: writingAvailable ? (writingScore / 100) * WEIGHTS.writing : 0,
        status: !writingAvailable ? 'unavailable' : gradeFor(writingScore).tone,
        reason: writingAvailable ? (writingDetails[0] || 'سبک نوشتاری شفاف و مستقیم است') : 'خط شرح سابقه یا پروژه برای بررسی سبک نوشتاری پیدا نشد',
        details: writingDetails
      },
      structure: {
        id: 'structure',
        label: 'ساختار و خوانایی ATS',
        weight: WEIGHTS.structure,
        available: true,
        score: structScore,
        earned: (structScore / 100) * WEIGHTS.structure,
        status: gradeFor(structScore).tone,
        reason: structDetails[0] || 'ساختار استاندارد و قابل خواندن است',
        details: structDetails
      },
      jobAlignment: {
        id: 'jobAlignment',
        label: 'تناسب با آگهی هدف',
        weight: WEIGHTS.jobAlignment,
        available: Boolean(jobProfile),
        score: jobScore,
        earned: jobProfile ? (jobScore / 100) * WEIGHTS.jobAlignment : 0,
        status: !jobProfile ? 'unavailable' : gradeFor(jobScore).tone,
        reason: jobProfile ? (jobDetails[0] || '') : 'آگهی هدف انتخاب نشده است',
        details: jobDetails
      },
      integrity: {
        id: 'integrity',
        label: 'سلامت و یکپارچگی متن',
        weight: 0,
        available: true,
        deduction: integrityDeduction,
        score: Math.max(0, 100 - integrityDeduction),
        status: integrityDeduction === 0 ? 'clean' : integrityDeduction >= 25 ? 'critical' : 'warn',
        flags: integrityFlags,
        gentleNotices
      }
    };

    const contributingCategories = [];
    let weightSum = 0;
    let earnedSum = 0;
    let cvWeightSum = 0;
    let cvEarnedSum = 0;
    for (const key of ['impact', 'writing', 'structure', 'jobAlignment']) {
      const dim = dimensions[key];
      if (dim.available && dim.score !== null) {
        contributingCategories.push(key);
        weightSum += dim.weight;
        earnedSum += dim.earned;
        if (key !== 'jobAlignment') {
          cvWeightSum += dim.weight;
          cvEarnedSum += dim.earned;
        }
      }
    }

    const baseScore = weightSum > 0 ? Math.round((earnedSum / weightSum) * 100) : 0;
    const score = Math.max(0, Math.min(100, baseScore - integrityDeduction));
    const cvBaseScore = cvWeightSum > 0 ? Math.round((cvEarnedSum / cvWeightSum) * 100) : 0;
    const cvReadinessScore = Math.max(0, Math.min(100, cvBaseScore - integrityDeduction));
    const { grade, gradeLabel, tone } = gradeFor(score);
    const adCoverage = computeAdCoverage(options?.job, jobProfile, jobMatch);
    const beforeAfter = buildBeforeAfterExample(raw, parsed, lineFeedback, allSkillScan.verified, langInfo);

    // --- Strengths (2–4 genuine positive signals) ---
    const strengths = [];
    if (quantifiedCount >= 2) strengths.push(`${toFaDigits(quantifiedCount)} خط شامل شاهد عددی واقعی است`);
    else if (quantifiedCount === 1) strengths.push('حداقل یک دستاورد با شاهد عددی ثبت شده است');
    if (strongCount >= 2) strengths.push('شروع خطوط با افعال کنشی قوی و مستقیم انجام شده است');
    if (parsed.sections.experience.length && parsed.sections.skills.length) strengths.push('تیترهای استاندارد سوابق و مهارت‌ها به‌درستی تفکیک شده‌اند');
    if (wordCount >= 180 && wordCount <= 900) strengths.push(`طول رزومه در بازه استاندارد (${toFaDigits(wordCount)} واژه) است`);
    if (slopHits.length === 0 && weakOpeners.length === 0 && evalLines.length >= 2) strengths.push('متن از کلیشه‌های تکراری و شروع‌های منفعل پاک است');
    if (integrityDeduction === 0) strengths.push(inv.validPersianZwnj > 0 ? 'متن از نظر نویسه سالم است و نیم‌فاصله‌های فارسی حفظ شده‌اند' : 'هیچ نشانه دستکاری یا نویسه مخرب در متن دیده نشد');
    if (jobMatch && jobMatch.directMatches.length >= 2) strengths.push(`${toFaDigits(jobMatch.directMatches.length)} مهارت مستقیم آگهی در رزومه دیده شد`);
    const finalStrengths = strengths.slice(0, 4);

    // --- Top 3 Deduplicated Quick Wins (concise 2–10 word Persian titles) ---
    const winCandidates = [];
    const pushWin = (id, priority, lift, title, detail) => {
      winCandidates.push({ id, priority, estimatedLift: `+${toFaDigits(lift)}`, liftNum: lift, title, detail });
    };
    const prioRank = { critical: 4, high: 3, medium: 2, low: 1 };

    if (integrityFlags.length) {
      const f = integrityFlags[0];
      pushWin('integrity', 'critical', f.deduction, f.label, f.detail);
    }
    if (impactAvailable && quantifiedRatio < 0.45) {
      pushWin('impact', 'critical', Math.max(8, Math.round((0.7 - quantifiedRatio) * 20)), 'افزودن عدد واقعی به خطوط سابقه', 'تأثیر کار را با درصد، زمان یا مقیاس واقعی نشان دهید.');
    }
    if (weakOpeners.length >= 1) {
      pushWin('weak_openers', 'high', Math.min(12, 5 + weakOpeners.length * 2), 'حذف شروع‌های منفعل و توصیف وظیفه', `به‌جای «${weakOpeners[0].term}» فعل کنشی بنویسید.`);
    }
    if (slopHits.length >= 1) {
      pushWin('slop', 'high', Math.min(10, 4 + slopHits.length * 2), 'پاکسازی واژگان کلیشه‌ای رزومه', `«${slopHits[0].term}» را با مثال واقعی جایگزین کنید.`);
    }
    if (jobMatch && jobMatch.missingKeywords.length >= 1) {
      const topMiss = jobMatch.missingKeywords.slice(0, 2).map(m => m.skill).join('، ');
      pushWin('jd_gaps', 'high', Math.min(15, 6 + jobMatch.missingKeywords.length * 2), 'بررسی کلیدواژه‌های دیده نشده آگهی', `اگر تجربه واقعی دارید، اشاره به ${topMiss} را اضافه کنید.`);
    }
    if (sectionsMissing.length >= 2) {
      pushWin('sections', 'medium', 9, 'تکمیل تیترهای استاندارد رزومه', 'بخش‌های سوابق، مهارت‌ها، تحصیلات و خلاصه را جدا کنید.');
    } else if (!parsed.sections.summary.length) {
      pushWin('summary', 'low', 4, 'افزودن خلاصه دوخطی در ابتدا', 'عنوان شغلی، حوزه و یک دستاورد واقعی بنویسید.');
    }
    if (wordCount < 80) {
      pushWin('length_short', 'high', 10, 'شرح کوتاه هر سابقه با مثال واقعی', 'حداقل دو تا سه بولت مشخص برای هر سمت بنویسید.');
    } else if (wordCount > 1200) {
      pushWin('length_long', 'medium', 7, 'فشرده‌سازی متن به زیر ۹۰۰ واژه', 'موارد قدیمی‌تر یا کم‌ارتباط‌تر را کوتاه کنید.');
    }
    if (corroboratedRatio !== null && listedSkillsSet.size >= 3 && corroboratedRatio < 0.35) {
      pushWin('corroboration', 'medium', 6, 'اثبات مهارت‌های فهرست‌شده در سوابق', 'نشان دهید هر مهارت دقیقاً در کدام پروژه استفاده شده است.');
    }

    const seenWin = new Set();
    const quickWins = winCandidates
      .sort((a, b) => prioRank[b.priority] - prioRank[a.priority] || b.liftNum - a.liftNum)
      .filter(w => {
        const key = w.title.toLowerCase().trim();
        if (seenWin.has(key)) return false;
        seenWin.add(key);
        return true;
      })
      .slice(0, 3)
      .map(({ liftNum: _ignore, ...rest }) => rest);

    // Plain, constructive 1-line Persian writing summary anchored to CV writing quality.
    let roastLine;
    if (integrityDeduction >= 25) {
      roastLine = 'قبل از هر چیزی، خطای یکپارچگی متن را برطرف کنید تا سیستم رزومه‌خوان آن را رد نکند.';
    } else if (cvReadinessScore >= 85) {
      roastLine = 'ساختار و شواهد متن رزومه شفاف است؛ فقط هم‌پوشانی واژگان با شغل هدف را بازبینی کنید.';
    } else if (cvReadinessScore >= 70) {
      roastLine = 'پایهٔ نگارشی خوبی دارد، اما چند سابقه هنوز بدون نتیجه یا عدد واقعی نوشته شده‌اند.';
    } else if (impactAvailable && quantifiedCount === 0) {
      roastLine = 'متن فعلی بیشتر فهرست وظایف است؛ افزودن نتایج واقعی و قابل دفاع، تصویر روشن‌تری می‌دهد.';
    } else if (wordCount < 80) {
      roastLine = 'متن رزومه کوتاه است و جزئیات پروژه‌ها یا خروجی کارها در آن نوشته نشده است.';
    } else {
      roastLine = 'با تفکیک بخش‌ها و شروع جمله‌ها با افعال کنشی روشن، خوانایی رزومه بسیار بهتر می‌شود.';
    }

    return {
      score,
      baseScore,
      cvReadinessScore,
      integrityDeduction,
      grade,
      gradeLabel,
      tone,
      title: 'برآورد آمادگی رزومه',
      roastLine,
      language: langInfo.language,
      primaryLanguage: langInfo.primaryLanguage,
      strictExact,
      hasJob: Boolean(jobProfile),
      adCoverage,
      beforeAfter,
      wordCount,
      bulletCount,
      quantifiedCount,
      metrics: {
        quantifiedRatio: Number(quantifiedRatio.toFixed(2)),
        strongVerbRatio: Number(strongRatio.toFixed(2)),
        weakOpenerCount: weakOpeners.length,
        slopCount: slopHits.length,
        corroboratedSkillsRatio: corroboratedRatio === null ? null : Number(corroboratedRatio.toFixed(2)),
        listedSkillsCount: listedSkillsSet.size,
        corroboratedSkillsCount: corroboratedCount
      },
      dimensions,
      contributingCategories,
      slopHits: slopHits.slice(0, 10),
      weakOpeners: weakOpeners.slice(0, 10),
      integrityFlags,
      gentleNotices,
      sectionsFound: parsed.found,
      sectionsMissing,
      jobMatch,
      lineFeedback,
      quickWins,
      strengths: finalStrengths,
      truthNotice
    };
  }

  // --- Zero-Fabrication Job Bullet Tailoring Engine ---
  function tailorBullets(resumeText, job, options = {}) {
    const raw = String(resumeText ?? '').slice(0, MAX_INPUT_CHARS);
    const langInfo = detectLanguage(raw);
    const isEn = options?.lang === 'en' || (options?.lang !== 'fa' && (langInfo.en > langInfo.fa * 1.4 || (langInfo.fa === 0 && langInfo.en > 0)));
    const lang = isEn ? 'en' : 'fa';

    const jobProfile = extractJobProfile(job);
    const disclaimer = isEn
      ? 'Zero-fabrication rule: Only fill bracketed [placeholders] with real numbers you can defend in an interview (use ~ for honest estimates). Never add skills you have not used.'
      : 'قانون عدم جعل کارچین: مقادیر داخل کروشه [...] را فقط با اعداد واقعی و قابل دفاع (یا برآورد تقریبی با علامت ~) پر کنید. مهارتی را که تجربه واقعی ندارید اضافه نکنید.';

    if (!countWords(raw) || !jobProfile) {
      return {
        language: lang,
        jobTitle: jobProfile?.title || '',
        company: jobProfile?.company || '',
        directMatches: [],
        adjacentMatches: [],
        missingKeywords: [],
        tailoredBullets: [],
        interviewTip: isEn
          ? 'Paste both your resume text and a target job posting to generate truthful XYZ scaffolds.'
          : 'برای ساخت پیشنهادهای بازنویسی، هم متن رزومه و هم اطلاعات آگهی هدف را وارد کنید.',
        disclaimer
      };
    }

    const strictExact = Boolean(options?.strictExact);
    const scan = extractSkillStatusFromText(raw, strictExact);
    const evalLines = getEvaluatedLines(scan.parsed);

    const directMatches = [];
    const adjacentMatches = [];
    const missingKeywords = [];

    for (const ts of jobProfile.targetSkills) {
      const found = scan.verified.get(ts.canonKey);
      if (found) {
        directMatches.push({
          skill: ts.label,
          matchType: found.matchType,
          evidenceLine: found.evidenceLine.slice(0, 160),
          inExperience: found.inExp
        });
        continue;
      }
      if (!ts.knownEntry && paddedMatchText(raw).includes(' ' + ts.canonKey + ' ')) {
        const hitLine = evalLines.find(l => paddedMatchText(l.text).includes(' ' + ts.canonKey + ' '))?.text || '';
        directMatches.push({ skill: ts.label, matchType: 'exact', evidenceLine: hitLine.slice(0, 160), inExperience: Boolean(hitLine) });
        continue;
      }
      const adjSet = ADJACENCY.get(ts.canonKey);
      let adjHit = null;
      if (adjSet) {
        for (const adjKey of adjSet) {
          const hit = scan.verified.get(adjKey);
          if (hit) {
            adjHit = hit;
            break;
          }
        }
      }
      if (adjHit) {
        adjacentMatches.push({
          skill: ts.label,
          via: adjHit.entry.canon,
          evidenceLine: adjHit.evidenceLine.slice(0, 160)
        });
      } else {
        missingKeywords.push({
          skill: ts.label,
          label: MISSING_LABEL_FA,
          note: isEn ? 'Not seen in resume text' : MISSING_LABEL_FA
        });
      }
    }

    // Build 3–5 Zero-Fabrication XYZ Scaffolds anchored strictly to REAL lines & skills!
    const tailored = [];
    const usedLines = new Set();

    const extractShortSubject = line => {
      const cleaned = line.replace(/^[•●▪◦\-–—*\s]+/, '').trim();
      const words = cleaned.split(/\s+/);
      return words.length <= 10 ? cleaned : words.slice(0, 10).join(' ') + '…';
    };

    // 1) Rewrite bullets for real resume lines overlapping direct job skills.
    for (const dm of directMatches) {
      if (tailored.length >= 3) break;
      const line = dm.evidenceLine && !usedLines.has(dm.evidenceLine) ? dm.evidenceLine : '';
      if (line) usedLines.add(line);
      const subject = line ? extractShortSubject(line) : dm.skill;
      const scaffold = isEn
        ? `Built/improved [specific artifact from: "${subject}"] using ${dm.skill} for [real user/team scale], improving [metric] from [before] to [after] (~confirmed).`
        : `با استفاده از ${dm.skill} در «${subject}»، [خروجی مشخص کار] را پیاده‌سازی/بهبود دادم؛ [معیار واقعی مثل زمان پاسخ یا نرخ خطا] از [مقدار قبلی] به [مقدار جدید] (~برآورد واقعی) رسید.`;
      tailored.push({
        index: tailored.length + 1,
        sourceLine: line || null,
        anchoredSkills: [dm.skill],
        targetSkill: dm.skill,
        mode: 'rewrite',
        scaffold,
        metricPrompt: metricPromptFor(line, dm.skill, lang),
        placeholders: isEn
          ? ['[real user/team scale]', '[metric]', '[before]', '[after]']
          : ['[خروجی مشخص کار]', '[معیار واقعی مثل زمان پاسخ یا نرخ خطا]', '[مقدار قبلی]', '[مقدار جدید]']
      });
    }

    // 2) Adjacent-skill bridges (transferable evidence without falsely claiming targetSkill!).
    for (const am of adjacentMatches) {
      if (tailored.length >= 4) break;
      const line = am.evidenceLine && !usedLines.has(am.evidenceLine) ? am.evidenceLine : '';
      if (line) usedLines.add(line);
      const scaffold = isEn
        ? `Applied ${am.via} in [real project/task] achieving [real measurable result]; transferable foundation aligned with this role's ${am.skill} workflow (confirm familiarity truthfully before mentioning ${am.skill}).`
        : `با ${am.via} در [پروژه یا وظیفه واقعی] به [نتیجه واقعی شما، مثلاً ٪ کاهش خطا یا صرفه‌جویی زمانی] رسیدم (تجربه نزدیک و قابل انتقال برای آشنایی سریع با ${am.skill}؛ فقط اگر واقعاً کار کرده‌اید نام ${am.skill} را مستقیم بیاورید).`;
      tailored.push({
        index: tailored.length + 1,
        sourceLine: line || null,
        anchoredSkills: [am.via],
        targetSkill: am.skill,
        mode: 'adjacent_bridge',
        scaffold,
        metricPrompt: metricPromptFor(line, am.skill, lang),
        placeholders: isEn
          ? ['[real project/task]', '[real measurable result]']
          : ['[پروژه یا وظیفه واقعی]', '[نتیجه واقعی شما، مثلاً ٪ کاهش خطا یا صرفه‌جویی زمانی]']
      });
    }

    // 3) Fill up to 3–5 from remaining real experience lines (weak/unquantified first!).
    const remainingLines = evalLines
      .filter(l => !usedLines.has(l.text))
      .sort((a, b) => Number(detectMetrics(a.text).hasMetric) - Number(detectMetrics(b.text).hasMetric));

    for (const item of remainingLines) {
      if (tailored.length >= 5) break;
      if (tailored.length >= 3 && detectMetrics(item.text).hasMetric) break;
      usedLines.add(item.text);
      const subject = extractShortSubject(item.text);
      const realSkillsInLine = [];
      for (const [ck, v] of scan.verified.entries()) {
        if (paddedMatchText(item.text).includes(' ' + ck + ' ')) realSkillsInLine.push(v.entry.canon);
      }
      const scaffold = isEn
        ? `[Plain action verb: Built/Reduced/Automated] ${subject} for [real user/team scale], changing [metric] by [real % or count] (~confirmed).`
        : `[فعل کنشی ساده: ساختم/کاهش دادم/خودکار کردم] «${subject}» برای [تعداد کاربر یا تیم واقعی]، که منجر به [تغییر قابل اندازه‌گیری، مثلاً ٪ بهبود یا ساعت صرفه‌جویی] شد.`;
      tailored.push({
        index: tailored.length + 1,
        sourceLine: item.text.slice(0, 180),
        anchoredSkills: realSkillsInLine.slice(0, 3),
        targetSkill: jobProfile.title || '',
        mode: 'role_scaffold',
        scaffold,
        metricPrompt: metricPromptFor(item.text, jobProfile.title, lang),
        placeholders: isEn
          ? ['[Plain action verb: Built/Reduced/Automated]', '[real user/team scale]', '[metric]', '[real % or count]']
          : ['[فعل کنشی ساده: ساختم/کاهش دادم/خودکار کردم]', '[تعداد کاربر یا تیم واقعی]', '[تغییر قابل اندازه‌گیری، مثلاً ٪ بهبود یا ساعت صرفه‌جویی]']
      });
    }

    // 4) Guarantee a useful scaffold if resume had skills/summary but fewer than 3 experience lines.
    if (tailored.length === 0) {
      const topReal = [...scan.verified.values()].slice(0, 2).map(v => v.entry.canon);
      const skillText = topReal.length ? topReal.join(' / ') : (isEn ? '[your real skill]' : '[مهارت واقعی شما]');
      tailored.push({
        index: 1,
        sourceLine: null,
        anchoredSkills: topReal,
        targetSkill: jobProfile.title || '',
        mode: 'role_scaffold',
        scaffold: isEn
          ? `Delivered [concrete project/output] using ${skillText} for [real audience/scale], resulting in [real measurable outcome] (~confirmed).`
          : `با استفاده از ${skillText}، [خروجی یا پروژه واقعی] را برای [مقیاس یا تیم واقعی] تحویل دادم که [نتیجه واقعی قابل سنجش] به همراه داشت.`,
        metricPrompt: metricPromptFor('', jobProfile.title, lang),
        placeholders: isEn
          ? ['[concrete project/output]', '[real audience/scale]', '[real measurable outcome]']
          : ['[خروجی یا پروژه واقعی]', '[مقیاس یا تیم واقعی]', '[نتیجه واقعی قابل سنجش]']
      });
    }

    let interviewTip;
    if (missingKeywords.length > 0 && directMatches.length > 0) {
      const topMiss = missingKeywords.slice(0, 2).map(m => m.skill).join(isEn ? ', ' : ' و ');
      interviewTip = isEn
        ? `Highlight your proven ${directMatches[0].skill} work first, and prepare an honest learning/transferability answer for ${topMiss} (not seen in resume text).`
        : `در مصاحبه ابتدا روی شواهد واقعی «${directMatches[0].skill}» تمرکز کنید و برای «${topMiss}» که در متن رزومه دیده نشد، یک مثال صادقانه از تجربه نزدیک یا مسیر یادگیری آماده داشته باشید.`;
    } else if (adjacentMatches.length > 0) {
      interviewTip = isEn
        ? `Connect your real ${adjacentMatches[0].via} experience directly to the role's ${adjacentMatches[0].skill} needs using concrete tradeoffs you handled.`
        : `تجربه واقعی خود با «${adjacentMatches[0].via}» را از طریق تصمیم‌ها و مسائل مشابه به نیاز آگهی در «${adjacentMatches[0].skill}» وصل کنید.`;
    } else {
      interviewTip = isEn
        ? 'Prepare one concrete 60-second story (problem, action, real result) for each direct match above.'
        : 'برای هر تطبیق مستقیم بالا، یک داستان ۶۰ ثانیه‌ای شامل مسئله، اقدام واقعی و نتیجه قابل سنجش آماده کنید.';
    }

    return {
      language: lang,
      jobTitle: jobProfile.title,
      company: jobProfile.company,
      directMatches,
      adjacentMatches,
      missingKeywords: missingKeywords.slice(0, 12),
      tailoredBullets: tailored.slice(0, 5),
      interviewTip,
      disclaimer
    };
  }

  // --- Safe, RTL-Native, Accessible HTML Renderer ---
  const STATUS_LABELS = {
    strong: 'قوی',
    improve: 'قابل تقویت',
    weak: 'نیاز به بازنویسی'
  };

  const PRIORITY_LABELS = {
    critical: 'اولویت فوری',
    high: 'اثر بالا',
    medium: 'اثر متوسط',
    low: 'پیشنهادی'
  };

  const toneAttr = tone => {
    if (tone === 'strong') return 'ok';
    if (tone === 'good') return 'cobalt';
    if (tone === 'warn') return 'warn';
    return 'err';
  };

  const toneVar = tone => {
    if (tone === 'strong') return 'var(--match-ink, var(--ok-fg, #073B20))';
    if (tone === 'good') return 'var(--accent, var(--ok-fg, #0044E8))';
    if (tone === 'warn') return 'var(--gap-ink, var(--warn-fg, #692205))';
    return 'var(--gap-ink, var(--err, #692205))';
  };

  const radialOffsetFor = pct => {
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    return (RING_CIRCUMFERENCE * (1 - clamped / 100)).toFixed(2);
  };

  const isBrowserReducedMotion = () => {
    if (typeof window === 'undefined') return true;
    try {
      return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    } catch {
      return false;
    }
  };

  const hydrateRoastSection = section => {
    if (!section || section.getAttribute('data-v6-hydrated') === '1') return;
    section.setAttribute('data-v6-hydrated', '1');
    const circles = section.querySelectorAll('circle.kc-ring-fill[data-roast-radial]');
    const reduced = isBrowserReducedMotion();
    circles.forEach((circle, i) => {
      const attrIdx = Number(circle.getAttribute('data-roast-radial'));
      const idx = Number.isFinite(attrIdx) ? attrIdx : i;
      const rawOffset = Number(circle.getAttribute('data-radial-offset'));
      const targetOffset = Number.isFinite(rawOffset) ? rawOffset.toFixed(2) : String(RING_CIRCUMFERENCE);
      circle.style.strokeDasharray = String(RING_CIRCUMFERENCE);
      circle.style.strokeDashoffset = targetOffset;
      if (reduced || typeof circle.animate !== 'function') return;
      try {
        circle.animate(
          [
            { strokeDashoffset: String(RING_CIRCUMFERENCE) },
            { strokeDashoffset: targetOffset }
          ],
          {
            duration: 420,
            delay: idx * 70,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'backwards'
          }
        );
      } catch {}
    });
  };

  const hydratePendingRoastRoots = () => {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    const sections = document.querySelectorAll('.kc-roast-v6:not([data-v6-hydrated="1"])');
    sections.forEach(hydrateRoastSection);
  };

  let browserListenersBound = false;
  const ensureBrowserRoastWiring = () => {
    if (browserListenersBound) return;
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (typeof document.addEventListener !== 'function') return;
    browserListenersBound = true;

    document.addEventListener('click', e => {
      const target = e.target;
      const chip = target && typeof target.closest === 'function'
        ? target.closest('[data-roast-insert-skill]')
        : null;
      if (!chip) return;
      const skill = String(chip.getAttribute('data-roast-insert-skill') || '').trim();
      if (!skill) return;
      const scope = (typeof chip.closest === 'function' && (chip.closest('.kc-roast-before-after') || chip.closest('.kc-roast'))) || document;
      const ta = scope && typeof scope.querySelector === 'function'
        ? scope.querySelector('.kc-roast-edit-after')
        : null;
      if (!ta) return;

      const snippet = `\n• استفاده از ${skill} برای [...] با نتیجهٔ قابل اندازه‌گیری [...]`;
      ta.value = String(ta.value ?? '') + snippet;
      chip.setAttribute('data-inserted', 'true');

      try {
        ta.focus({ preventScroll: true });
        if (typeof ta.setSelectionRange === 'function') {
          ta.setSelectionRange(ta.value.length, ta.value.length);
        }
      } catch {}
      try {
        if (typeof Event === 'function') {
          ta.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } catch {}

      if (!isBrowserReducedMotion() && typeof ta.animate === 'function') {
        try {
          ta.animate(
            [
              { transform: 'scale(1)', boxShadow: '0 0 0 0px transparent' },
              { transform: 'scale(1.007)', boxShadow: '0 0 0 3px var(--accent, #0044E8)' },
              { transform: 'scale(1)', boxShadow: '0 0 0 0px transparent' }
            ],
            { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        } catch {}
      }
    });

    if (typeof MutationObserver === 'function') {
      const attachObserver = () => {
        const host = typeof document.getElementById === 'function' ? document.getElementById('kc-roast-body') : null;
        if (!host) return;
        try {
          const obs = new MutationObserver(() => hydratePendingRoastRoots());
          obs.observe(host, { childList: true, subtree: false });
        } catch {}
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', attachObserver, { once: true });
      } else {
        attachObserver();
      }
    }
  };

  ensureBrowserRoastWiring();

  const scheduleBrowserRoastHydration = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    ensureBrowserRoastWiring();
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(hydratePendingRoastRoots);
    } else {
      Promise.resolve().then(hydratePendingRoastRoots);
    }
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(hydratePendingRoastRoots);
    }
  };

  const formatBdiText = s => escHtml(s).replace(/&(?:amp|lt|gt|quot|#39);|(?<![A-Za-z0-9&])((?:\.NET|[A-Za-z][A-Za-z0-9+#.\-/]*)(?:\s+[A-Za-z0-9+#.\-/]+)*)/gi, (m, lat) => {
    if (!lat) return m;
    const trimmed = lat.replace(/[.\-/]+$/, '');
    if (trimmed.length < 2) return m;
    const tail = lat.slice(trimmed.length);
    return `<bdi>${trimmed}</bdi>${tail}`;
  });

  const PURPOSE_BANNER_FA = 'هدف این بخش: کمک به شفاف‌تر نوشتن سوابق واقعی رزومه برای خوانندهٔ انسانی و سیستم‌های غربالگری — نه پیش‌بینی شانس استخدام.';

  const ROAST_V6_STYLE = `<style class="kc-roast-v6-style">
#karchin .kc-roast-v6,.kc-roast-v6{display:grid;gap:14px;color:var(--ink,#0B1219);font-variant-numeric:tabular-nums}
#karchin .kc-roast-v6 .kc-roast-purpose,.kc-roast-v6 .kc-roast-purpose{margin:0;padding:10px 13px;border-radius:6px;background:var(--surface-2,#F4F6F9);color:var(--ink,#0B1219);border:1.5px solid var(--line,#CFD7E2);border-inline-start:3.5px solid var(--accent,var(--brand,#0044E8));font-weight:700;line-height:1.7}
#karchin .kc-roast-v6 .kc-roast-triad,.kc-roast-v6 .kc-roast-triad{display:grid;grid-template-columns:repeat(auto-fit,minmax(204px,1fr));gap:10px;align-items:stretch}
#karchin .kc-roast-v6 .kc-roast-card,.kc-roast-v6 .kc-roast-card{padding:13px;border-radius:8px;background:var(--surface,#FFFFFF);border:1.5px solid var(--line,#CFD7E2);display:grid;gap:10px;align-content:start}
#karchin .kc-roast-v6 .kc-roast-card-top,.kc-roast-v6 .kc-roast-card-top{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
#karchin .kc-roast-v6 .kc-roast-card-top h3,.kc-roast-v6 .kc-roast-card-top h3{margin:0;font-size:0.875rem;font-weight:800;color:var(--ink,#0B1219);line-height:1.45}
#karchin .kc-roast-v6 .kc-roast-kicker,.kc-roast-v6 .kc-roast-kicker{font-size:0.75rem;font-weight:700;padding:2px 7px;border-radius:4px;background:var(--surface-2,#F4F6F9);color:var(--ink-2,var(--muted,#425062));border:1px solid var(--line,#CFD7E2)}
#karchin .kc-roast-v6 .kc-roast-card-ringrow,.kc-roast-v6 .kc-roast-card-ringrow{display:flex;align-items:center;gap:11px;min-width:0}
#karchin .kc-roast-v6 .kc-ring.kc-ring--compact,.kc-roast-v6 .kc-ring.kc-ring--compact{position:relative;width:64px;height:64px;flex-shrink:0;display:grid;place-items:center}
#karchin .kc-roast-v6 .kc-ring-svg,.kc-roast-v6 .kc-ring-svg{width:64px;height:64px;transform:rotate(-90deg);overflow:visible}
#karchin .kc-roast-v6 .kc-ring-track,.kc-roast-v6 .kc-ring-track{fill:none;stroke:var(--line,#CFD7E2);stroke-width:5.5}
#karchin .kc-roast-v6 .kc-ring-fill,.kc-roast-v6 .kc-ring-fill{fill:none;stroke:var(--accent,var(--brand,#0044E8));stroke-width:5.5;stroke-linecap:round;stroke-dasharray:163.36}
#karchin .kc-roast-v6 .kc-ring[data-tone="ok"] .kc-ring-fill,.kc-roast-v6 .kc-ring[data-tone="ok"] .kc-ring-fill{stroke:var(--match-ink,var(--ok,#073B20))}
#karchin .kc-roast-v6 .kc-ring[data-tone="cobalt"] .kc-ring-fill,.kc-roast-v6 .kc-ring[data-tone="cobalt"] .kc-ring-fill{stroke:var(--accent,var(--brand,#0044E8))}
#karchin .kc-roast-v6 .kc-ring[data-tone="warn"] .kc-ring-fill,#karchin .kc-roast-v6 .kc-ring[data-tone="err"] .kc-ring-fill,.kc-roast-v6 .kc-ring[data-tone="warn"] .kc-ring-fill,.kc-roast-v6 .kc-ring[data-tone="err"] .kc-ring-fill{stroke:var(--gap-ink,var(--warn-fg,#692205))}
#karchin .kc-roast-v6 .kc-ring[data-tone="muted"] .kc-ring-fill,.kc-roast-v6 .kc-ring[data-tone="muted"] .kc-ring-fill{stroke:var(--ink-2,var(--muted,#425062))}
#karchin .kc-roast-v6 .kc-ring-score,.kc-roast-v6 .kc-ring-score{position:absolute;font-size:0.88rem;font-weight:900;color:var(--ink,#0B1219);font-variant-numeric:tabular-nums;line-height:1}
#karchin .kc-roast-v6 .kc-roast-card-meta,.kc-roast-v6 .kc-roast-card-meta{display:grid;gap:2px;min-width:0;font-size:0.875rem;color:var(--ink,#0B1219)}
#karchin .kc-roast-v6 .kc-roast-card-val,.kc-roast-v6 .kc-roast-card-val{font-size:0.96rem;font-weight:800;color:var(--ink,#0B1219);line-height:1.45}
#karchin .kc-roast-v6 .kc-roast-card-sub,.kc-roast-v6 .kc-roast-card-sub{margin:0;font-size:0.8125rem;font-weight:700;color:var(--ink-2,var(--muted,#425062));line-height:1.5}
#karchin .kc-roast-v6 .kc-roast-dim-note,#karchin .kc-roast-v6 .kc-roast-muted,#karchin .kc-roast-v6 .kc-roast-quip,#karchin .kc-roast-v6 .kc-roast-reason,.kc-roast-v6 .kc-roast-dim-note,.kc-roast-v6 .kc-roast-muted,.kc-roast-v6 .kc-roast-quip,.kc-roast-v6 .kc-roast-reason{color:var(--ink-2,var(--muted,#425062));font-size:0.875rem;line-height:1.65;margin:0}
#karchin .kc-roast-v6 .kc-roast-dim,.kc-roast-v6 .kc-roast-dim{padding:10px 12px;border-radius:6px;background:var(--surface-2,#F4F6F9);border:1px solid var(--line,#CFD7E2);display:grid;gap:6px}
#karchin .kc-roast-v6 .kc-roast-bar,.kc-roast-v6 .kc-roast-bar{height:6px;border-radius:99px;background:var(--line,#CFD7E2);overflow:hidden}
#karchin .kc-roast-v6 .kc-roast-ba-before,.kc-roast-v6 .kc-roast-ba-before{background:var(--surface-2,#F4F6F9);border:1.5px solid var(--line,#CFD7E2);border-radius:8px;padding:12px}
#karchin .kc-roast-v6 .kc-roast-ba-after,.kc-roast-v6 .kc-roast-ba-after{background:var(--surface,#FFFFFF);border:1.5px solid var(--line,#CFD7E2);border-radius:8px;padding:12px;display:grid;gap:10px}
#karchin .kc-roast-v6 .kc-roast-ba-label,.kc-roast-v6 .kc-roast-ba-label{font-size:0.8125rem;font-weight:800;color:var(--ink-2,var(--muted,#425062))}
#karchin .kc-roast-v6 .kc-roast-edit-after,.kc-roast-v6 .kc-roast-edit-after{width:100%;min-height:92px;padding:10px 12px;border-radius:6px;border:1.5px solid var(--line,#CFD7E2);background:var(--surface-2,#F4F6F9);color:var(--ink,#0B1219);font-weight:600;line-height:1.75;resize:vertical}
#karchin .kc-roast-v6 .kc-roast-edit-after:focus,.kc-roast-v6 .kc-roast-edit-after:focus{outline:2px solid var(--accent,var(--brand,#0044E8));outline-offset:1px;border-color:var(--accent,var(--brand,#0044E8));background:var(--surface,#FFFFFF)}
#karchin .kc-roast-v6 .kc-roast-quick-insert,.kc-roast-v6 .kc-roast-quick-insert{display:grid;gap:6px;padding:9px 10px;border-radius:6px;background:var(--surface-2,#F4F6F9);border:1px dashed var(--line,#CFD7E2)}
#karchin .kc-roast-v6 .kc-roast-quick-label,.kc-roast-v6 .kc-roast-quick-label{font-size:0.8125rem;font-weight:700;color:var(--ink-2,var(--muted,#425062));line-height:1.5}
#karchin .kc-roast-v6 .kc-roast-quick-chips,.kc-roast-v6 .kc-roast-quick-chips{display:flex;flex-wrap:wrap;gap:6px}
#karchin .kc-roast-v6 .kc-roast-insert-chip,.kc-roast-v6 .kc-roast-insert-chip{display:inline-flex;align-items:center;gap:5px;min-height:38px;padding:5px 11px;border-radius:6px;border:1.5px solid var(--line,#CFD7E2);background:var(--gap-bg,var(--amber-bg,#FDE5D7));color:var(--gap-ink,var(--amber-ink,#692205));font:700 0.8125rem/1.4 inherit;cursor:pointer}
#karchin .kc-roast-v6 .kc-roast-insert-chip:hover,.kc-roast-v6 .kc-roast-insert-chip:hover{border-color:var(--accent,var(--brand,#0044E8))}
#karchin .kc-roast-v6 .kc-roast-insert-chip[data-inserted="true"],.kc-roast-v6 .kc-roast-insert-chip[data-inserted="true"]{background:var(--match-bg,var(--trace-bg,#D6F5E3));color:var(--match-ink,var(--trace-ink,#073B20))}
#karchin .kc-roast-v6 .kc-roast-insert-chip:focus-visible,.kc-roast-v6 .kc-roast-insert-chip:focus-visible{outline:2px solid var(--accent,var(--brand,#0044E8));outline-offset:2px}
#karchin .kc-roast-v6 .kc-roast-copy-btn,.kc-roast-v6 .kc-roast-copy-btn{min-height:42px;padding:6px 14px;border-radius:6px;border:1.5px solid var(--ink,#0B1219);background:var(--surface-2,#F4F6F9);color:var(--ink,#0B1219);font-size:0.875rem;font-weight:800;cursor:pointer}
#karchin .kc-roast-v6 .kc-roast-copy-btn:hover,.kc-roast-v6 .kc-roast-copy-btn:hover{border-color:var(--accent,var(--brand,#0044E8));color:var(--accent,var(--brand,#0044E8))}
#karchin .kc-roast-v6 .kc-roast-prompt,.kc-roast-v6 .kc-roast-prompt{font-size:0.85rem;color:var(--accent,var(--brand,#0044E8));font-weight:700;margin:0;line-height:1.65}
#karchin .kc-roast-v6 .kc-roast-chip-hit,#karchin .kc-roast-v6 .kc-roast-badge-strong,.kc-roast-v6 .kc-roast-chip-hit,.kc-roast-v6 .kc-roast-badge-strong{background:var(--match-bg,var(--trace-bg,#D6F5E3));color:var(--match-ink,var(--trace-ink,#073B20))}
#karchin .kc-roast-v6 .kc-roast-chip-miss,#karchin .kc-roast-v6 .kc-roast-badge-improve,#karchin .kc-roast-v6 .kc-roast-badge-weak,.kc-roast-v6 .kc-roast-chip-miss,.kc-roast-v6 .kc-roast-badge-improve,.kc-roast-v6 .kc-roast-badge-weak{background:var(--gap-bg,var(--amber-bg,#FDE5D7));color:var(--gap-ink,var(--amber-ink,#692205))}
#karchin .kc-roast-v6 .kc-roast-chip-adj,.kc-roast-v6 .kc-roast-chip-adj{background:var(--surface-2,#F4F6F9);color:var(--ink,#0B1219);border:1px solid var(--line,#CFD7E2)}
#karchin .kc-roast-v6 .kc-roast-win,#karchin .kc-roast-v6 .kc-roast-line,.kc-roast-v6 .kc-roast-win,.kc-roast-v6 .kc-roast-line{background:var(--surface,#FFFFFF);border:1px solid var(--line,#CFD7E2);border-radius:6px}
#karchin .kc-roast-v6 .kc-roast-win,.kc-roast-v6 .kc-roast-win{border-inline-start:3.5px solid var(--accent,var(--brand,#0044E8))}
#karchin .kc-roast-v6 .kc-roast-win-critical,#karchin .kc-roast-v6 .kc-roast-win-high,.kc-roast-v6 .kc-roast-win-critical,.kc-roast-v6 .kc-roast-win-high{background:var(--gap-bg,var(--amber-bg,#FDE5D7));color:var(--gap-ink,var(--amber-ink,#692205));border-inline-start-color:var(--gap-ink,var(--amber-ink,#692205))}
#karchin .kc-roast-v6 .kc-roast-truth,.kc-roast-v6 .kc-roast-truth{padding:10px 12px;border-radius:6px;background:var(--surface-2,#F4F6F9);color:var(--ink-2,var(--muted,#425062));border:1px solid var(--line,#CFD7E2);font-size:0.85rem;line-height:1.7;margin:0}
</style>`;

  const resolveCvReadiness = report => {
    if (Number.isFinite(Number(report?.cvReadinessScore))) {
      return Math.max(0, Math.min(100, Math.round(Number(report.cvReadinessScore))));
    }
    let wSum = 0;
    let eSum = 0;
    for (const k of ['impact', 'writing', 'structure']) {
      const d = report?.dimensions?.[k];
      if (d?.available && d.score !== null && d.score !== undefined) {
        const w = Number(d.weight) || WEIGHTS[k] || 0;
        wSum += w;
        eSum += (Number(d.score) / 100) * w;
      }
    }
    if (wSum > 0) {
      const base = Math.round((eSum / wSum) * 100);
      const ded = Math.abs(Number(report?.integrityDeduction) || 0);
      return Math.max(0, Math.min(100, base - ded));
    }
    return Math.max(0, Math.min(100, Math.round(Number(report?.score) || 0)));
  };

  const renderRadialGaugeSvg = (idx, pct, tone, ariaLabel) => {
    const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    const offset = radialOffsetFor(safePct);
    return `<div class="kc-ring-wrap kc-ring kc-ring--compact" data-tone="${escHtml(tone)}" role="img" aria-label="${escHtml(ariaLabel)}">
          <svg class="kc-ring-svg" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle class="kc-ring-track" cx="32" cy="32" r="${RADIAL_R}" fill="none" stroke-width="5.5"></circle>
            <circle class="kc-ring-fill" data-roast-radial="${idx}" data-radial-offset="${offset}" cx="32" cy="32" r="${RADIAL_R}" fill="none" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="${offset}" style="stroke-dasharray:${RING_CIRCUMFERENCE};stroke-dashoffset:${offset};--pct:${safePct}"></circle>
          </svg>
          <span class="kc-ring-score kc-roast-num">${toFaDigits(safePct)}٪</span>
        </div>`;
  };

  function renderRoastHtml(report, options = {}) {
    if (!report || typeof report !== 'object') {
      return '<section class="kc-roast kc-roast-v6" dir="rtl" aria-label="گزارش بررسی رزومه"><p class="kc-roast-empty">گزارشی برای نمایش موجود نیست.</p></section>';
    }

    const cvScore = resolveCvReadiness(report);
    const cvGradeInfo = gradeFor(cvScore);
    const cvTone = toneAttr(cvGradeInfo.tone);
    const cvStatusLabel = escHtml(cvGradeInfo.gradeLabel || '');
    const title = escHtml(report.title || 'برآورد آمادگی رزومه');
    const roastLine = formatBdiText(report.roastLine || '');
    const ariaSummary = `شاخص نگارش متن رزومه: ${toFaDigits(cvScore)} از ۱۰۰ (${cvGradeInfo.gradeLabel || ''})`;

    const jobDim = report.dimensions?.jobAlignment;
    const jobAlignAvailable = Boolean(jobDim?.available && jobDim.score !== null && jobDim.score !== undefined);
    const jobAlignScore = jobAlignAvailable ? Math.max(0, Math.min(100, Math.round(Number(jobDim.score) || 0))) : null;
    const jobRingPct = jobAlignAvailable ? jobAlignScore : 0;
    const jobTone = jobAlignAvailable ? toneAttr(gradeFor(jobAlignScore).tone) : 'muted';
    const jobAlignDisplay = jobAlignAvailable ? `${toFaDigits(jobAlignScore)}٪ هم‌پوشانی` : 'شغل هدف انتخاب نشده';
    const jobAriaSummary = jobAlignAvailable
      ? `هم‌پوشانی کلیدواژه با شغل هدف: ${toFaDigits(jobAlignScore)} درصد`
      : 'هم‌پوشانی کلیدواژه با شغل هدف: شغل هدف انتخاب نشده';

    const dm = Array.isArray(report.jobMatch?.directMatches) ? report.jobMatch.directMatches : [];
    const am = Array.isArray(report.jobMatch?.adjacentMatches) ? report.jobMatch.adjacentMatches : [];
    const mk = Array.isArray(report.jobMatch?.missingKeywords) ? report.jobMatch.missingKeywords : [];
    const totalTargetSkills = dm.length + am.length + mk.length;
    const aliasCount = dm.filter(m => m.matchType === 'alias').length;

    let jobOverlapNote;
    if (!jobAlignAvailable) {
      jobOverlapNote = 'از داخل جزئیات یک آگهی روی «نقد ATS» بزنید تا هم‌پوشانی مستقیم و دوزبانهٔ مهارت‌ها با همان شغل سنجیده شود.';
    } else if (totalTargetSkills > 0) {
      jobOverlapNote = `${toFaDigits(dm.length)} از ${toFaDigits(totalTargetSkills)} مهارت فهرست‌شدهٔ آگهی به‌طور مستقیم${aliasCount > 0 ? ' یا با معادل دوزبانه' : ''} در متن رزومه دیده شد${am.length > 0 ? ` (+${toFaDigits(am.length)} مهارت نزدیک)` : ''}.`;
    } else {
      jobOverlapNote = 'فهرست مهارتی در آگهی ثبت نشده؛ این عدد فقط هم‌خوانی عنوان شغلی را نشان می‌دهد.';
    }

    const jobTargetSub = report.jobMatch && (report.jobMatch.title || report.jobMatch.company)
      ? `<p class="kc-roast-card-sub">${report.jobMatch.title ? `<bdi>${escHtml(report.jobMatch.title)}</bdi>` : ''}${report.jobMatch.title && report.jobMatch.company ? ' · ' : ''}${report.jobMatch.company ? formatBdiText(report.jobMatch.company) : ''}</p>`
      : '';

    const adCov = report.adCoverage && typeof report.adCoverage === 'object'
      ? report.adCoverage
      : computeAdCoverage(options?.job, extractJobProfile(options?.job), report.jobMatch);
    const adCovPct = Number.isFinite(Number(adCov?.pct))
      ? Math.max(0, Math.min(100, Math.round(Number(adCov.pct))))
      : adCov?.level === 'full' ? 100
      : adCov?.level === 'medium' ? 60
      : adCov?.level === 'thin' ? 25
      : 0;
    const adCovTone = adCov?.level === 'full'
      ? 'ok'
      : adCov?.level === 'medium'
        ? 'cobalt'
        : adCov?.level === 'thin'
          ? 'warn'
          : 'muted';
    const adCovAria = `پوشش دادهٔ آگهی: ${toFaDigits(adCovPct)} درصد (${adCov?.label || ''})`;

    const tailor = options?.tailor;
    const tb0 = tailor && Array.isArray(tailor.tailoredBullets) && tailor.tailoredBullets.length
      ? tailor.tailoredBullets[0]
      : null;
    const fallbackFeedbackLine = Array.isArray(report.lineFeedback) && report.lineFeedback.length
      ? (report.lineFeedback.find(lf => lf.status === 'weak' || lf.status === 'improve') || report.lineFeedback[0])?.line || ''
      : '';
    const baBefore = String(tb0?.sourceLine || report.beforeAfter?.before || fallbackFeedbackLine || '').trim();
    const baAfter = String(tb0?.scaffold || report.beforeAfter?.after || '').trim();
    const baPrompt = String(tb0?.metricPrompt || report.beforeAfter?.metricPrompt || '').trim();

    const quickSkillCandidates = [];
    const pushQuickSkill = rawSkill => {
      const s = String(rawSkill ?? '').trim();
      if (!s || s.length > 48) return;
      const k = compactKey(s);
      if (!k) return;
      if (!quickSkillCandidates.some(existing => compactKey(existing) === k)) {
        quickSkillCandidates.push(s);
      }
    };
    for (const item of mk) pushQuickSkill(item?.skill ?? item);
    if (Array.isArray(tailor?.missingKeywords)) {
      for (const item of tailor.missingKeywords) pushQuickSkill(item?.skill ?? item);
    }
    for (const item of am) pushQuickSkill(item?.skill ?? item);
    if (Array.isArray(tailor?.adjacentMatches)) {
      for (const item of tailor.adjacentMatches) pushQuickSkill(item?.skill ?? item);
    }
    if (quickSkillCandidates.length === 0 && options?.job && typeof options.job === 'object') {
      for (const s of [
        ...(Array.isArray(options.job.requiredSkills) ? options.job.requiredSkills : []),
        ...(Array.isArray(options.job.skills) ? options.job.skills : []),
        ...(Array.isArray(options.job.preferredSkills) ? options.job.preferredSkills : [])
      ]) pushQuickSkill(s);
    }
    if (quickSkillCandidates.length === 0) {
      for (const item of dm) pushQuickSkill(item?.skill ?? item);
    }
    const quickInsertSkills = quickSkillCandidates.slice(0, 5);

    const quickInsertHtml = quickInsertSkills.length
      ? `<div class="kc-roast-quick-insert" role="group" aria-label="افزودن سریع مهارت‌های کسرشده یا هدف با جای خالی">
                <span class="kc-roast-quick-label">افزودن سریع قالب مهارت به متن بالا (فقط در صورت تجربهٔ واقعی؛ جای خالی [...] را خودتان پر کنید):</span>
                <div class="kc-roast-quick-chips">
                  ${quickInsertSkills.map(sk => `<button type="button" class="kc-roast-insert-chip" data-roast-insert-skill="${escHtml(sk)}"><span aria-hidden="true">+</span> <bdi>${escHtml(sk)}</bdi></button>`).join('')}
                </div>
              </div>`
      : '';

    const beforeAfterHtml = baBefore && baAfter
      ? `<div class="kc-roast-block kc-roast-before-after">
          <h3>نمونهٔ بازنویسی یک سابقه (بدون جعل عدد)</h3>
          <div class="kc-roast-ba-grid">
            <div class="kc-roast-ba-box kc-roast-ba-before">
              <span class="kc-roast-ba-label">قبل (جملهٔ فعلی در رزومه)</span>
              <p class="kc-roast-quote" dir="auto">${escHtml(baBefore)}</p>
            </div>
            <div class="kc-roast-ba-box kc-roast-ba-after">
              <label class="kc-roast-ba-field">
                <span class="kc-roast-ba-label">بعد (قالب قابل ویرایش بدون جعل عدد)</span>
                <textarea class="kc-roast-edit-after" rows="3" dir="auto">${escHtml(baAfter)}</textarea>
              </label>
              ${quickInsertHtml}
              ${baPrompt ? `<p class="kc-roast-prompt">راهنمای جای‌گذاری عدد واقعی: ${formatBdiText(baPrompt)}</p>` : ''}
              <div class="kc-roast-ba-actions">
                <button type="button" class="kc-roast-copy-btn" data-roast-copy-after>کپی جملهٔ ویرایش‌شده</button>
                <span class="kc-roast-copy-status" data-roast-copy-status role="status" aria-live="polite"></span>
              </div>
            </div>
          </div>
          ${tailor?.interviewTip ? `<p class="kc-roast-dim-note"><strong>نکتهٔ مصاحبه:</strong> ${formatBdiText(tailor.interviewTip)}</p>` : ''}
        </div>`
      : '';

    const dimOrder = ['impact', 'writing', 'structure'];
    const dimRows = dimOrder.map(id => {
      const d = report.dimensions?.[id];
      if (!d) return '';
      if (!d.available) {
        return `<div class="kc-roast-dim kc-roast-dim-off">
          <div class="kc-roast-dim-head"><span>${escHtml(d.label)}</span><span class="kc-roast-muted">${escHtml(d.reason || 'غیرقابل محاسبه')}</span></div>
        </div>`;
      }
      const val = Math.max(0, Math.min(100, Math.round(Number(d.score) || 0)));
      const dTone = toneAttr(d.status);
      return `<div class="kc-roast-dim">
        <div class="kc-roast-dim-head">
          <span>${escHtml(d.label)}</span>
          <strong class="kc-roast-num">${toFaDigits(val)}٪</strong>
        </div>
        <div class="kc-roast-bar" role="progressbar" aria-valuenow="${val}" aria-valuemin="0" aria-valuemax="100" aria-label="${escHtml(d.label)}: ${toFaDigits(val)} درصد">
          <span class="kc-roast-bar-fill kc-roast-bar-${dTone}" data-tone="${dTone}" style="width:${val}%;background:${toneVar(d.status)}"></span>
        </div>
        ${d.reason ? `<p class="kc-roast-dim-note">${formatBdiText(d.reason)}</p>` : ''}
      </div>`;
    }).join('');

    const deduction = Math.abs(Number(report.integrityDeduction) || 0);
    const integrityHtml = Array.isArray(report.integrityFlags) && report.integrityFlags.length
      ? `<div class="kc-roast-block kc-roast-alert" role="alert">
          <h3>هشدارهای یکپارچگی متن (<bdi dir="ltr">-${toFaDigits(deduction)}</bdi>)</h3>
          <ul class="kc-roast-list">
            ${report.integrityFlags.map(f => `<li><strong>${escHtml(f.label)}</strong> · ${formatBdiText(f.detail)}${f.quote ? ` <q dir="auto">${escHtml(f.quote)}</q>` : ''}</li>`).join('')}
          </ul>
        </div>`
      : '';

    const noticesHtml = Array.isArray(report.gentleNotices) && report.gentleNotices.length
      ? `<div class="kc-roast-block kc-roast-notices">
          <h3>نکات تکمیلی</h3>
          <ul class="kc-roast-list">
            ${report.gentleNotices.map(n => `<li>${formatBdiText(n.label)}</li>`).join('')}
          </ul>
        </div>`
      : '';

    const winsHtml = Array.isArray(report.quickWins) && report.quickWins.length
      ? `<div class="kc-roast-block">
          <h3>اولویت‌های اصلاح نگارش</h3>
          <ol class="kc-roast-wins">
            ${report.quickWins.map(w => `<li class="kc-roast-win kc-roast-win-${escHtml(w.priority || 'medium')}">
              <div class="kc-roast-win-top">
                <strong>${formatBdiText(w.title)}</strong>
                <span class="kc-roast-muted">${escHtml(PRIORITY_LABELS[w.priority] || '')}</span>
              </div>
              <p>${formatBdiText(w.detail)}</p>
            </li>`).join('')}
          </ol>
        </div>`
      : '';

    const strengthsHtml = Array.isArray(report.strengths) && report.strengths.length
      ? `<div class="kc-roast-block">
          <h3>نقاط قوت فعلی</h3>
          <ul class="kc-roast-strengths">
            ${report.strengths.map(s => `<li>${formatBdiText(s)}</li>`).join('')}
          </ul>
        </div>`
      : '';

    const jobMatchHtml = report.jobMatch
      ? `<div class="kc-roast-block kc-roast-job">
          <h3>جزئیات کلیدواژه‌های آگهی هدف${report.jobMatch.title ? `: <bdi>${escHtml(report.jobMatch.title)}</bdi>` : ''}</h3>
          <div class="kc-roast-tags">
            ${dm.map(m => `<span class="kc-roast-chip kc-roast-chip-hit"><bdi>${escHtml(m.skill)}</bdi> · ${m.matchType === 'exact' ? 'دقیق' : 'دوزبانه'}</span>`).join('')}
            ${am.map(m => `<span class="kc-roast-chip kc-roast-chip-adj"><bdi>${escHtml(m.skill)}</bdi> · نزدیک به <bdi>${escHtml(m.via)}</bdi></span>`).join('')}
            ${mk.map(m => `<span class="kc-roast-chip kc-roast-chip-miss"><bdi>${escHtml(m.skill)}</bdi> · ${escHtml(m.label || MISSING_LABEL_FA)}</span>`).join('')}
          </div>
        </div>`
      : '';

    const lineHtml = Array.isArray(report.lineFeedback) && report.lineFeedback.length
      ? `<div class="kc-roast-block">
          <h3>بررسی خط‌به‌خط سوابق</h3>
          <ul class="kc-roast-lines">
            ${report.lineFeedback.map(lf => {
              const st = STATUS_LABELS[lf.status] ? lf.status : 'improve';
              return `<li class="kc-roast-line kc-roast-line-${st}">
                <div class="kc-roast-line-head">
                  <span class="kc-roast-badge kc-roast-badge-${st}">${STATUS_LABELS[st]}</span>
                </div>
                <p class="kc-roast-quote" dir="auto">${escHtml(lf.line)}</p>
                <p class="kc-roast-reason">${formatBdiText(lf.reason)} ${formatBdiText(lf.suggestion)}</p>
                ${lf.metricPrompt ? `<p class="kc-roast-prompt">سؤال یادآوری عدد: ${formatBdiText(lf.metricPrompt)}</p>` : ''}
              </li>`;
            }).join('')}
          </ul>
        </div>`
      : '';

    scheduleBrowserRoastHydration();

    return `<section class="kc-roast kc-roast-v6" dir="rtl" aria-label="${title}">
  ${ROAST_V6_STYLE}
  <p class="kc-roast-purpose" role="note">${PURPOSE_BANNER_FA}</p>
  <div class="kc-roast-triad" role="region" aria-label="سه شاخص تفکیک‌شده بررسی رزومه">
    <article class="kc-roast-card kc-roast-card--cv">
      <div class="kc-roast-card-top">
        <h3>۱. آمادگی نگارش رزومه</h3>
        <span class="kc-roast-kicker">شاخص نگارش متن</span>
      </div>
      <div class="kc-roast-card-ringrow">
        ${renderRadialGaugeSvg(0, cvScore, cvTone, ariaSummary)}
        <div class="kc-roast-card-meta">
          <strong class="kc-roast-card-val">${cvStatusLabel}</strong>
          <span class="kc-roast-muted"><span class="kc-roast-num">${toFaDigits(report.wordCount || 0)}</span> واژه در متن</span>
        </div>
      </div>
      <p class="kc-roast-dim-note">بر پایهٔ ساختار بخش‌ها، افعال کنشی و نتایج قابل سنجش در متن فعلی.</p>
    </article>
    <article class="kc-roast-card kc-roast-card--overlap">
      <div class="kc-roast-card-top">
        <h3>۲. هم‌پوشانی کلیدواژه با شغل هدف</h3>
        <span class="kc-roast-kicker">تطبیق واژگان</span>
      </div>
      <div class="kc-roast-card-ringrow">
        ${renderRadialGaugeSvg(1, jobRingPct, jobTone, jobAriaSummary)}
        <div class="kc-roast-card-meta">
          <strong class="kc-roast-card-val kc-roast-num">${escHtml(jobAlignDisplay)}</strong>
          ${jobTargetSub}
        </div>
      </div>
      <p class="kc-roast-dim-note">${formatBdiText(jobOverlapNote)}</p>
    </article>
    <article class="kc-roast-card kc-roast-card--coverage">
      <div class="kc-roast-card-top">
        <h3>۳. پوشش دادهٔ آگهی</h3>
        <span class="kc-roast-kicker">شفافیت منبع</span>
      </div>
      <div class="kc-roast-card-ringrow">
        ${renderRadialGaugeSvg(2, adCovPct, adCovTone, adCovAria)}
        <div class="kc-roast-card-meta">
          <strong class="kc-roast-card-val">${escHtml(adCov.label || '')}</strong>
        </div>
      </div>
      <p class="kc-roast-dim-note">${escHtml(adCov.note || '')}</p>
    </article>
  </div>
  ${integrityHtml}
  ${beforeAfterHtml}
  ${jobMatchHtml}
  <div class="kc-roast-block">
    <h3>جزئیات شاخص نگارش متن</h3>
    ${roastLine ? `<p class="kc-roast-quip">${roastLine}</p>` : ''}
    <div class="kc-roast-dims">${dimRows}</div>
  </div>
  ${winsHtml}
  ${strengthsHtml}
  ${lineHtml}
  ${noticesHtml}
  <p class="kc-roast-truth" role="note">${escHtml(report.truthNotice || '')}</p>
</section>`;
  }

  return { roastResume, tailorBullets, renderRoastHtml };
})();

function roastResume(resumeText, options = {}) {
  return rstEngine.roastResume(resumeText, options);
}

function tailorBullets(resumeText, job, options = {}) {
  return rstEngine.tailorBullets(resumeText, job, options);
}

function renderRoastHtml(report, options = {}) {
  return rstEngine.renderRoastHtml(report, options);
}

export { roastResume, tailorBullets, renderRoastHtml }
