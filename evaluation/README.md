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
