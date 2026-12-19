# Karchin MCP Directory Submission Kit

Ready-to-submit listing metadata for publishing Karchin's public read-only Streamable HTTP MCP server across major AI & MCP directories.

---

## Canonical Server Metadata

- **Server Name:** `Karchin` (`karchin`)
- **Title:** `Karchin — Iranian Job Search & Bilingual Skill Matcher`
- **Persian Title:** `کارچین — جست‌وجوی هوشمند فرصت‌های شغلی ایران`
- **MCP Endpoint URL:** `https://karchin.arshiaxbt.workers.dev/mcp`
- **Transport:** `Streamable HTTP` (`POST /mcp`, JSON-RPC 2.0, protocol versions `2026-07-28`, `2025-11-25`, `2025-06-18`, `2025-03-26`)
- **Authentication:** `None` (Public, read-only, zero API key or OAuth required)
- **Web App:** `https://karchin.arshiaxbt.workers.dev/`
- **Interactive One-Click Install Hub:** `https://karchin.arshiaxbt.workers.dev/mcp-guide`
- **`llms.txt`:** `https://karchin.arshiaxbt.workers.dev/llms.txt`
- **GitHub Repository:** `https://github.com/arshiaxbt/karchin`
- **License:** MIT / Open Source

### Short Tagline (<= 100 chars)
> Evidence-first Iranian job search and bilingual (Persian/English) resume-to-vacancy MCP server.

### Medium Description (1–2 sentences)
> Search 9,400+ verified Iranian tech and knowledge-worker vacancies with disclosed Toman salaries, Jalaali dates, and direct skill evidence. Public, read-only Streamable HTTP endpoint requiring no API key or user profile storage.

### Long Description (Markdown)
Karchin (`کارچین`) connects AI assistants directly to live, verified Iranian job postings and freelance projects with bilingual Persian/English skill normalization.

**Key Capabilities:**
- **Bilingual Search & Matching:** Understands Persian and English job titles, 31 Iranian provincial hubs, remote/hybrid work modes, and tech stacks (`ASP.NET`, `React`, `FastAPI`, `Power BI`, `سپیدار`).
- **Transparent Compensation & Freshness:** Preserves disclosed Toman (`IRT`) salary ranges, pay periods, and Jalaali verification timestamps without guessing missing fields.
- **Privacy-First & Read-Only:** Requires no authentication, accepts only brief non-identifying role/skill queries, rejects PII fields, and stores zero candidate profiles.
- **5 Read-Only Tools:** `search_jobs`, `match_jobs`, `get_job`, `search`, `fetch`.

### Suggested Tags / Categories
`jobs`, `iran`, `persian`, `farsi`, `career`, `recruitment`, `job-search`, `remote-jobs`, `streamable-http`, `read-only`

---

## Available Tools Reference

| Tool | Read-Only | Purpose | Example Arguments |
| --- | :---: | --- | --- |
| `search_jobs` | Yes | Search vacancies by keyword, city, or remote status with pagination (`limit` 1–10). | `{"query":"تحلیلگر داده","city":"تهران","limit":5}` |
| `match_jobs` | Yes | Rank vacancies against a non-identifying target role, skills list, and years of experience. | `{"role":"Backend Engineer","skills":["Python","FastAPI","PostgreSQL"],"years":3}` |
| `get_job` | Yes | Fetch full verified details, skill evidence, and direct application link for a job ID. | `{"id":"kc_0123456789abcdef"}` |
| `search` | Yes | ChatGPT/standard MCP search compatibility wrapper returning `{id, title, url}`. | `{"query":"DevOps"}` |
| `fetch` | Yes | ChatGPT/standard MCP fetch compatibility wrapper returning full text summary by ID. | `{"id":"kc_0123456789abcdef"}` |

---

## Quick Client Snippets

### Cursor One-Click Deeplink
```text
cursor://anysphere.cursor-deeplink/mcp/install?name=karchin&config=eyJ0eXBlIjoiaHR0cCIsInVybCI6Imh0dHBzOi8va2FyY2hpbi5hcnNoaWF4YnQud29ya2Vycy5kZXYvbWNwIn0=
```

### VS Code One-Click Deeplink (GitHub-safe Redirect)
```text
https://insiders.vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522karchin%2522%252C%2522type%2522%253A%2522http%2522%252C%2522url%2522%253A%2522https%253A%252F%252Fkarchin.arshiaxbt.workers.dev%252Fmcp%2522%257D
```

### Claude Code CLI
```sh
claude mcp add --transport http karchin https://karchin.arshiaxbt.workers.dev/mcp
```

### Standard MCP Client JSON
```json
{
  "mcpServers": {
    "karchin": {
      "url": "https://karchin.arshiaxbt.workers.dev/mcp"
    }
  }
}
```

---

## Directory-by-Directory Submission Checklist

### 1. Smithery (`https://smithery.ai`)
- **Submission URL:** `https://smithery.ai/new`
- **Connection Type:** Remote Server (Streamable HTTP)
- **Endpoint:** `https://karchin.arshiaxbt.workers.dev/mcp`
- **Repository:** `https://github.com/arshiaxbt/karchin`
- **Auth:** None (Public Read-Only)
- **Notes:** Ensure the live endpoint responds to `POST /mcp` (`initialize` and `tools/list`) before submitting so Smithery's automated inspection passes.

### 2. Glama (`https://glama.ai/mcp/servers`)
- **Submission URL:** `https://glama.ai/mcp/servers/add`
- **Repository URL:** `https://github.com/arshiaxbt/karchin`
- **Remote Endpoint:** `https://karchin.arshiaxbt.workers.dev/mcp`
- **Category:** `Search` / `Productivity` / `Jobs`
- **Checklist:** Verify README links to `/mcp-guide` and `docs/mcp.md` for security & read-only documentation badges.

### 3. PulseMCP (`https://www.pulsemcp.com`)
- **Submission URL:** `https://www.pulsemcp.com/submit`
- **Server Name:** `Karchin`
- **Server URL / Repo:** `https://github.com/arshiaxbt/karchin`
- **Remote Endpoint:** `https://karchin.arshiaxbt.workers.dev/mcp`
- **Short Summary:** `Bilingual Persian/English Iranian job search & skill matching MCP server with disclosed Toman salaries.`

### 4. mcp.so (`https://mcp.so`)
- **Submission URL:** `https://mcp.so/submit`
- **Type:** `Remote HTTP` (`Streamable HTTP`)
- **URL:** `https://karchin.arshiaxbt.workers.dev/mcp`
- **Homepage:** `https://karchin.arshiaxbt.workers.dev/mcp-guide`
- **Tags:** `jobs, iran, persian, career, search`

### 5. Awesome MCP Servers (`punkpeye/awesome-mcp-servers` & `modelcontextprotocol/servers`)
- **Repo:** `https://github.com/punkpeye/awesome-mcp-servers`
- **Section:** `Search` or `Aggregators` / `Job Search`
- **Ready-to-paste PR line:**
  ```markdown
  - [arshiaxbt/karchin](https://github.com/arshiaxbt/karchin) 📇 ☁️ - Evidence-first Iranian job search and bilingual Persian/English skill matcher ([Hosted Streamable HTTP MCP](https://karchin.arshiaxbt.workers.dev/mcp-guide)).
  ```
- **Official Registry (`modelcontextprotocol/servers`):**
  - Open PR adding Karchin under Community Servers (`Remote / Hosted`) pointing to `https://github.com/arshiaxbt/karchin` and `https://karchin.arshiaxbt.workers.dev/mcp`.
