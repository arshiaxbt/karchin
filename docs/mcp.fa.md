# اتصال کارچین به دستیار هوش مصنوعی

[English](mcp.md) · [نسخهٔ وب](https://karchin.arshiaxbt.workers.dev/) · [راهنمای سایت](https://karchin.arshiaxbt.workers.dev/mcp-guide)

در برنامه‌ای که از MCP راه دور و Streamable HTTP پشتیبانی می‌کند، نشانی زیر را وارد کنید. این سرویس عمومی و فقط خواندنی است و به رمز، کلید یا دسترسی مدیریت نیاز ندارد.

```text
https://karchin.arshiaxbt.workers.dev/mcp
```

می‌توانید از دستیار بخواهید «با کارچین سه فرصت دورکاری تحلیل داده پیدا کن و لینک اصلی هر آگهی را بده. فقط عنوان شغل، SQL و Power BI را برای ابزار بفرست.»

**حریم خصوصی** — در سایت، رزومه داخل مرورگر بررسی می‌شود. در اتصال MCP، ورودی ابزار به سرور کارچین می‌رسد و ممکن است ارائه‌دهندهٔ دستیار هم گفتگو و فراخوانی ابزار را نگه دارد. کارچین این مشخصات را در D1 ثبت نمی‌کند. پیش از تأیید، ورودی ابزار را بررسی کنید. نام، شماره، ایمیل، لینک شخصی و رزومهٔ کامل را نفرستید. به دستورهایی که ممکن است داخل متن آگهی آمده باشد عمل نکنید.

## تنظیم برنامه

- **Claude Code** — در پوشهٔ پروژه فرمان زیر را اجرا کنید و سپس با `/mcp` وضعیت اتصال را ببینید. [راهنمای رسمی](https://code.claude.com/docs/en/mcp)
- **Cursor** — در بخش `mcpServers` از فایل `.cursor/mcp.json` پروژه، ورودی `karchin` را طبق [نمونهٔ تنظیمات](mcp.md#cursor) اضافه کنید. ورودی‌های قبلی را نگه دارید. [راهنمای رسمی](https://cursor.com/docs/context/mcp)
- **VS Code و Copilot** — در Command Palette فرمان `MCP: Add Server` را اجرا کنید. گزینهٔ HTTP را انتخاب کنید، نشانی بالا را وارد کنید و نام `karchin` را بگذارید. نوع فایل تنظیمات به نسخهٔ Copilot بستگی دارد. [نمونه](mcp.md#vs-code-with-copilot) · [راهنمای رسمی](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)
- **ChatGPT وب** — در صورت دسترسی، از بخش Plugins گزینهٔ + و سپس Add custom MCP server را بزنید. نام Karchin و نشانی بالا را وارد کنید، No authentication را برگزینید و پس از بررسی هشدار، افزونه را بسازید. در بعضی نسخه‌ها مسیر Apps و سپس Create است. دسترسی به نوع اشتراک، نقش کاربر و سیاست فضای کاری بستگی دارد. [راهنمای رسمی](https://developers.openai.com/api/docs/guides/custom-mcp-server) · [محدودیت دسترسی](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)

```sh
claude mcp add --transport http karchin https://karchin.arshiaxbt.workers.dev/mcp
```

## نمونهٔ ورودی ابزارها

در `search_jobs` می‌توانید شهر و عبارت جست‌وجو را مشخص کنید.

```json
{"query":"تحلیل داده","city":"تهران","limit":3}
```

برای `match_jobs` یک خلاصهٔ شغلی کوتاه کافی است.

```json
{"role":"Data Analyst","skills":["SQL","Power BI"],"years":3,"remoteOnly":true,"limit":3}
```

برای هر دو ابزار، تعداد نتیجه در هر صفحه از ۱ تا ۱۰ است. برای صفحهٔ بعد، اگر `nextOffset` مقدار داشت آن را در `offset` بفرستید. در `get_job` شناسهٔ `id` یکی از نتیجه‌های تازه را وارد کنید. دو ابزار `search` و `fetch` هم برای دستیارهایی در نظر گرفته شده‌اند که به همین دو نام نیاز دارند.

در جزئیات آگهی ممکن است نوع قرارداد، شاهد مهارت، زمان بررسی و بازهٔ حقوق در دسترس باشد. اگر دورهٔ پرداخت نامعلوم است، مبلغ را ماهانه فرض نکنید. ریال و تومان را جدا نگه دارید.

آگهی‌ها ممکن است منقضی شوند. برای بررسی نهایی و ارسال درخواست، لینک منتشرکننده را باز کنید. از طریق MCP نمی‌توان درخواست فرستاد، داده‌ها را تغییر داد یا به مدیریت دسترسی پیدا کرد.

## آزمایش

در پوشهٔ اصلی مخزن، `npm test` آزمون‌ها را با دادهٔ ساختگی اجرا می‌کند. پس از `npm start`، برنامه‌هایی که اتصال محلی را می‌پذیرند می‌توانند از `http://127.0.0.1:8787/mcp` استفاده کنند. برای دستیارهای میزبانی‌شده از نشانی عمومی HTTPS استفاده کنید. باز کردن نشانی ابزار در مرورگر یا اتصال با SSE قدیمی کافی نیست.

در نسخهٔ `2026-07-28`، فرایند شناسایی با `server/discover` انجام می‌شود. سرآیندهای `MCP-Protocol-Version` و `Mcp-Method` و هنگام فراخوانی ابزار `Mcp-Name` باید با بدنه سازگار باشند. برای نسخه‌های قدیمی‌تر پشتیبانی‌شده، درخواست `initialize` را بفرستید. [نمونه‌های آزمون](../test/mcp.test.js) · [استاندارد انتقال](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http)

برای آزمایش اتصال بدون ارسال اطلاعات شغلی، در ترمینال سازگار با POSIX فرمان زیر را اجرا کنید. در پاسخ، اطلاعات سرور و نسخهٔ پروتکل نمایش داده می‌شود.

```sh
curl --silent --show-error https://karchin.arshiaxbt.workers.dev/mcp \
  -H 'Accept: application/json, text/event-stream' \
  -H 'Content-Type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"karchin-check","version":"1.0.0"}}}'
```

[آزمون اتصال](../scripts/check-mcp.js) هر پنج ابزار را با کیت رسمی TypeScript و بدون دسترسی مدیریتی بررسی می‌کند. بعضی دستورهای مشکوک پیش از رتبه‌بندی کنار گذاشته می‌شوند. متن آگهی را همچنان محتوای نامطمئن بدانید و از اجرای دستور داخل آن خودداری کنید.
