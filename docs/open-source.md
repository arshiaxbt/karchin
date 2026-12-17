# از جست‌وجوی شغل تا پیگیری در کارچین

برای مقایسهٔ مهندسی در ۱۷ دسامبر ۲۰۲۶، ۲۰ پروژهٔ نزدیک را انتخاب کردیم. در ۱۳ مورد فایل‌های معین را خواندیم و در ۷ مورد فقط معرفی عمومی و وضعیت مجوز را بررسی کردیم. پروژه‌های دیگر را اجرا نکردیم. این مرور کیفیت رتبه‌بندی فارسی، امنیت یا مجاز بودن دسترسی به داده‌های شخص ثالث را تأیید نمی‌کند.

## تصمیم‌های کارچین

- هدف آینده را مستقل از سوابق ثبت می‌کنیم. تطبیق باید برای مهارت، شاهد قابل بازبینی داشته باشد. نتیجهٔ جست‌وجوی تقریبی به‌تنهایی شاهد تسلط نیست.
- برای مقایسهٔ حداکثر سه فرصت، وضعیت نامعلوم را از مخالفت با ترجیح کاربر جدا نگه می‌داریم. امتیاز تطبیق احتمال استخدام نیست.
- بازبینی سابقه، آماده‌سازی متن و اقدام بعدی باید کنار همان آگهی در دسترس باشند. کارچین از الگوی ارسال خودکار، ورود به حساب کاریابی یا استخراج اطلاعات تماس استفاده نمی‌کند.
- [تغییرات آگهی](../web/changes.js) در کارت پیگیری نمایش داده می‌شود. فقط داده‌های عمومی قابل قیاس را می‌سنجیم. حقوق ماهانه به ریال و معادل آن به تومان یکسان است. مبلغی که دوره یا ارز قابل مقایسه ندارد تغییر محسوب نمی‌شود. غیبت موقت آگهی هم دلیل حذف نیست.
- اطلاعات مبنای مقایسه همراه پیگیری در همان مرورگر می‌ماند. برای رکورد قدیمی، ثبت مشخصات به انتخاب کاربر است. مشاهدهٔ تفاوت‌ها به‌تنهایی نسخهٔ قبلی را عوض نمی‌کند. بعد از تأیید فقط فیلدهای بازبینی‌شده جایگزین می‌شوند. [آزمون‌ها](../test/changes.test.js) این مرزها را با دادهٔ ساختگی می‌سنجند.

## نمونه‌های فارسی و بازار ایران

| پروژه و کد بررسی‌شده | مجوز | یافته و محدودیت |
| --- | --- | --- |
| [Saman-ghorayshi/jobfiner](https://github.com/Saman-ghorayshi/jobfiner) · [ranker.py](https://github.com/Saman-ghorayshi/jobfiner/blob/main/ranker.py) | MIT | پس از ۲۰ آگهی امتیازدار، از امتیازهای قبلی مدل برای ساخت بردار TF-IDF و سنجش کسینوسی استفاده می‌کند. این امتیازها رأی کارجو نیستند. |
| [MB-PieSec/JobWright](https://github.com/MB-PieSec/JobWright) · [scorer.ts](https://github.com/MB-PieSec/JobWright/blob/main/src/scoring/scorer.ts) | MIT | در دستور مدل، نسبت الزامات برآورده‌شده مبناست و اهمیت الزام می‌تواند امتیاز را تغییر دهد. نتیجه به پاسخ مدل وابسته است. |
| [TohidEq/uni-kar-vamej](https://github.com/TohidEq/uni-kar-vamej) · [FilterBox.tsx](https://github.com/TohidEq/uni-kar-vamej/blob/main/src/components/search/FilterBox.tsx) | MIT | انتخاب چند منبع و مرتب‌سازی قیمت. رتبه‌بندی حقوق در بازار شغل به شناخت واحد و دورهٔ پرداخت نیاز دارد. |
| [sepehr071/iran-jobs-mcp](https://github.com/sepehr071/iran-jobs-mcp) · [merged.py](https://github.com/sepehr071/iran-jobs-mcp/blob/main/src/iran_jobs_mcp/merged.py) | PolyForm Noncommercial 1.0 | خرابی یک منبع را از شکست کل جست‌وجو تفکیک می‌کند. [مجوز فعلی](https://github.com/sepehr071/iran-jobs-mcp/blob/main/LICENSE) کاربرد تجاری را نیازمند اجازهٔ جداگانه می‌داند. |

## موتور جست‌وجو، عامل و سنجش تناسب

| پروژه و کد بررسی‌شده | مجوز | سازوکار قابل بررسی |
| --- | --- | --- |
| [felipesousa7/hire-signal](https://github.com/felipesousa7/hire-signal) · [prescore.py](https://github.com/felipesousa7/hire-signal/blob/main/apps/ai-service/app/matching/prescore.py) | MIT | مهارت الزامی دو برابر ترجیحی وزن دارد. [مرحلهٔ دوم](https://github.com/felipesousa7/hire-signal/blob/main/apps/ai-service/app/matching/service.py) پیش‌فرض ۱۰ مورد را داوری می‌کند و بدون داوری امتیاز پایه را نگه می‌دارد. قابلیت MCP در نقشهٔ راه آمده است. |
| [StevSant/HireSense](https://github.com/StevSant/HireSense) · [job_scorer.py](https://github.com/StevSant/HireSense/blob/main/backend/src/hiresense/ingestion/domain/job_scorer.py) | MIT | وزن ترکیب مهارت و شباهت معنایی را روی شواهد موجود تنظیم می‌کند. کمبود داده امتیاز صفر نیست. |
| [agentfirsthq/jobsearchos](https://github.com/agentfirsthq/jobsearchos) · [filters.py](https://github.com/agentfirsthq/jobsearchos/blob/main/packages/match/src/jso_match/filters.py) | MIT | دلیل حذف را برمی‌گرداند. سقف حقوق معلوم با واحد پول یکسان را در برابر کف پذیرش کاربر می‌سنجد. دورهٔ پرداخت نیز برای کارچین مهم است. |
| [Gsync/jobsync](https://github.com/Gsync/jobsync) · [assertions.ts](https://github.com/Gsync/jobsync/blob/main/evals/job-match/assertions.ts) | MIT | همخوانی توصیه با امتیاز و نمونه‌های قوی و ضعیف را آزمون می‌کند. تطابق قالب تضمین کیفیت نیست. |
| [career-ops-hq/career-ops](https://github.com/career-ops-hq/career-ops) · [pipeline_pending_rank.go](https://github.com/career-ops-hq/career-ops/blob/main/dashboard/internal/ui/screens/pipeline_pending_rank.go) | MIT | قبل از رتبه‌بندی با عامل، تعداد ردیف‌ها و مصرف توکن را برای تأیید نشان می‌دهد. |
| [m-agahi/karyab](https://github.com/m-agahi/karyab) · [pipeline.py](https://github.com/m-agahi/karyab/blob/master/src/karyab/ranker/pipeline.py) | Apache-2.0 | پیش‌فیلتر و رسیدگی جداگانه به شکست تفسیر خروجی مدل دارد. نام فارسی پروژه نشانهٔ تمرکز بر بازار ایران نیست. |
| [HireBridge/jobops](https://github.com/HireBridge/jobops) · [scoring.ts](https://github.com/HireBridge/jobops/blob/main/src/core/scoring.ts) | MIT | بسته به قابلیت میزبان MCP از مدل کلاینت یا مسیر API استفاده می‌کند. وجود MCP دسترسی رایگان به مدل را تضمین نمی‌کند. |
| [FalconFuryX77/Lookout](https://github.com/FalconFuryX77/Lookout) · [predict.mjs](https://github.com/FalconFuryX77/Lookout/blob/main/src/predict.mjs) | AGPL-3.0 | شرکت تازه‌تأمین‌مالی‌شده را از آگهی موجود جدا می‌کند. برای ارزیابی، شرکت غیرقابل مشاهده را شکست قطعی نمی‌شمارد. |
| [Fil-Iv/job-board-indexer](https://github.com/Fil-Iv/job-board-indexer) · [job_change.py](https://github.com/Fil-Iv/job-board-indexer/blob/main/jobindex/models/job_change.py) | مجوز مشخص پیدا نشد | فیلد تغییرکرده و علت تغییر را جدا نگه می‌دارد. کارچین فقط تفاوت قابل مشاهده را گزارش می‌کند و تغییر را به کارفرما نسبت نمی‌دهد. |

## هفت نمونه در حد معرفی عمومی

| پروژه | مجوز | موضوع معرفی‌شده |
| --- | --- | --- |
| [Covai-Labs/JobFoundry](https://github.com/Covai-Labs/JobFoundry) | AGPL-3.0 | جست‌وجو، حذف تکراری، امتیازدهی، تنظیم رزومه و برد درخواست. |
| [nturl/openapply](https://github.com/nturl/openapply) | MIT | پیداکردن نقش و صف بازبینی درخواست. پشتیبانی پلتفرم‌ها متفاوت است. |
| [cod3smith/karani](https://github.com/cod3smith/karani) | MIT | پایش دوره‌ای و امتیازدهی موارد باقی‌مانده با مدل انتخابی. |
| [bhavukar/rolemetro](https://github.com/bhavukar/rolemetro) | MIT | فهرست فرصت‌های استارتاپی و نوشتن پیام برای بنیان‌گذار. کیفیت مخاطب بررسی نشد. |
| [S07K/hireloop](https://github.com/S07K/hireloop) | MIT | گردش کار مبتنی بر Claude Code و بازبینی متن. هزینه و دسترسی به ابزارهای بیرونی جداست. |
| [jobdash در GitLab](https://gitlab.com/anton.kronaj/jobdash) | تأیید نشد | برنامهٔ رومیزی و شباهت TF-IDF رزومه با فرصت‌ها. |
| [Job Application Assistant در GitLab](https://gitlab.com/hartr/job-application-assistant) | تأیید نشد | یافتن فرصت قبلاً پردازش‌شده با شباهت متنی. |

در زمان مطالعه هیچ‌یک از ۱۸ پروژهٔ GitHub جدول‌ها پرچم آرشیو یا انشعاب مستقیم نداشت. این پرچم‌ها اصالت همهٔ کد یا تداوم نگهداری را ثابت نمی‌کنند. در میان نمونه‌های فارسی، آخرین ارسال کد uni-kar-vamej در مه و jobfiner در ژوئیهٔ ۲۰۲۶ بود. وضعیت انشعاب و فعالیت دو نمونهٔ GitLab تأیید نشد. بسته‌های وابسته به عامل بیرونی را نباید موتور مستقل استقرارپذیر شمرد.

## بررسی‌های تخصصی مکمل

این منابع در شمار ۲۰ محصول بالا نیامده‌اند. پیوندها به فایل بررسی‌شده در هر حوزه می‌رسند.

- **فارسی و بازیابی متن.** [Hazm](https://github.com/roshan-research/hazm/blob/master/hazm/normalizer.py#L81-L126) برای یکسان‌سازی نوشتار، [Lunr](https://github.com/olivernn/lunr.js/blob/master/lib/index.js#L240-L343) برای تفکیک شرط الزامی و ممنوع، [MiniSearch](https://github.com/lucaong/minisearch/blob/master/src/MiniSearch.ts#L1733-L1778) برای مرز تطبیق تقریبی و [ATS Screener](https://github.com/sunnypatell/ATS-Screener/blob/main/src/lib/engine/scorer/keyword-matcher.ts#L42-L102) برای نام‌های هم‌معنی بررسی شدند. هر چهار پروژه MIT هستند. در کارچین Java و JavaScript دو شاهد مجزایند و گزینه‌های جایگزین یک شرط را دوباره نمی‌شماریم.
- **بازبینی رزومه.** [OpenResume](https://github.com/xitanggg/open-resume/blob/main/src/app/lib/parse-resume-from-pdf/extract-resume-from-sections/extract-work-experience.ts) با AGPL-3.0، [Reactive Resume](https://github.com/reactive-resume/reactive-resume/blob/main/packages/import/src/json-resume.tsx) با MIT و [Resume Matcher](https://github.com/srbhr/Resume-Matcher/blob/main/apps/frontend/lib/utils/keyword-matcher.ts) با Apache-2.0 برای بخش‌بندی سوابق، تاریخ‌ها و تطبیق کلمات بررسی شدند. متن اصلی و شاهد هر مهارت برای بازبینی کارجو مهم‌تر از نسبت‌دادن امتیاز قطعی به سامانهٔ استخدام کارفرماست.
- **پیگیری.** [Job Application Tracker](https://github.com/waddington/job-application-tracker/blob/e20a1ff763a164cf9f09845902b1d12664404f4b/frontend/src/components/ChaseActions.tsx) با Apache-2.0، [Jobnest](https://github.com/maerzhase/jobnest/blob/0b62523b77b7f05332ce96cd2f2b4d6c3af5cac1/apps/jobnest/src/components/dashboard/dashboard-sections.tsx) با MIT و [Postulo](https://github.com/jjuanx/postulo/blob/6fcb4eec7b31259bbe4608c744cdebf586d7b04a/internal/service/reminderrules.go) با AGPL-3.0 نمونه‌های اقدام روی کارت، تفکیک پرونده‌های باز و پایان‌یافته و توقف یادآور متناسب با مرحله‌اند.

این مطالعه برای مقایسهٔ رفتار محصول بود. از پروژه‌های فهرست‌شده کد، داده یا دارایی وارد این تغییرات نکردیم. عمومی‌بودن مخزن مجوز استفادهٔ مجدد نیست. پیش از هر استفاده، متن مجوز همان نسخه و شرایط منبع هر آگهی باید جداگانه بررسی شوند.
