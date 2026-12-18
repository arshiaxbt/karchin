// Heading recognition shared by pasted text, extracted PDF and Word input.
// Only the caller holds these strings. Nothing is persisted or sent elsewhere.
const bilingualHeadings = new Map()
const bilingualKey = s => s.normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک')
  .replace(/[آإأ]/g,'ا').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[\s‌‍_\-ـ]+/g,' ').trim()
for (const [section,names] of Object.entries({
  header:'عنوان شغلی|سمت|job title|position|headline|عنوان حرفه‌ای',
  summary:'درباره من|خلاصه|خلاصه حرفه‌ای|خلاصه رزومه|چکیده|معرفی|معرفی من|summary|professional summary|professional profile|profile|about me|career summary|overview',
  experience:'تجربه|سوابق|سوابق کاری|سابقه شغلی|سابقه کاری|سوابق شغلی|تجربه کاری|تجربه شغلی|تجربیات کاری|تجربه‌های کاری|تجارب کاری|سوابق حرفه‌ای|تجربه حرفه‌ای|سوابق اجرایی|کارآموزی|work experience|work history|professional experience|employment|employment history|career history|professional background|relevant experience|experience|professional work experience|internships',
  skills:'مهارت|مهارت‌ها|مهارتها|مهارت‌های فنی|مهارتهای فنی|توانایی‌ها|تخصص‌ها|دانش فنی|ابزارها|تکنولوژی‌ها|مهارت‌های تخصصی|مهارت‌های نرم|skills|skill set|technical skills|technologies|tech stack|key skills|hard skills|soft skills|core skills|core competencies|skills & tools|tools',
  education:'تحصیلات|سوابق تحصیلی|تحصیلات دانشگاهی|سوابق آموزشی|تحصیلات و آموزش|education|educational background|academic background|academic history|academic qualifications|education & training',
  projects:'پروژه‌ها|پروژه ها|پروژه های شخصی|پروژه‌های منتخب|نمونه کارها|projects|personal projects|selected projects|academic projects|portfolio',
  certifications:'گواهینامه‌ها|گواهی‌ها|گواهی‌نامه‌ها|دوره‌ها|دوره‌های آموزشی|مدارک|certifications|licenses & certifications|professional certifications|certificates|courses|training',
  languages:'زبان|زبان‌ها|زبانهای خارجی|languages|spoken languages|language skills',
  other:'سایر|علایق|اطلاعات تکمیلی|افتخارات|مقالات|معرف‌ها|other|references|interests|awards|publications|volunteering|additional information',
  objective:'هدف شغلی|هدف حرفه‌ای|اهداف شغلی|عنوان شغلی هدف|شغل هدف|موقعیت مورد نظر|objective|career objective|career goals|target role|desired position|job objective',
  learning:'در حال یادگیری|در حال آموزش|currently learning|learning|learning goals|skills in progress'
})) for (const name of names.split('|')) bilingualHeadings.set(bilingualKey(name),section)

function bilingualSections(value) {
  const raw = String(value || '').slice(0,100000).normalize('NFKC')
    .replace(/\r\n?/g,'\n').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'')
  const parts = {header:[],summary:[],experience:[],skills:[],education:[],projects:[],certifications:[],languages:[],other:[],objective:[],learning:[]}
  const input=[], work=[]
  let section='header', hasHeadings=false
  for (const line of raw.split('\n')) {
    let text = line.trim()
    if (!text) continue
    const heading = text.replace(/^[#*•●\s]+/,'').split(/[:：|]/,1)[0].trim().replace(/\*+$/,'')
    const hit = heading.length<60 && bilingualHeadings.get(bilingualKey(heading))
    if (hit) {
      section=hit
      hasHeadings=true
      const sep=text.search(/[:：|]/)
      text = sep<0 ? '' : text.slice(sep+1).replace(/^\*+/,'').trim()
      if (!text) continue
    }
    parts[section].push(text)
    if (section==='objective') {
      // Only a goal can influence targeting; it must not become skill evidence.
      continue
    }
    if (section==='learning') { input.push('در حال یادگیری '+text); continue }
    if (section==='education'||section==='other'||section==='certifications') continue
    input.push(text)
    if (section==='header'||section==='summary'||section==='experience') work.push(text)
  }
  const sections=Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,v.join('\n')]))
  if (parts.experience.length) {
    // When a work section exists, education or other dates in the header do
    // not belong to it. Keep the primary heading for undated role context.
    work.length=0
    for (const entry of parts.experience) work.push(entry)
  }
  return { sections, input:input.join('\n'), work:work.join('\n'), hasHeadings }
}

function parseResumeProfile(raw,{analyzeProfile,now}={}) {
  const parsed=bilingualSections(raw)
  const result=analyzeProfile(raw,{prepared:parsed,now})
  const text=String(raw || '').slice(0,100000)
  const fa=(text.match(/[\u0621-\u064a\u067E\u0686\u06A9\u06AF\u06CC]/g)||[]).length
  const en=(text.match(/[a-z]/gi)||[]).length
  const language=fa&&en?'mixed':fa?'fa':'en'
  const primaryLanguage=fa>=en&&fa?'fa':'en'
  const title=(result.role || '').replace(/^تحلیل گر داده$/,'تحلیلگر داده')
    .replace(/^[a-z]+(?: [a-z]+)+$/,s=>s.replace(/\b[a-z]/g,c=>c.toUpperCase()).replace(/\b(?:Bi|Ui|Ux|Qa|Hr|Seo|Sql)\b/g,c=>c.toUpperCase()))
  const warnings=[]
  if (result.approximateYears) warnings.push(primaryLanguage==='fa'?'بازه‌های بدون ماه دقیق، تقریبی هستند.':'Some ranges have approximate month boundaries.')
  if (text.length>=100000) warnings.push(primaryLanguage==='fa'?'فقط ابتدای متن طولانی بررسی شد.':'Only the beginning of this long input was reviewed.')
  return {...result,role:title,title,language,primaryLanguage,sections:parsed.sections,dates:result.intervals,warnings}
}

export { parseResumeProfile, bilingualSections }
