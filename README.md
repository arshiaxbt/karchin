# Karchin · کارچین

[Try the live app](https://karchin.arshiaxbt.workers.dev/) · [راهنمای فارسی](README.fa.md) · [Connect an AI assistant](docs/mcp.md) · [Explore the matcher](web/matcher.js) · [Package for ChatGPT Sites](sites/README.md)

Karchin is a Persian job search app built with JavaScript, Cloudflare Workers and D1. It pairs a bilingual, in-browser résumé matcher and optional Cloudflare BGE-M3 role suggestions and full-index search with a scheduled pipeline that validates listings and extracts structured requirements. Job seekers can compare a shortlist, draft an introduction for one opening and set a follow-up date without an account.

**Try the sample.** Choose **امتحان با نمونه**, then open the introduction action on a matched job. With your own résumé, check what the job requires, edit the draft and decide whether to copy it. The demo uses the available listings, so the number and order of results can vary.

[Watch the 10-second demo](docs/preview/folio.mp4) · [Desktop](docs/preview/folio-desktop.jpg) · [Mobile](docs/preview/folio-mobile.jpg)

![Résumé upload and sample search on the Persian home page](docs/preview/folio-desktop.jpg)

Choose a file, expand **متن رزومه** to paste text or add a LinkedIn profile. Scroll to see a worked example. Switch between Android, analytics and product design to see a matching phrase and a missing skill. Motion follows native scrolling and respects reduced motion. The recording uses synthetic jobs.

## Explore the workflow

1. Enter a role and press Enter to search without a file. You can compare up to three vacancies side by side. A target title only guides the search.
2. With a résumé, open a listing’s details to trace requirements back to the lines that support them. For a job outside the feed, paste its description and specify the required skills. Review gaps before editing your résumé. A private TXT export includes your notes and references to line numbers. Source quotations stay out of the download.
3. Save an application in the local tracker, then filter the board and move the application to a new stage. Undo restores the previous state. If a listing changes, inspect the previous and current facts before accepting an update. The card shows the accepted title and city alongside the original details. You can search both versions. Your application stage stays intact.

[Implementation references](docs/open-source.md) · [Persian walkthrough](README.fa.md)

## Describe your next role

Try the Persian job coach with «کارشناس فروش تلفنی در تهران می‌خواهم. فقط دورکاری.» Review the suggested title, city, work arrangement, seniority and must-have terms before applying them. The coach uses local rules. A goal is a preference, never evidence of past work.

Before searching, review the detected sections, title, skills and relevant experience. Compare dates under work experience with those under education. You can revise extracted sections and recalculate, or edit the fields directly. [Try the bilingual fixtures](docs/bilingual.md) with Jalali and Gregorian ranges.

The [rules matcher](web/matcher.js) runs in the browser. Try a résumé without a title by entering **Built dashboards** on one line and **SQL, Power BI** on the next. Review the labels, then choose **تحلیل و جست‌وجو با هوش مصنوعی** when available. [BGE-M3](docs/bilingual.md) checks those labels against supported job roles before search. The suggested role guides matching and the same action starts a similarity comparison with the indexed openings. Choose **ویرایش هدف شغلی** to change the goal or **بازگشت به جست‌وجوی عادی** to remove the suggestion.

You can also search normally and opt into a semantic comparison from the results. Only approved vocabulary and search controls go to Karchin on either AI path. The file, original text, private notes and contact details stay out of these requests.

The daily view selects up to three matching roles, using relevance, publication dates when known and your reading history. Seen IDs stay in the tab unless you choose to remember them on this device. A separate panel offers [curated public company news](web/daily.js). These dated references are leads for research. They are not counted as jobs. Calendar reminders require a manual import. There is no background digest delivery. The [editorial helper](scripts/review-signals.mjs) only contacts selected official RSS feeds when explicitly run in review mode. It never publishes a result. Run `node scripts/review-signals.mjs --self-test` for offline fixtures.

## Import a résumé or LinkedIn work history

Use the LinkedIn panel to enter your own profile URL. On the first visit, enter a role, paste work history or select a PDF, a personal LinkedIn ZIP, Positions.csv or Skills.csv. Review the extracted text, correct dates and roles, then choose whether to save a short summary on this device.

On a return visit in the same browser profile, the same URL can restore the saved summary for matching. This reads the local copy. It does not fetch the latest profile or verify a LinkedIn identity. Anyone who knows the link and uses the same browser profile could restore it. Leave the option off on shared devices. [How matching by URL works](docs/profile.md).

Use the paired-file input for Positions.csv and Skills.csv, or tidy pasted career text. Inspect and edit the proposed input before accepting it. The [optional profile gateway](docs/linkedin.md) is off by default. It requires a separately authorized provider, an approved service binding and explicit user consent. The published public build does not fetch someone's history when a URL is pasted.

For encrypted PDFs enter the document password locally. Review uncertain text before searching. The reader distinguishes a partly unreadable document from missing skill evidence.

## From the shortlist to a conversation

- The first three matches are marked when available. Inspect the evidence for the match. A target role guides ranking, but a target by itself proves no skills. Use the employer filter to explore other matching openings when the company is disclosed.
- The introduction uses the selected role, company when known, and matching skills supported by the input. Add an achievement only if it is yours. Review the recipient and destination independently before sharing anything. The app does not identify recruiters or send messages.
- Keep separate drafts for different openings while reviewing the same results. Message edits stay in memory. Copying uses the system clipboard and can make text available to other apps. Save the stage and date explicitly to keep them in this browser.
- A follow-up can be copied or edited. The calendar file contains a generic private reminder. Mark a reply to stop new reminders for that application. A reminder already imported into another calendar must be changed there.

### Take a draft to your email app

Enter the official recruiting address yourself and confirm the current text and recipient. Editing either invalidates approval. [Open a blank Gmail composer or hand the address to the default mail app](docs/gmail.md). A mailto link can be retained in local history. Karchin does not send email, read your inbox or automatically decide what happened.

After sending outside Karchin, confirm the action to record follow-ups four and eight days later. You can paste a new reply for an editable, rules-based suggestion. Confirming receipt records the reply and stops both reminders. An invitation does not count as a completed interview. Draft content, recipient and pasted reply stay outside tracker storage.

## From a saved job to an interview

- Keep application stages, follow-up dates and notes on this browser. A click on an employer link never marks a job as submitted.
- Save searches and review fresh matches on the page. Reminders run when Karchin refreshes in an open tab. A calendar file can carry an individual follow-up. There is no background email service.
- Review résumé lines, prepare a letter and rehearse interview answers locally. Review each statement before copying. Karchin does not submit applications.
- Export or remove local records from the workspace. Anyone using the same browser profile could see local notes. Keep private details out of searches and protect exported files.

## AI assistants

Connect an MCP client to `https://karchin.arshiaxbt.workers.dev/mcp` over Streamable HTTP. The read-only server offers job search, details and matching. Send a short role and skills summary. Tool arguments travel to the AI client and Karchin server, so keep résumés and contact details out of calls.

[Setup and examples](docs/mcp.md) · [Online guide](https://karchin.arshiaxbt.workers.dev/mcp-guide)

## Run locally

From the repository root, use Node.js 22.13+ or a current LTS release. The build and tests use Node's standard library.

```sh
git clone https://github.com/arshiaxbt/karchin.git
cd karchin
npm test
npm start
```

Open [127.0.0.1:8787](http://127.0.0.1:8787). The preview serves five [synthetic jobs](scripts/fixtures.js) on reserved example domains. It runs the public Worker with a simulated feed. It needs no Cloudflare credentials and has no admin access or scheduled ingestion.

## Developer skills

[Project skills and practice cases](docs/README.md) cover evidence review, ranking evaluation, Persian layout, accessibility and API contracts. The five document-only skills live in this checkout and are excluded from all deployed bundles.

## How it works

| Component | Responsibility |
| --- | --- |
| [Browser](web/index.html) | Reads pasted text and supported PDF, DOCX and TXT files. Filters roles and remembers saved job links locally. |
| [Résumé reader](web/resume.js) | Reads PDF, DOCX, TXT and supported LinkedIn exports, handles Persian text order and flags unreliable extraction. |
| [Bilingual parser](web/bilingual.js) | Recognizes Persian and English sections, title candidates and employment periods. |
| [Profile review](web/intake.js) | Handles section corrections and optional semantic comparison. |
| [Role suggestions](workers/discovery.js) | Compares [reviewed evidence](web/evidence.js) with candidate roles while preserving explicit goals. |
| [Semantic gateway](workers/semantic.js) | Indexes public job labels in D1, validates consented requests and compares the query with active indexed jobs. |
| [Job coach](web/coach.js) | Extracts editable job preferences locally. |
| [Daily view](web/daily.js) | Selects roles and distinguishes company announcements from openings. |
| [Email handoff](web/outreach.js) | Gates composer actions, records user-confirmed outcomes and clears follow-ups. |
| [Profile import](web/linkedin.js) | Presents local data for review and conditionally enables a licensed gateway. |
| [Résumé review](web/review.js) | Links each requirement to evidence, mentions or gaps and produces a text checklist. |
| [Application board](web/board.js) | Filters and updates tracked applications locally and offers undo. |
| [Listing changes](web/changes.js) | Compares a small set of public vacancy fields and asks before updating the saved facts. |
| [Workspace](web/workspace.js) | Builds editable job-specific introductions and follow-ups, records user-selected stages and offers local calendar reminders. |
| [Matcher](web/matcher.js) | Normalizes Persian and English terms, compares skills and role evidence, and ranks relevant openings. |
| [Public Worker](workers/public.js) | Serves the UI and `GET /api/jobs`, checks freshness and link destinations, removes duplicates and gates the admin UI. |
| [MCP service](workers/mcp.js) | Exposes five read-only tools over Streamable HTTP and uses the same matcher as the browser. |
| [Private Worker](workers/sync.js) | Checks permitted sources, extracts job cards and structured postings, interprets Persian dates and serves a private feed through a service binding. |
| [Fact extraction](workers/facts.js) | Separates required, alternative and preferred skills. Reads experience, work mode and other fields when available. |
| [D1 schemas](migrations/) | Separate job data, archival snapshots and owner authentication state. |

The public Worker reads the feed through `FEED`. The web app uses local rules by default. When enabled, a scheduled task uses Workers AI for public job labels. Each profile comparison requires a separate user action. MCP matching processes the supplied profile on the server. The browser may contact Google Fonts. PDF.js loads from two same-origin asset routes. On a cold cache, the Worker reads the digest-checked library pair from D1. Fixed upstream URLs provide a fallback if that copy is missing. Library requests contain no résumé bytes. [Prepare offline PDF assets](docs/pdf.md). Text recognition for scans needs a compatible browser and a separate choice. Applying takes you to another site with its own privacy policy.

[Marketplace coverage and partner access](docs/markets.md) describes the source adapters, approval requirements and scheduled checks.

Coverage is partial. Karchin only indexes selected sources that its parsers can validate. The feed excludes postings that have gone unverified for a day or have a known expiration in the past. Short-lived caches can delay changes. A matching score is a ranking signal, never a hiring probability. Missing requirements, uncommon job titles, scanned PDFs and inconsistent source markup can reduce coverage. Paste text if document extraction fails.

## ChatGPT Sites

[Download the standalone Worker](https://raw.githubusercontent.com/arshiaxbt/karchin/main/sites/karchin-worker.mjs) or [download the public source ZIP](https://github.com/arshiaxbt/karchin/archive/refs/heads/main.zip) and see [the standalone Sites build](sites/README.md). `npm run build:sites` produces an ES module in `dist/server/index.js`. It embeds the actual public interface, uses a fixed read-only feed and verifies the PDF modules. No administrator routes, session forwarding, publisher configuration or Site identity is included. Preparing a package does not publish a Site.

## Future integrations

These services require separate setup. No credentials are included.

- Any future external writing assistance would require explicit consent for a reviewed, de-identified summary. Writing assistance is separate from semantic ranking.
- A [LinkedIn provider](docs/linkedin.md) requires licensing, trusted bindings and separate consent. The current import uses local files.
- [Gmail OAuth](docs/gmail.md) would require a separate authorization flow. The current handoff only opens a composer.
- The [Sites package](sites/README.md) is prepared and tested. Publication is a separate step for the owner of the destination project.

## Build and deploy your own instance

`npm run build` assembles two ES modules in `dist/`. This source snapshot separates the deployed HTML templates, matching logic and fact extractor for review. Production data, source inventories, login material and deployment IDs are excluded. Source allowlists start empty, host-specific request limits are tightened, and a positive crawl delay stops that source. Some parsers still recognize specific public page formats. The supplemental detail adapter is an independent public implementation of the same ingestion strategy. Private probes, source-specific rules and configuration stay outside the repository. See [opt-in public indexes](docs/sources.md). Employer detail checks use a role and URL fingerprint. Closed or mismatched evidence cannot confirm a role. The public build omits production-specific employer mappings, check priorities and source configuration. The optional `reviewLayouts` map starts empty.

For an optional AI deployment, read the [limits and bindings](docs/bilingual.md) before enabling the gateway. The example metadata keeps it off by default.

1. Create three empty D1 databases. Run the respective `0001_initial.sql` from [db](migrations/db/), [archive](migrations/archive/) and [owner_db](migrations/owner_db/) once on each matching database. Apply [the additional feed indexes](migrations/db/0002_feed_indexes.sql) to the jobs database. Optional semantic indexing uses a fourth, dedicated D1 database, as described in [the search configuration](docs/bilingual.md). Generate and import the [PDF.js asset seed](docs/pdf.md) into the owner database before serving PDFs.
2. Copy the two [metadata templates](deployment/) to ignored `*.local.json` files and fill the placeholders. They describe the `metadata` part of a [Workers API upload](https://developers.cloudflare.com/api/resources/workers/subresources/scripts/methods/update/). Pair each with the named file from `dist/` as `application/javascript+module`.
3. Deploy `sync.js` privately with `DB` and `ARCHIVE`. Keep workers.dev, preview URLs and public routes disabled. Point the public Worker's `FEED` service binding at this Worker. Deploy `worker.js` with its separate `OWNER_DB` and a unique numeric `LOGIN_LIMIT` namespace.
4. For optional owner access, set `KC_SESSION_KEY` as a high-entropy Worker secret and preserve it on subsequent deployments. On a fresh owner database, generate a random one-time code privately, store its lowercase SHA-256 hex digest in `kc_owner_auth.setup_hash` with `id = 1` and a short-lived Unix timestamp in seconds in `expires_at`. Complete setup over HTTPS at `/admin`. Keep the code and digest outside source control.
5. Only enable sources you have permission to use. For a compatible structured job index, add its numeric ID and exact HTTPS URL to `approved` in a private copy of the sync Worker. Add the matching `registry` row with a unique source slug, name, URL, `method = 'structured'`, `status = 'pending'` and a due UTC ISO `nextCheck`. Choose an unused generic ID (for example 100) because some IDs select specialized parsers. Review the site's terms, robots rules and limits. Rebuild and redeploy, then add the private [Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) `* * * * *`. Each tick processes due work. A fresh install has an empty feed until a listing passes validation.

## Ranking diagnostics

Run `node scripts/check-ranking.mjs` to print counts for fabricated examples. Every expected role, vacancy and supported skill is visible in the [script](scripts/check-ranking.mjs). An unavailable target vacancy counts as a missed skill-set check. The three groups were introduced sequentially, then used for debugging.

| First run on each new group | Before this update | First attempt | Sample |
| --- | ---: | ---: | --- |
| Exact supported skills | 8/16 | 10/16 | Mixed affirmative, negated, learning and goal phrases |
| First-choice job | 10/16 | 11/16 | Second set of nontechnical roles |
| First-choice job | 9/11 | 9/11 | Longer Persian descriptions and career changes |
| Exact supported skills on the intended job | 8/11 | 9/11 | Same longer descriptions |

The baseline is `8c05317b`. The first attempts used successive revisions of the matcher. Scores printed by the current script include fixes informed by these examples. They measure regression behavior on familiar fixtures. Actual job seeker outcomes still require an independent study.

## Test coverage

[Tests](test/) use synthetic inputs to check matching, requirement extraction, duplicate and stale listing removal, feed failures, fresh SQLite schemas and MCP calls. They do not contact publishers or exercise production credentials.

## Release checks

Run `npm test` to build both Workers and the Sites package and run the synthetic tests, including a SQLite archive rehearsal. For additional UI checks, install qpdf for the encrypted PDF fixture and use the optional Playwright driver in a disposable development checkout and point `CHROME_PATH` to a Chrome executable. The [résumé suite](scripts/qa-resume.mjs) generates Persian and bilingual PDFs, a DOCX and failure cases. The [job action suite](scripts/qa-action.mjs) checks a fabricated application journey on two mobile viewports and a desktop viewport. Clipboard writes are simulated and private markers are checked against requests, storage and calendar output. The [assistant checks](scripts/qa-assistant.mjs) use a local browser and substitute a recorder for the composer. The [Sites checks](scripts/qa-sites.mjs) execute the generated Worker with in-memory network fixtures. The [UX suite](scripts/qa-ux.mjs) exercises keyboard use, filters, saved-list restoration and evidence review. The checks launch the local preview on port 8787 and block external browser requests. The preview reads pre-seeded modules with Worker network access disabled during CI. In GitHub Actions, a separate Node check also fetches the two public library files from the deployed site and verifies the pinned SHA-256 digests. To include those two GET requests locally, set `CHECK_LIVE_ASSETS=1`.

```sh
npm run build:sites
npm install --no-save --ignore-scripts --no-package-lock --no-audit --no-fund --omit=optional playwright-core@1.58.2 pdfjs-dist@4.10.38 @modelcontextprotocol/sdk@1.32.2
npm run seed:pdf
KARCHIN_OFFLINE=1 CHROME_PATH=/usr/bin/google-chrome node scripts/browser-check.js
```

On pushes, CI uses the official MCP TypeScript SDK for [a read-only live MCP check](scripts/check-mcp.js). Run it separately with `node scripts/check-mcp.js`. It uses generic search terms and public IDs to exercise five tools. It sends no credentials or résumé and prints no job records. An empty or unavailable live feed can fail this integration check while the synthetic unit tests still pass.

The two private databases serve separate feed and snapshot roles. The admin overview also reports pipeline health. Check source status, heartbeat, latest backup and changes in volume before enabling new sources. Test recovery on isolated storage and compare counts and ID/URL pairs before considering a live restore. The [synthetic rehearsal](test/archive.test.js) checks an isolated schema and never contacts production.

[Paired quality evaluation](evaluation/README.md) provides optional local A/B assignments and anonymous numeric scoring. It separates coverage from the first 30 eligible pairs. Passing synthetic tests does not establish real-world recommendation quality.
