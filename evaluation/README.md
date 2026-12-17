# سنجش محلی کارچین

این پوشه دو ابزار مستقل دارد. برای مشاهدهٔ نرخ بازگشت، دعوت به مصاحبه و آزمون قیمت، [panel.html](panel.html) را از نسخهٔ محلی مخزن با مرورگر باز کنید. فایل به اینترنت یا اجرای سرور نیاز ندارد. برای مقایسهٔ کور دو نسخه از Node.js نسخهٔ ۲۲٫۱۳ به بالا و فرمان‌های زیر استفاده کنید.

هیچ شرکت‌کننده یا نتیجهٔ واقعی در مخزن نیست. پیش از شروع، هدف، نحوهٔ انصراف و زمان حذف داده‌ها را روشن کنید. فقط با رضایت ثبت کنید. هیچ‌گاه نام، شناسهٔ تماس، رزومه، آگهی، کلید دسترسی یا پیوند را وارد ابزارها نکنید. پرونده‌های محلی و نتایج گروه‌های کوچک را منتشر نکنید. کدهای گروهی برای تحلیل داخلی‌اند و تضمین ناشناس ماندن در گزارش عمومی نیستند.

## مقایسهٔ کور با یک فهرست ثابت

۱. فهرست مجاز و مرتب فرصت‌ها را یک بار خارج از مخزن نگه دارید و از ۱ تا تعداد آگهی‌ها شماره بزنید. همان فایل بایت‌به‌بایت برای هر دو نسخه استفاده شود. برای هر اجرا اثر انگشت واقعی فایل را با `sha256sum` یا `shasum -a 256` بگیرید. فقط ۶۴ رقم شانزدهی کوچک وارد ابزار می‌شود. شناسهٔ هر ساخت، SHA کامل ۴۰ رقمی کامیت آن است. ابزار برابری این شناسه‌ها و ثابت‌ماندن داده‌های ثبت‌شده را کنترل می‌کند. خود برنامه‌ها را اجرا نمی‌کند و نمی‌تواند درستی ورود دستی را تضمین کند.

۲. در ریشهٔ مخزن `npm run study -- prepare 40 270` را با **تعداد واقعی افراد و فرصت‌ها** جایگزین کنید. برای آزمون محلی در برابر مدل روی دستگاه، آرگومان آخر `device` را اضافه کنید. هر مطالعه پوشهٔ جداگانهٔ `study.local/` لازم دارد و فایل قبلی بازنویسی نمی‌شود. برای مطالعهٔ مستقل، یک نسخهٔ محلی تمیز انتخاب کنید.

۳. در `labels.json` مقدار `snapshot` را برابر اثر انگشت فایل و `builds` را به ترتیب پایه و نامزد وارد کنید. افراد را به ترتیب ورود ثبت کنید. `consent` باید true باشد. برای `city` و `role` از طبقه‌های از پیش تعریف‌شدهٔ گروهی ۱ تا ۹۹ و صفر برای نامشخص استفاده کنید. `language` به ترتیب ۰ نامشخص، ۱ فارسی، ۲ انگلیسی و ۳ ترکیبی است. نشانی و کد شخص وارد نکنید.

۴. پیش از دیدن پیشنهادها دو ارزیاب مستقل **همهٔ فرصت‌ها** را با نقش هدف و شروط قطعی هر نفر بسنجند. در `first` و `second` فقط فهرست شماره‌های مناسب را بگذارید. داور سوم اختلاف‌ها را بررسی کند. `adjudicated` فقط شامل موارد مورد اختلافی است که داور مناسب دانسته است. فهرست خالی با [] ثبت شود. اگر حتی یکی از ارزیابی‌ها انجام نشده، آن را با فهرست خالی جایگزین نکنید.

۵. `npm run study -- seal` اثر انگشت برچسب‌ها و ترتیب تصادفی متوازن نسخه‌ها را در `seal.json` نگه می‌دارد. فقط مسئول مطالعه به کلید دسترسی دارد. در AB، حالت A پایه و B نامزد است. در BA برعکس است. همیشه ابتدا A سپس B را با ورودی یکسان، وضعیت مرورگر پاک و بدون نشان نسخه اجرا کنید. افراد آزمون و فهرست‌ها تا پایان از تنظیم الگوریتم کنار بمانند.

۶. در `trials.json` برای هر بازو، `snapshot` و `build` اجرای واقعی، `guest` برای بی‌نیازی از حساب و `unassisted` برای بی‌نیازی از کمک را ثبت کنید. `milliseconds` از انتخاب فایل تا نمایش اولین نتایج یا وضعیت خالی است. در `ranked` تا پنج شماره به همان ترتیب و بدون تکرار بیاید. `error` برابر ۰ برای اجرا، ۱ خطای ورودی، ۲ خطای دریافت یا ۳ سایر خطاهاست. خطا با زمان null و فهرست [] ثبت می‌شود و فرد از مخرج حذف نمی‌شود.

۷. `deviceState` برای آزمون عادی ۰ است. در حالت device فقط پس از رضایت مستقل، بررسی پشتیبانی واقعی دستگاه و نبود ارسال به بیرون، خروجی واقعی را با ۱ علامت بزنید. برای نبود پشتیبانی ۲، عدم رضایت به مدل ۳ و خطای مدل ۴ بگذارید. در سه مورد آخر خروجی مسیر محلی جایگزین را ثبت کنید. تحلیل اثر مدل فقط از گروه ۱ به دست می‌آید. اگر فقط بازبینی پروفایل عوض شده، دو خروجی پس از تأیید کارجو را مقایسه کنید و آن را تغییر موتور رتبه‌بندی نخوانید.

۸. `npm run study -- blind` ترتیب پیشنهادها را قفل و برای هر فرد ترکیب دو فهرست را بدون تکرار در `ballots.json` بر می‌زند. مسئول مطالعه فقط کارت‌های همان شخص را به ترتیب `pool`، با ظاهر یکسان، بدون امتیاز و نام نسخه، به کارجو نشان دهد. در `answers` به همان ترتیب پاسخ true یا false به «برای این فرصت درخواست می‌دهید؟» ثبت شود. `reviewSeconds` زمان جداگانهٔ داوری است. برای فهرست خالی زمان صفر و آرایهٔ خالی وارد کنید. اگر کارجو نسخه یا رتبه‌ها را دیده، مطالعه را کور معرفی نکنید.

۹. `npm run study -- report` گزارش عددی را روی دستگاه چاپ می‌کند. تغییر فایل‌های قفل‌شده مردود است. قفل‌ها برای کشف تغییر تصادفی‌اند و در برابر بازنویسی عمدی کل پرونده‌ها محافظت نمی‌کنند. در انصراف، دادهٔ فرد را حذف و مطالعهٔ متأثر را با رضایت افراد باقی‌مانده از ابتدا تنظیم کنید. نتیجهٔ ناقص را نهایی نخوانید.

### خواندن گزارش

- در `all` همهٔ افراد و در `firstEligible` نخستین ۳۰ نفر دارای حداقل ۵ فرصت مناسب وارد می‌شوند. معیار اصلی `gate` موفقیت ۲۴ نفر از این ۳۰ نفر است. هر نفر باید بدون کمک و حساب، در کمتر از ۶۰ ثانیه نتیجه بگیرد و دست‌کم سه پیشنهاد اول از پنج مورد را ارزشمند بداند. تا تکمیل مخرج، وضعیت هدف null است.
- پوشش صفر، یک تا چهار و پنج‌به‌بالا را بر `count` تقسیم کنید. `top1/attempts` و `hit5/attempts` بر اساس داوری مستقل‌اند. دقت پنج‌تایی ثابت `relevant/slots` است. جایگاه خالی موفقیت نیست. `worth` شمار انتخاب‌های خود کارجوست. پیشنهاد نامناسب میان نمایش‌ها `unsuitable/shown` و در گروه بدون فرصت، نسبت افراد با پیشنهاد اشتباه `falsePositivePeople/noSuitablePeople` است. مخرج صفر یعنی داده نداریم.
- `byCity`، `byRole` و `byLanguage` همین شمارش‌ها و خطاهای ورودی، دریافت و سایر موارد را جدا می‌دهند. `byDeviceState` تنها در مطالعهٔ دستگاهی فعال است. گروه غایب را صفر فرض نکنید.

## پنل بازگشت، مصاحبه و قیمت

- فقط دادهٔ رضایت‌داده را دستی ثبت کنید. برای هر فرد یک‌بار و پس از پایان روز هفتم، بازگشت از ساعت ۱۶۸ تا پیش از ساعت ۱۹۲ را بسنجید. برای هر ارسال تأییدشده یک‌بار، دعوت پیش از پایان ۳۰ روز را بسنجید. فقط موارد با پنجرهٔ کامل و پاسخ معلوم در مخرج نرخ می‌آیند. موارد در انتظار و نامعلوم جدا شمرده می‌شوند. برای پرهیز از شمارش تکراری، هر نوبت یک مقطع مستقل باشد.
- پیش از نشان‌دادن صفحه به کارجو، خدمت و دو قیمت فرضی متفاوت را تعیین کنید و «نمایش یک پیشنهاد آزمایشی» را بزنید. هر نفر فقط یک پیشنهاد تصادفی ببیند. تمایل از پاسخ‌های ثبت‌شده و لغو شبیه‌سازی‌شده فقط از میان متمایلان محاسبه می‌شود. انصراف بدون ثبت را با پاسخ منفی اشتباه نگیرید. قیمت، هزینهٔ واقعی خرید یا نرخ ریزش واقعی نیست.
- سهم هزینهٔ زیرساخت، پردازش و سایر هزینه‌های تخصیص‌یافتهٔ همان دوره را به تومان برای هر عملیات جدا وارد کنید. آخرین اصلاح جایگزین رقم قبلی می‌شود. هیچ داده‌ای ذخیره یا ارسال نمی‌شود. پیش از بستن صفحه فقط شمارش‌های کلی مجاز را یادداشت کنید. هیچ‌کدام از این ابزارها روی نمایش و رتبهٔ آگهی، پرداخت یا حساب کاربر اثری ندارند.

---

## سازگاری با پروتکل شمارشی قبلی

روش زیر فقط برای مطالعه‌های قدیمی است. برای مطالعهٔ جدید از مسیر بالا استفاده کنید.

# Local paired evaluation · ارزیابی دونسخه‌ای

**Proposed gate.** For at least 24 of the first 30 eligible volunteers, the guest flow must return results unaided in under 60 seconds and the volunteer must consider at least three of the first five worth applying to. A failed upload counts as a failed attempt. Time to review the suggestions is measured separately from time to display them. No outcome is claimed here.

This offline kit assigns the order of two versions and calculates aggregate results. It does not recruit people, track visits, send requests, host the versions or automate judgments.

## Before showing results

1. Obtain informed opt-in and define withdrawal and deletion rules. Freeze a permitted set of current vacancies and choose the two builds in advance. Use identical vacancy data for both. Exclude profiles and jobs used for tuning. Keep the job snapshot and build references in a private study record.
2. Two reviewers, blinded to the rankings, independently assess which openings meet each volunteer's stated target and mandatory conditions. Resolve disagreements with a third reviewer. Record the resulting number of suitable jobs as `available`.
3. Include every consenting volunteer in enrollment order, regardless of coverage or parser success. From the repository root, run `npm run study -- init 40` with your actual group size. This creates an ignored local `study.local/` directory. Initialization refuses to overwrite an existing study.
4. Only the coordinator reads `assignment.json`. Per row, `AB` means A is the baseline and B is the candidate. `BA` swaps the builds. Show A first, then B with a clean browser state and the same input. Mask version labels and avoid hints. Record any obvious visual differences that could compromise blinding.

## Record outcomes

Enter only numbers, booleans and null in `study.local/responses.json`. Keep the original row order. Never enter names, contact information, application text, URLs, identifiers or résumés. The scorer rejects extra fields.

| Per arm | Definition |
| --- | --- |
| milliseconds | From selecting the file to the first rendered results or empty state. Use null if the attempt fails. |
| guest | True if the flow did not require an account. |
| unassisted | True if the person needed no help. |
| shown | Number of visible suggestions assessed in the first five, 0–5. |
| worthApplying | How many of those the volunteer would consider applying for. |
| falseMatches | Independently unsuitable jobs presented as suitable among those assessed. |

A failed attempt has null milliseconds and three zero counts. Keep both boolean flags. Here is a fictional row for the format only.

```json
{
  "available": 6,
  "A": {"milliseconds": 58000, "guest": true, "unassisted": true, "shown": 5, "worthApplying": 2, "falseMatches": 1},
  "B": {"milliseconds": 44000, "guest": true, "unassisted": true, "shown": 5, "worthApplying": 3, "falseMatches": 0}
}
```

## Interpret the output

Run `npm run study -- score`. For each version, successes and first-five counts use only the first 30 people with at least five suitable roles. The paired counts show which volunteers succeeded with both versions, either version or neither. The gate stays null until there are 30 eligible people.

All volunteers contribute to the coverage histogram (zero, one to four, five or more) and failed-attempt counts. Divide each coverage count by `volunteers` for its share. Among volunteers with zero suitable roles, `falsePositiveRate` is the fraction shown at least one misleading match. It is null if no one was in that group. Keep the denominator alongside each rate. A small evaluation cannot establish general population accuracy.

## راهنمای کوتاه

ابتدا رضایت بگیرید. هر دو نسخه باید دقیقاً همان فرصت‌ها را ببینند. دو ارزیاب مستقل پیش از نمایش نتیجه، تعداد فرصت مناسب هر نفر را تعیین کنند. اختلاف با داور سوم حل شود. مسئول مطالعه ترتیب نسخه‌ها را از فایل جداگانه می‌خواند و نام نسخه برای کارجو نمایش داده نمی‌شود.

زمان از انتخاب فایل تا نمایش فهرست سنجیده می‌شود. در ۳۰ نفر نخست با دست‌کم پنج فرصت مناسب، هدف پیشنهادی موفقیت حداقل ۲۴ نفر است. هر نفر باید بدون کمک و بدون حساب در کمتر از ۶۰ ثانیه نتیجه بگیرد و دست‌کم سه مورد از پنج پیشنهاد اول را برای اقدام ارزشمند بداند. خطای خواندن فایل به‌عنوان شکست باقی می‌ماند.

همهٔ داوطلبان در مخرج پوشش هستند. پیشنهاد اشتباه به فردی که هیچ فرصت مناسبی ندارد جدا گزارش می‌شود. فایل محلی فقط برای شمارش است. اطلاعات هویتی، فایل رزومه یا متن آگهی وارد آن نشود.
