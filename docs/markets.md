# ورود آگهی‌های کاریابی و پروژه‌های فریلنسری

کارچین آگهی‌های تأییدشده را همراه بقیهٔ نتایج جست‌وجو نشان می‌دهد. وجود کد اتصال به‌تنهایی فعال بودن یک منبع یا دسترسی به کل آگهی‌های آن را تضمین نمی‌کند. برای سنجش پوشش، زمان آخرین دریافت موفق و تعداد آگهی‌های معتبر هر منبع را در پنل مدیریت بررسی کنید.

| منبع | مسیر دریافت | آنچه برای فعال‌سازی لازم است |
| --- | --- | --- |
| جابینجا | اطلاعات عمومی موقعیت‌ها | تأیید منبع مجاز برای دریافت اطلاعات و بررسی هر آگهی. کارچین برای این منبع فقط از مسیر مجاز [MCP فارسی](https://mcpfarsi.ir/free/) استفاده می‌کند و مستقیماً صفحهٔ سایت را نمی‌خواند. |
| ایران‌تلنت | نتایج جست‌وجوی عمومی موقعیت‌ها | دسترسی به پاسخ عمومی و تأیید قالب داده |
| کوئرا | موقعیت‌های بخش Magnet | دریافت و تأیید آگهی‌های بخش استخدام |
| کارلنسر | پروژه‌های عمومی | دسترسی به پروژه‌های باز و اعتبارسنجی پیوندها |
| [جاب‌ویژن](https://jobvision.ir/contact-us) | خوراک همکاری | مجوز خواندن و نمایش آگهی، نشانی خوراک و دسترسی معتبر |
| [پونیشا](https://ponisha.ir/support/new-ticket) | خوراک همکاری | موافقت برای تجمیع و نمایش پروژه‌های فعال |
| [دیوار](https://kenar.divar.dev/post/search_post) | خوراک همکاری | سهمیهٔ ۱۰۰ فراخوانی در کل عمر دسترسی جست‌وجو برای همگام‌سازی دائمی کافی نیست. توافق جداگانه برای استفادهٔ مستمر لازم است. |

برای مسیر همکاری، از ناشر اجازهٔ صریح نمایش عنوان، شرکت، شهر، مهارت‌ها و پیوند مستقیم را بگیرید. دربارهٔ محدودیت تعداد درخواست‌ها، شیوهٔ حذف آگهی منقضی و زمان تازه‌سازی هم توافق کنید. پیش از پذیرش هر سهمیه، شرایط روز ناشر را کنترل کنید. ابزار جست‌وجو در یک چت مجوز انتشار داده برای عموم ایجاد نمی‌کند.

## Operator checks

1. Review the [registry and refresh logic](../workers/markets.js) and [additional adapters](../workers/market-extra.js). Enable only permitted sources in the private sync Worker. Keep each source's original registry identity. The registry row must match the configured canonical URL and the `market` method. Keep restricted, blocked and unverified rows inactive pending approval. Apply the additive [feed indexes](../migrations/db/0002_feed_indexes.sql) in the feed database only. When adapting a private feed query, compare its results and query plan before replacing a literal prefix scan with an indexed range.
2. Set `KC_MARKETS` to a comma-separated allowlist of approved slugs. The supported names are `irantalent`, `jobinja`, `quera`, `karlancer`, `jobvision`, `ponisha` and `divar`. Keep the private `* * * * *` trigger. Each minute it records a heartbeat. When the allowlist is configured, minutes 01, 06, 11 and so on check one due source each. Direct sources are due again after 30 minutes on success. An optional `KC_MARKET_START` UTC timestamp provides eight minutes of initial catch-up on light ticks. A partner feed is due again after an hour. Karlancer uses the queryless public search page. A robots denial on an API path must not be bypassed. Never apply public sample registry data over an active deployment.
3. Jobinja requires a separate explicit opt-in via `KC_MARKET_GUEST=jobinja` as well as `KC_MARKETS`. Its fixed [MCP Farsi](https://mcpfarsi.ir/free/) route is limited locally to one call per UTC half-day with a 12-hour refresh interval. No chat account or personal query is used. A guest endpoint is subject to its own terms, IP quota and availability. Do not enable it unless authorized for the intended use.
4. For a licensed integration, provision the secret `KC_PARTNER_FEEDS` on the private sync Worker only. Each key is a partner slug. Its value has an HTTPS `url` on that publisher's approved host and a bearer `token`. Credentials in URLs, query strings, redirects and third-party destinations are rejected. Keep secrets out of Git, logs, screenshots and browser code. Adapt the mapping if the contracted schema differs.
5. The current partner contract expects an object containing a `jobs` array of at most 100 records. Each eligible item needs `active: true`, a title, a company and a canonical job URL. Optional fields include city, skills, work mode (`onsite`, `hybrid` or `remote`), posting and expiry dates in ISO format. Only validated metadata is eligible for publication. The frontend hides the employer of freelance projects when undisclosed.
6. Check the registry after a scheduled run. An empty response, schema failure or denied request cannot refresh old listings. A successful response is capped at 40 validated cards per tick. Stale or expired listings leave the public feed. Verify counts in the public feed as well as the private registry before claiming live coverage. Monitor the [separate semantic index](bilingual.md) for delays after a sync.
