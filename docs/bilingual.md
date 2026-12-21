# تحلیل رزومهٔ فارسی و انگلیسی با AI

مرورگر متن فایل و ورودی‌های کاربر را برای بازبینی آماده می‌کند. پس از تأیید، مسیر `POST /api/cloud` برای تحلیل یا تطبیق فراخوانی می‌شود. پیش از ارسال، اطلاعات شخصی و محرمانه را حذف کنید. کلیدها فقط در Worker نگهداری می‌شوند.

## خواندن نتایج

شمارندهٔ مقایسه تعداد آگهی‌هایی را نشان می‌دهد که برایشان شباهت معنایی محاسبه شده است. هر آگهی واجد شرایط برای بررسی دقیق در صف مدل زبانی قرار می‌گیرد، حتی اگر در نمایهٔ جست‌وجو نباشد. شمارندهٔ بررسی دقیق فقط آگهی‌های دسته‌هایی را می‌شمارد که پاسخ معتبر دارند. پس از توقف یا قطع اتصال، در همان برگه با همان رزومه «ادامهٔ بررسی» را بزنید. با بارگذاری دوبارهٔ صفحه این پیشرفت از بین می‌رود.

در فهرست‌های بزرگ، مدل از روی سطرهای رزومه وظایف شغلی را جدا می‌کند. فرصت‌های احتمالی در مرحله‌ای جدا با سابقهٔ انجام همان کار سنجیده می‌شوند. اگر مدل فقط شباهت موضوعی ببیند، جای پیشنهادها را با نتایج مشابه پر نمی‌کنیم.

در «پیشنهادهای AI» هر ستون کوچک یک پیشنهاد است. با انتخاب هر اولویت فقط همان بازهٔ امتیاز را می‌بینید. این امتیاز احتمال استخدام نیست. در «به‌ترتیب شباهت» گزینهٔ «خارج از بررسی دقیق» کمک می‌کند فرصت‌های باقی‌مانده را ببینید. از فیلتر شغل هدف برای محدود کردن عنوان استفاده کنید. اگر منبع شرح کامل را ارائه نکند، جزئیات را در آگهی اصلی بخوانید.

## Implementation and verification

[Cloud analysis](../workers/cloud.js) handles review and matching. The [gateway tests](../test/cloud.test.js) check consent, synthetic Persian and English inputs, provider failures and evidence validation. The legacy rules matcher remains available to offline benchmarks only.

## Optional Workers AI configuration

The [default upload metadata](../deployment/public.example.json) contains no provider secrets or model bindings. Cloud analysis requires configuration.

On a confirmed free deployment, retain the existing `FEED` service binding and all current private bindings. Add these entries to the public Worker's local metadata only. Choose a separate numeric rate limit namespace. The request limit here is an example, independent of login protection.

```json
[
  { "name": "AI", "type": "ai" },
  { "name": "KC_INDEX", "type": "d1", "id": "<DEDICATED_INDEX_DATABASE_ID>" },
  { "name": "KC_AI_LIMIT", "type": "ratelimit", "namespace_id": "<UNUSED_NUMERIC_NAMESPACE>", "simple": { "limit": 4, "period": 60 } },
  { "name": "KC_AI_FREE", "type": "plain_text", "text": "bge-m3-v1" }
]
```

`KC_AI_FREE` is an operator assertion. It cannot verify the billing plan. Remove it before moving to paid service or when the free-plan status is uncertain. Rate limiting reduces bursts per client and location. The account's free quota determines overall availability.

Use a separate D1 database for the public job index. The scheduled job initializes its tables, reuses vectors for identical public titles and skills, and packs them into pages to reduce D1 reads. A page refresh can briefly lag changes to the feed. A query only considers active public listings, even when older vectors remain in storage. Enable the scheduled handler on the public Worker and monitor `GET /api/semantic/status` during backfill and after feed changes. Allow the index to populate before testing the full corpus. Incomplete coverage may reflect a changed feed, deferred work or exhausted model quota.

## Coverage of a résumé search

In match mode, `coverage` counts eligible active postings after the remote-only restriction. `compared` counts IDs actually scored by BGE-M3. The server compares one combined query and up to eight bilingual occupation queries in one embedding request, reading each stored job vector once. The response includes every scored ID in `semantic.order` as a pair of public ID and closest topic index, sorted by maximum cosine similarity. There is no top-K cutoff. The order can include weakly related roles. Each result page reuses this response without further model calls.

A newly published title can be absent from the packed index. The Worker checks stored vectors, then attempts in-memory embedding of missing public terms in groups of 24 while time and quota permit. It never writes request data to D1. Compare `compared` with `coverage` to detect incomplete semantic searches. The browser continues to check freshness at display time.

Every eligible listing enters the résumé review queue, including IDs missing from the vector index. Batches interleave high and low positions in the semantic ordering. A batch has at most 144 jobs and is split earlier when text is long. Four concurrent calls share the provider budget. For multi-line résumés a second hosted extraction identifies distinct duties within compound titles and earlier projects. Each duty must reference an existing source line. This verifies the reference but cannot prove that the interpretation is accurate. If this extraction fails, matching continues with the first profile. Screening prompts include duties and skills from the profile plus the listing title, employer, available tags, experience requirements and supplied description. The matcher does not fetch external application pages. Many feeds only supply a title or a few tags.

The screening model selects possible matches. Titles containing an alias supplied by the profile model also receive a second look. A separate hosted inference compares the shortlisted jobs with the original career excerpts. It requires the same core work. A keyword alone cannot award a score. Only confirmed matches scoring at least 85 appear in AI recommendations. An empty set stays empty. For each positive decision the model returns a row reference within the group, a fit score and a task reference. Negative decisions are implicit. The server requires the trailing batch receipt, valid references and valid scores. It splits malformed responses and never counts a failed batch as reviewed. These checks verify delivery and response structure. They cannot establish that the model reasoned correctly about every row. The site uses the referenced task for its explanation. Detailed coverage and semantic coverage overlap.

When primary coverage is complete, an additional hosted pass can revisit equivalent titles across batch boundaries. A small bilingual vocabulary expands the profile model’s duty labels for retrieval. If the profile omits a whole occupation mentioned in the source, the Worker also passes the corresponding line to this final verifier. Only the hosted model decides whether that mention demonstrates actual work. The hosted verifier reviews one occupational family at a time with the corresponding evidence. A valid positive decision can add a match. The response must rate every code in the group before a low score can remove any recommendation. Incomplete responses retry in smaller groups. During this pass a failed group keeps the primary decisions and sets `pendingReview`. The browser offers to resume, returning the successfully `checked` IDs in `revisited`. Only IDs also retained in the primary scan may be skipped. Supplemental recommendations do not increase the number reviewed. On a resumed stream the browser keeps a single match per live ID.

The website requests `application/x-ndjson` on `POST /api/cloud`. The stream carries profile metadata, semantic order, successful batches and a final summary. Small feeds and ordinary API clients can receive JSON instead. The UI keeps completed IDs and recommendations in tab memory. The site opens another stream automatically after a window of 16 batches while work remains. Where `KC_SESSION_KEY` is configured, a signed, one-hour profile allows continuation without uploading the CV again. The server verifies the profile before using it. After expiry, the browser resubmits the résumé for fresh profile extraction. Each continuation sends `resumeIds` to skip, restricted to live eligible IDs. The server lists these as `retained` separately from this request’s new `reviewedIds`. The UI combines only retained previous results and new successes. Changing the input clears progress.

Use confirmed free accounts only. Exhaustion, repeated failures or network interruptions can leave a partial scan. The model service [daily allowance](https://developers.cloudflare.com/workers-ai/platform/pricing/) is shared by the account. No paid overage is enabled by this code. The interactive MCP tool has a separate response contract.

## Transport and data handling

The browser submits the reviewed text on an explicit action. The service uses Groq, Workers AI or OpenRouter for résumé text. Only dictionary terms are permitted in Gemini requests. Do not enable billing on provider accounts used with this configuration. The semantic endpoints remain available for older clients. Failure to obtain a valid hosted result produces an error.

## Optional deployment smoke test

The browser suite uses fixture vectors. An operator who has verified the free-plan gate can separately run `node scripts/check-semantic.mjs --opt-in-synthetic-pair` against the fixed public Karchin host. A first push to the original repository's main branch can opt in by including `[check-bge-once]` in the head commit message. This job is inactive on PRs, forks, ordinary pushes and reruns.

The script checks the public feature flag and reads the anonymous feed. It uses the shared activity detector on one Persian and one English dashboard example. Each sends only a dashboard activity ID with empty title, goal and skills. It checks for an inferred data analyst role, then compares this role against the indexed feed. This makes up to four POST requests in total. It never retries. It logs aggregate destination counts for selected public destination domains, grouping subdomains together, verifies coverage accounting and checks that more than eight jobs receive scores. The beyond-eight counter uses public feed order. Only the controlled browser fixture checks a specific move in baseline rank. The script picks its reference occupations before reading any scores. It prefers exact titles, then the first bounded phrase in feed order. A reference to accounting software does not qualify as an accountant. It records the largest score difference across shared IDs and reruns the browser matcher with the original title-free résumé and no saved preferences. The inferred role is passed separately as a suggested direction. The script compares ordinary results, results with the inferred role and the final ranked list. The [controlled activity test](../test/role-suggestion-smoke.test.js) verifies that the inferred role can surface a previously missing job in both languages. When both reference jobs have scores, the analyst must appear ahead of the accountant or the accountant must be absent. A null accountant rank means the ordinary relevance filters excluded that job. These observations cannot establish accuracy for other jobs or profiles.
