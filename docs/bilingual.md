# بازبینی رزومه و مرتب‌سازی اختیاری

## دو نمونهٔ ساختگی

در [کارچین](https://karchin.arshiaxbt.workers.dev/) یکی از متن‌های زیر را وارد کنید. «بازبینی و ویرایش رزومه» را باز کنید و عنوان، مهارت‌ها و مدت کار را بخوانید.

```text
تحلیلگر داده
سوابق شغلی
تحلیلگر داده | ۱۴۰۰/۱۰ تا ۱۴۰۲/۱۰
مهارت‌ها
SQL، Python، Power BI
تحصیلات
۱۳۹۴ تا ۱۳۹۸
```

```text
Data Analyst
Work Experience
Data Analyst | January 2022 – January 2024
Skills
SQL, Python, Power BI
Education
2016-01 – 2020-01
```

هر مثال شامل دو سال سابقهٔ کار است. سال‌های تحصیل جدا هستند. مدت به ماه و تا ابتدای ماه پایان محاسبه می‌شود. در بازه‌های هم‌پوشان، ماه‌های مشترک یک بار به حساب می‌آیند. بازه‌هایی که فقط سال در آن‌ها مشخص شده تقریبی هستند. تبدیل ماه شمسی و میلادی برای مقایسهٔ رزومه است و دقت روز تقویمی ندارد. در «ویرایش بخش‌ها و تاریخ‌های رزومه» سال پایان کار را از ۱۴۰۲ به ۱۴۰۳ یا از 2024 به 2025 تغییر دهید. با «بازخوانی همهٔ فیلدها» سابقه باید سه سال شود. «بازگشت به متن اولیه» مقدار دو سال را برمی‌گرداند.

وقتی فقط یک فیلد را دستی تغییر می‌دهید، تغییرتان هنگام ویرایش بخش‌ها حفظ می‌شود. بازخوانی همهٔ فیلدها آن را از نو محاسبه می‌کند. فایل اصلی دست‌نخورده می‌ماند. برای نمونه اگر تاریخ‌ها درست‌اند اما سابقهٔ مرتبط کمتر است، **بعد از آخرین بازخوانی** خودتان سال مرتبط را بنویسید. عنوان دلخواه بالای فرم اولویت دارد. در صورت تغییر عنوان رزومه، آن کادر را هم بررسی کنید.

## رضایت و محدودیت‌ها

- خواندن فایل، بررسی بخش‌ها و رتبه‌بندی اولیه در مرورگر انجام می‌شوند. نیازی به ثبت‌نام یا روشن‌کردن هوش مصنوعی نیست.
- اگر حداقل دو آگهی واجد شرایط باشند و واژه‌های شناخته‌شده کافی باشد، می‌توانید در نتیجه‌ها «مرتب‌سازی معنایی با هوش مصنوعی» را باز کنید. باز کردن این بخش چیزی ارسال نمی‌کند. پیش از «تأیید و بررسی یک‌باره» واژه‌ها و تعداد آگهی‌ها را ببینید.
- یک بار تأیید، عنوان استاندارد، حداکثر ده برچسب مهارت، شناسهٔ دو تا هشت آگهی و مقدار رضایت را به کارچین می‌فرستد. Cloudflare Workers AI برای مقایسه، واژه‌ها و برچسب‌های شناخته‌شدهٔ همان آگهی‌ها را پردازش می‌کند. شماره تلفن، نشانی ایمیل، فایل، متن رزومه، شهر دلخواه و تاریخ‌ها در این درخواست جایی ندارند. ترکیب شغل و مهارت‌ها می‌تواند متمایز باشد. برای جست‌وجوی کاملاً محلی همان ترتیب عادی را نگه دارید.
- مدل شباهت واژه‌ها و آگهی‌ها را می‌سنجد. شرط‌های قطعی پابرجا هستند. ممکن است رتبه‌ها عوض نشوند. نتیجه احتمال استخدام را نشان نمی‌دهد. سهمیهٔ رایگان محدود است. هنگام مشکل سرویس، ترتیب عادی حفظ می‌شود. لغو در مرورگر جلوی تغییر نتیجه را می‌گیرد و درخواست پردازش‌شده را پس نمی‌گیرد.
- استخراج از عنوان‌های مبهم، جدول‌های چندستونی، تاریخ‌های ناقص و فایل‌های اسکن‌شده ممکن است اشتباه باشد. پیش از جست‌وجو، متن خوانده‌شده و بازه‌ها را کنترل کنید.

## Implementation and verification

[Section parsing](../web/bilingual.js) and [role matching](../web/matcher.js) run in the browser. The [intake module](../web/intake.js) assembles the reviewed text, keeps manual overrides and constructs the one-shot request. The [server handler](../workers/semantic.js) validates it against the matcher vocabulary and the public inventory. The client can add at most eight points of similarity to the local ordering within that shortlist. There is no model download, automatic background inference or new sign-in step. The standalone Sites reader and the MCP tools do not call Workers AI.

The [Chromium checks](../scripts/qa-bilingual.mjs) exercise both example résumés with synthetic listings and the assembled Worker. Deterministic unit vectors simulate a second candidate with higher similarity. That checks the ordering, opt-in and response handling without consuming a live quota. It gives no estimate of ranking accuracy. Application and gateway tests use `npm test`. Follow the [browser test setup](../README.md) to run the full integration suite separately.

## Optional Workers AI configuration

The [default upload metadata](../deployment/public.example.json) keeps remote inference disabled. It is not required for local matching, the portable reader or tests. Before enabling it for the public Worker, independently verify that both the target account and its Workers AI usage are on the free plan with no billable overage. Check [current allowance and reset time](https://developers.cloudflare.com/workers-ai/platform/pricing/) and [BGE-M3 model details](https://developers.cloudflare.com/workers-ai/models/bge-m3/). Quotas are shared. There is no unlimited usage guarantee.

On a confirmed free deployment, retain the existing `FEED` service binding and all current private bindings. Add these entries to the public Worker's local metadata only. Choose a separate numeric rate limit namespace. The request limit here is an example, independent of login protection.

```json
[
  { "name": "AI", "type": "ai" },
  { "name": "KC_AI_LIMIT", "type": "ratelimit", "namespace_id": "<UNUSED_NUMERIC_NAMESPACE>", "simple": { "limit": 4, "period": 60 } },
  { "name": "KC_AI_FREE", "type": "plain_text", "text": "bge-m3-v1" }
]
```

`KC_AI_FREE` is an operator assertion. It cannot verify the billing plan. Remove it before moving to paid service or when the free-plan status is uncertain. Rate limiting reduces bursts per client and location. The account's free quota determines overall availability.

## Transport and data handling

The only ranking request is same-origin `POST /api/semantic` with JSON. The client omits credentials and referrer. The server requires `consent: true`, one known role alias or the empty string, up to 10 distinct vocabulary skills and 2–8 distinct public listing IDs. At least one role or skill must be present. The Worker rejects extra fields and non-vocabulary values. It checks the listing identities and freshness against the signed-out public feed again. It passes a single batch of label strings to the [model](https://developers.cloudflare.com/workers-ai/models/bge-m3/) through the Workers AI binding. Job IDs, free text and original listing descriptions stay out of that batch.

The response carries the supplied IDs and cosine similarities bounded to [0, 1]. No embeddings are returned to the browser. The gateway uses no-store responses, saves no applicant summary to the database, and uses a rotating digest of the connection address for its limiter. Like other HTTP services, the platform can see request metadata. See [Workers AI data handling](https://developers.cloudflare.com/workers-ai/platform/data-usage/) for the provider's policy. Rejected, stale, unavailable, malformed and timed-out responses leave the conventional ranking in place. Changing a résumé or filters invalidates pending results.

## Optional deployment smoke test

The browser suite uses fixture vectors. An operator who has verified the free-plan gate can separately run `node scripts/check-semantic.mjs --opt-in-synthetic-pair` against the fixed public Karchin host. A first push to the original repository's main branch can opt in by including `[check-bge-once]` in the head commit message. This job is inactive on PRs, forks, ordinary pushes and reruns.

The script first checks that the public feature is enabled and that the feed contains both roles. Otherwise it reports a skip. It makes at most two model requests with the same two public IDs, SQL and Power BI, once for «تحلیلگر داده» and once for “data analyst”. It never retries. It logs HTTP status and similarities by role only. The order of that pair describes a single comparison. It cannot establish how well the system ranks other jobs or profiles.
