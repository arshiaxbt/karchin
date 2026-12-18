# ورود آگهی‌های کاریابی و پروژه‌های فریلنسری

کارچین آگهی‌های تأییدشده را همراه بقیهٔ نتایج جست‌وجو نشان می‌دهد. وجود کد اتصال به‌تنهایی فعال بودن یک منبع یا دسترسی به کل آگهی‌های آن را تضمین نمی‌کند. برای سنجش پوشش، زمان آخرین دریافت موفق و تعداد آگهی‌های معتبر هر منبع را در پنل مدیریت بررسی کنید.

| منبع | مسیر دریافت | آنچه برای فعال‌سازی لازم است |
| --- | --- | --- |
| جابینجا | کارت‌های عمومی موقعیت‌ها | اجازهٔ خواندن صفحه، پاسخ معتبر و تأیید آگهی |
| ایران‌تلنت | نتایج جست‌وجوی عمومی موقعیت‌ها | دسترسی به پاسخ عمومی و تأیید قالب داده |
| کوئرا | موقعیت‌های بخش Magnet | دریافت و تأیید آگهی‌های بخش استخدام |
| کارلنسر | پروژه‌های عمومی | دسترسی به پروژه‌های باز و اعتبارسنجی پیوندها |
| [جاب‌ویژن](https://jobvision.ir/contact-us) | خوراک همکاری | مجوز خواندن و نمایش آگهی، نشانی خوراک و دسترسی معتبر |
| [پونیشا](https://ponisha.ir/support/new-ticket) | خوراک همکاری | موافقت برای تجمیع و نمایش پروژه‌های فعال |
| [دیوار](https://kenar.divar.dev/post/search_post) | خوراک همکاری | سهمیهٔ ۱۰۰ فراخوانی در کل عمر دسترسی جست‌وجو برای همگام‌سازی دائمی کافی نیست. توافق جداگانه برای استفادهٔ مستمر لازم است. |

برای مسیر همکاری، از ناشر اجازهٔ صریح نمایش عنوان، شرکت، شهر، مهارت‌ها و پیوند مستقیم را بگیرید. دربارهٔ محدودیت تعداد درخواست‌ها، شیوهٔ حذف آگهی منقضی و زمان تازه‌سازی هم توافق کنید. پیش از پذیرش هر سهمیه، شرایط روز ناشر را کنترل کنید. ابزار جست‌وجو در یک چت مجوز انتشار داده برای عموم ایجاد نمی‌کند.

## Operator checks

1. Review the [registry and refresh logic](../workers/markets.js) and [additional adapters](../workers/market-extra.js). Enable only permitted sources in the private sync Worker. Keep each source's original registry identity. The registry row must match the configured canonical URL and the `market` method. Keep restricted, blocked and unverified rows inactive pending approval.
2. Set `KC_MARKETS` to a comma-separated allowlist of approved slugs. The supported names are `irantalent`, `jobinja`, `quera`, `karlancer`, `jobvision`, `ponisha` and `divar`. A separate private schedule of `*/3 * * * *` checks one due source per tick. Preserve the existing feed and archive schedules. Never apply public sample registry data over an active deployment.
3. For a licensed integration, provision the secret `KC_PARTNER_FEEDS` on the private sync Worker only. Each key is a partner slug. Its value has an HTTPS `url` on that publisher's approved host and a bearer `token`. Credentials in URLs, query strings, redirects and third-party destinations are rejected. Keep secrets out of Git, logs, screenshots and browser code. Adapt the mapping if the contracted schema differs.
4. The current partner contract expects an object containing a `jobs` array of at most 100 records. Each eligible item needs `active: true`, a title, a company and a canonical job URL. Optional fields include city, skills, work mode (`onsite`, `hybrid` or `remote`), posting and expiry dates in ISO format. Only validated metadata is eligible for publication. The frontend hides the employer of freelance projects when undisclosed.
5. Check the registry after a scheduled run. An empty response, schema failure or denied request cannot refresh old listings. A successful response is capped at 40 validated cards per tick. Stale or expired listings leave the public feed. Verify counts in the public feed as well as the private registry before claiming live coverage. Monitor the [separate semantic index](bilingual.md) for delays after a sync.
