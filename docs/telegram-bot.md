# راهنمای راه‌اندازی ربات شکار شغل تلگرام کارچین

این راهنما نحوهٔ ساخت ربات تلگرام کارچین، تنظیم کلیدهای امنیتی روی Cloudflare Worker `karchin`، ثبت Webhook و اتصال کانال‌های عمومی استخدامی را توضیح می‌دهد.

---

## ۱. ساخت ربات در `@BotFather`

1. در تلگرام گفت‌وگو با `@BotFather` را باز کن و دستور `/newbot` را بفرست.
2. نام نمایشی ربات (برای نمونه `کارچین | Karchin Sniper`) و سپس نام کاربری ختم‌شده به `bot` (برای نمونه `karchin_jobs_bot`) را وارد کن.
3. توکن دریافتی (`TELEGRAM_BOT_TOKEN`) را ذخیره کن و هرگز آن را در کد یا گیت قرار نده.
4. *(پیشنهادی)* برای منوی دستورها، فرمان `/setcommands` را در `@BotFather` بزن و فهرست زیر را بفرست:

```text
start - شروع و انتخاب سریع حوزه شغلی
search - جست‌وجوی فوری آگهی‌ها (مثال: /search بک‌اند تهران)
alert - ثبت هشدار شغلی (نقش | شهر | دورکاری | حداقل حقوق)
alerts - نمایش هشدارهای فعال
stop - پاک‌کردن هشدارها
salary - آمار حقوق P25، میانه و P75 از فید زنده
```

---

## ۲. تنظیم اسرار روی Cloudflare Worker `karchin`

یک مقدار تصادفی امن برای بررسی اصالت Webhook بساز:

```sh
openssl rand -hex 32
```

سپس هر دو متغیر محرمانه را در Worker ثبت کن (نام Worker: `karchin`):

```sh
wrangler secret put TELEGRAM_BOT_TOKEN --name karchin
wrangler secret put TELEGRAM_WEBHOOK_SECRET --name karchin
```

> اگر `TELEGRAM_BOT_TOKEN` تنظیم نشده باشد، مسیر `/telegram/webhook` به‌صورت امن کد `503` با پاسخ `{"ok":false,"configured":false}` برمی‌گرداند و هیچ جزئیاتی افشا نمی‌کند.
> هنگام تنظیم `TELEGRAM_WEBHOOK_SECRET`، هدر `X-Telegram-Bot-Api-Secret-Token` با مقایسهٔ زمان‌ثابت (Constant-Time) بررسی می‌شود و در صورت عدم تطابق کد `403` برگردانده می‌شود.

---

## ۳. ثبت Webhook به نشانی تولید

پس از انتشار Worker، Webhook را روی نشانی `https://karchin.arshiaxbt.workers.dev/telegram/webhook` ثبت کن:

```sh
curl --silent --show-error -X POST \
  "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://karchin.arshiaxbt.workers.dev/telegram/webhook",
    "secret_token": "'"${TELEGRAM_WEBHOOK_SECRET}"'",
    "allowed_updates": ["message", "callback_query"],
    "drop_pending_updates": true
  }'
```

برای اطمینان از وضعیت اتصال:

```sh
curl --silent --show-error \
  "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo"
```

---

## ۴. حریم خصوصی و ساختار داده در `OWNER_DB`

- ربات **هرگز** فایل رزومه، ایمیل، شماره تماس یا متن پیام شخصی کاربران را ذخیره نمی‌کند.
- جدول `kc_telegram_alerts` در پایگاه دادهٔ D1 (`OWNER_DB`) به‌صورت خودکار (`CREATE TABLE IF NOT EXISTS`) ساخته می‌شود و فقط معیارهای کوتاه هشدار را نگه می‌دارد: `chat_id`، `role`، `city`، `remote_only`، `min_salary`، `skills_json` و `tier` (`free` یا `plus`).
- ورودی‌های دارای ایمیل، لینک یا شماره تلفن در دستور `/alert` و `/search` پیش از پردازش مسدود یا پاک‌سازی می‌شوند.

---

## ۵. اتصال کانال‌های عمومی استخدامی تلگرام

ماژول `workers/telegram-bot.js` تابع قطعی `parseTelegramJobPost(text, channelMeta)` را برای تبدیل پست‌های کانال‌های عمومی استخدامی تلگرام به رکورد استاندارد کارچین ارائه می‌دهد:

```js
import { parseTelegramJobPost } from './workers/telegram-bot.js';

const job = parseTelegramJobPost(postText, {
  channel: 'iran_tech_jobs',
  msgId: 4821,
  date: 1766175600
});
```

ویژگی‌های این پارسر:
- شناسایی آگهی‌های معتبر (`#استخدام`، `#دورکاری`، `#تهران` و ...) و رد خودکار اطلاعیه‌ها و اخبار آزمون.
- حذف ایمیل‌ها، شماره‌های تماس، آیدی‌ها و لینک‌های جانبی از فیلدهای عمومی (`title`، `company`، `city`، `description`، `skills`).
- استخراج ساختاریافتهٔ `workMode` (`remote` / `hybrid` / `onsite`)، `compensation` (تومان / ریال / دلار)، مهارت‌های دوزبانه و نشانی مرجع استاندارد `https://t.me/<channel>/<msgId>`.
- پشتیبانی از تحویل دسته‌ای با `telegramDigestForJob(job, alerts)` و ساخت کارت‌های HTML ایمن با `formatTelegramJobCard(job)` (همراه با تفکیک `daily_digest` برای کاربران رایگان و `instant` برای کاربران پلاس).
