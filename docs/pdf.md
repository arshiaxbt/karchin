# PDF support on a cold cache

Karchin reads PDF files in the browser. The Worker serves two versioned PDF.js modules from the app origin. Only these public library assets are seeded on the server. The storage table is independent of owner login state. No résumé, password, job data or production identifier belongs in the seed.

## Prepare the verified pair

Use Node 22.13+ or 24. From a clean checkout, install the exact distribution with install scripts disabled. Keep the ignored `dist/` directory private.

```sh
npm install --no-save --ignore-scripts --no-package-lock --no-audit --no-fund --omit=optional pdfjs-dist@4.10.38
npm run seed:pdf
```

The [generator](../scripts/seed-pdf.js) verifies fixed SHA-256 digests against the [manifest](../scripts/pdf-assets.js). Each module is chunked in 98,304-byte blocks, with base64 payloads split across SQL statements smaller than the D1 per-statement cap. A temporary in-memory SQLite database checks replay and rejects a deliberately incomplete copy. Only the two public modules and their [table definition](../migrations/owner_db/0002_pdf_assets.sql) are written to `dist/pdf-assets.sql`.

For your own deployment, import the generated SQL into the D1 database bound as `OWNER_DB` using the authenticated database import flow. The script makes no Cloudflare requests. Seed each new version before switching the Worker and keep the prior version until rollback is no longer needed. If an import stops partway through, rerun the complete seed. Do not add an upload or seeding endpoint to the public application.

## Verify without CDN access

```sh
npm run build
KARCHIN_OFFLINE=1 npm start
```

This starts the fixture server at `http://127.0.0.1:8787`. Only the library routes get a read-only, asset-specific adapter over local SQLite. The preview blocks outbound Worker fetches in this mode. Start with a fresh browser profile and open a text-based PDF. Inspect `/assets/pdf.min.mjs` and `/assets/pdf.worker.min.mjs` for status 200, JavaScript content and `X-PDF-Source: d1`. The public page and job data still require connectivity on a deployed site.

A cold request first looks up the expected release digest. Missing or corrupted bytes cannot execute. A fixed-source fallback may supply digest-checked bytes if storage fails. A text fallback remains available for extraction errors. Image-only scans need a compatible local recognizer and explicit consent. PDF password prompts run in the browser. Passwords for the document are unrelated to Karchin administration.

## Attribution and upgrades

PDF.js 4.10.38 is distributed by the [Mozilla PDF.js project](https://github.com/mozilla/pdf.js/tree/v4.10.38) under the [Apache License, Version 2.0](licenses/pdfjs.txt). The served upstream modules retain their original notices. The Worker also exposes [the license text](https://karchin.arshiaxbt.workers.dev/assets/pdfjs-license.txt).

For an upgrade, verify the new release independently, review its license and notices, and update the generator, Worker, CI installation and browser integrity checks together. Check extraction and privacy fixtures before release.
