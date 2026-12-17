# Karchin · کارچین

[Try the live app](https://karchin.arshiaxbt.workers.dev/) · [راهنمای فارسی](README.fa.md) · [Connect an AI assistant](docs/mcp.md) · [Explore the matcher](web/matcher.js)

Karchin is a Persian job search app built with JavaScript, Cloudflare Workers and D1. It pairs a bilingual, in-browser résumé matcher with a scheduled pipeline that validates listings and extracts structured requirements. Job seekers can see why a role was suggested and which skills a posting asks for.

**Try it without signing up.** Paste `کارشناس فروش تلفنی با تجربه کار با CRM و Excel`. Look at which requirements match, then change the city or remote filter. Open the employer's page to verify details and apply.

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

## How it works

| Component | Responsibility |
| --- | --- |
| [Browser](web/index.html) | Reads pasted text and supported PDF, DOCX and TXT files. Filters roles and remembers saved job links locally. |
| [Matcher](web/matcher.js) | Normalizes Persian and English terms, compares skills and role evidence, and ranks relevant openings. |
| [Public Worker](workers/public.js) | Serves the UI and `GET /api/jobs`, checks freshness and link destinations, removes duplicates and gates the admin UI. |
| [MCP service](workers/mcp.js) | Exposes five read-only tools over Streamable HTTP and uses the same matcher as the browser. |
| [Private Worker](workers/sync.js) | Checks permitted sources, extracts job cards and structured postings, interprets Persian dates and serves a private feed through a service binding. |
| [Fact extraction](workers/facts.js) | Separates required, alternative and preferred skills. Reads experience, work mode and other fields when available. |
| [D1 schemas](migrations/) | Separate job data, archival snapshots and owner authentication state. |

The public Worker reads the feed through `FEED`. In the web app, résumé matching runs in the browser. MCP matching processes the supplied profile on the server. Loading the page can contact Google Fonts, and opening a PDF loads PDF.js from jsDelivr. Applying takes you to another site with its own privacy policy.

Coverage is partial. Karchin only indexes selected sources that its parsers can validate. The feed excludes postings that have gone unverified for a day or have a known expiration in the past. Short-lived caches can delay changes. A matching score is a ranking signal, never a hiring probability. Missing requirements, uncommon job titles, scanned PDFs and inconsistent source markup can reduce coverage. Paste text if document extraction fails.

## Build and deploy your own instance

`npm run build` assembles two ES modules in `dist/`. This source snapshot separates the deployed HTML templates, matching logic and fact extractor for review. Production data, source inventories, login material and deployment IDs are excluded. Source allowlists start empty, host-specific request limits are tightened, and a positive crawl delay stops that source. Some parsers still recognize specific public page formats.

1. Create three empty D1 databases. Run the respective `0001_initial.sql` from [db](migrations/db/), [archive](migrations/archive/) and [owner_db](migrations/owner_db/) once on each matching database.
2. Copy the two [metadata templates](deployment/) to ignored `*.local.json` files and fill the placeholders. They describe the `metadata` part of a [Workers API upload](https://developers.cloudflare.com/api/resources/workers/subresources/scripts/methods/update/). Pair each with the named file from `dist/` as `application/javascript+module`.
3. Deploy `sync.js` privately with `DB` and `ARCHIVE`. Keep workers.dev, preview URLs and public routes disabled. Point the public Worker's `FEED` service binding at this Worker. Deploy `worker.js` with its separate `OWNER_DB` and a unique numeric `LOGIN_LIMIT` namespace.
4. For optional owner access, set `KC_SESSION_KEY` as a high-entropy Worker secret and preserve it on subsequent deployments. On a fresh owner database, generate a random one-time code privately, store its lowercase SHA-256 hex digest in `kc_owner_auth.setup_hash` with `id = 1` and a short-lived Unix timestamp in seconds in `expires_at`. Complete setup over HTTPS at `/admin`. Keep the code and digest outside source control.
5. Only enable sources you have permission to use. For a compatible structured job index, add its numeric ID and exact HTTPS URL to `approved` in a private copy of the sync Worker. Add the matching `registry` row with a unique source slug, name, URL, `method = 'structured'`, `status = 'pending'` and a due UTC ISO `nextCheck`. Choose an unused generic ID (for example 100) because some IDs select specialized parsers. Review the site's terms, robots rules and limits. Rebuild and redeploy, then add the private [Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) `* * * * *`. Each tick processes due work. A fresh install has an empty feed until a listing passes validation.

## Test coverage

[Tests](test/) use synthetic inputs to check matching, requirement extraction, duplicate and stale listing removal, feed failures, fresh SQLite schemas and MCP calls. They do not contact publishers or exercise production credentials.
