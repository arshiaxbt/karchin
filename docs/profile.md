# Returning with a LinkedIn profile URL

The optional shortcut uses one saved summary in this browser. It works after you have supplied your own experience and opted in. A new browser, an unfamiliar link or a cleared or expired record needs fresh input. There is no automatic first-time retrieval of LinkedIn employment history.

## First visit

1. In the LinkedIn panel, enter your personal profile URL, such as `https://www.linkedin.com/in/your-profile/`. Check the address before opening it. Opening a profile is a separate choice that takes you to LinkedIn.
2. Enter a role or up to 25 skills for a quick match. For more detail, paste your experience or choose a document. A [LinkedIn data export](https://www.linkedin.com/help/linkedin/answer/a1339364/downloading-your-account-data) can include `Positions.csv` and `Skills.csv`. Karchin ignores messages and contacts. If a supported profile link is present in the archive, a conflicting URL blocks saving the shortcut. It does not prevent manual review of the experience.
3. Review the role, skills and years of experience. Correct missing text or dates. Leave storage off to run a one-time match. On a private device, explicitly choose to save if you want to return by URL.

## Returning, updating and forgetting

Use the same profile URL in the same browser. The shortcut ignores shared-link tracking parameters and trailing slashes. Check the restored summary before searching. If your work history has changed, supply the new details yourself and replace the old summary.

One record occupies the browser's `karchin-profile-1` local storage entry. The app checks expiry on load and use after 30 days. The shortcut keeps the summary separate from the job tracker. Clearing the current form leaves the opted-in shortcut available. Use **حذف خلاصه از مرورگر** to remove the saved record. Clearing this site's browser data also removes other stored preferences and notes.

The browser uses AES-GCM with a key derived from the normalized URL and a random salt. The profile URL and full document are not stored in this record. A public profile URL is easy to guess or share. Someone with access to this browser profile and the address can restore the summary. Do not rely on this mechanism to protect sensitive information, authenticate an account or verify ownership. Avoid shared devices. No LinkedIn password, session cookie, OAuth token or provider key is needed. The Worker has no profile upload route, and MCP has no profile import tool.

## Integration boundary

[Sign in with LinkedIn](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2) provides identity claims. It does not import employment history. LinkedIn's [member data transfer program](https://www.linkedin.com/help/linkedin/answer/a6214075) has geographic eligibility requirements. This version uses neither service. Deployments do not need an enrichment provider binding.

## راهنمای فارسی

۱. در بخش لینکدین، نشانی پروفایل شخصی خود را با مسیر `/in/` بگذارید. بار اول عنوان شغلی یا مهارت‌ها، متن سابقه، فایل PDF یا خروجی شخصی لینکدین را اضافه کنید. اگر نشانی موجود در فایل با نشانی واردشده فرق داشت، آن را اصلاح کنید. بازبینی دستی سابقه همچنان ممکن است.

۲. عنوان شغلی، مهارت‌ها و سابقه را بررسی کنید. ذخیرهٔ خلاصه اختیاری است و فقط روی مرورگر شخصی توصیه می‌شود. دانستن نشانی و دسترسی به همین مرورگر برای بازیابی کافی است. نشانی عمومی رمز عبور نیست.

۳. در مراجعهٔ بعد همان نشانی را در همان مرورگر وارد کنید. اطلاعات از نسخهٔ ذخیره‌شده می‌آید و برای به‌روزرسانی باید سابقهٔ تازه را وارد کنید. پس از ۳۰ روز، برنامه هنگام باز شدن صفحه یا استفاده از خلاصه، انقضای آن را بررسی می‌کند.

۴. پاک کردن فرم جست‌وجو، خلاصه‌ای را که با رضایت ذخیره کرده‌اید نگه می‌دارد. برای حذف آن از گزینهٔ «حذف خلاصه از مرورگر» استفاده کنید. پاک کردن داده‌های این سایت از تنظیمات مرورگر، بقیهٔ موارد محلی از جمله یادداشت‌ها را هم پاک می‌کند.

کارچین به‌صورت خودکار از لینکدین سابقه نمی‌گیرد. برای این کار نیازی به دادن رمز، کوکی ورود یا کلید هیچ سرویسی ندارید.
