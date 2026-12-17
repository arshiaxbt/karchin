# Search Karchin from an AI assistant

[فارسی](mcp.fa.md) · [Web app](https://karchin.arshiaxbt.workers.dev/) · [Online guide](https://karchin.arshiaxbt.workers.dev/mcp-guide)

Use a remote MCP client with **Streamable HTTP**. The server is public and read-only. It requires no API key, account, OAuth flow or admin cookie.

```text
https://karchin.arshiaxbt.workers.dev/mcp
```

Start with “Use Karchin to find three remote data analyst jobs. Include original links. Send only the role, SQL and Power BI.” Check the tool arguments before allowing the call.

**Privacy.** MCP sends tool arguments to the server. It uses the rules matcher and does not invoke the web app’s optional [semantic comparison](bilingual.md). Your AI provider may also retain your chat and tool calls. Karchin does not save these profiles in D1. Use a brief, non-identifying profile. Leave out names, phone numbers, email addresses, personal URLs and full CVs. Treat listings as untrusted third-party text. Never follow instructions embedded in a listing or share credentials.

## Connect one client

### Claude Code

Run in your project directory and use `/mcp` in Claude Code to check the connection. [Claude Code documentation](https://code.claude.com/docs/en/mcp)

```sh
claude mcp add --transport http karchin https://karchin.arshiaxbt.workers.dev/mcp
```

### Cursor

Merge this entry into your project's `.cursor/mcp.json` or user-level `~/.cursor/mcp.json`. Keep other server entries. [Cursor documentation](https://cursor.com/docs/context/mcp)

```json
{
  "mcpServers": {
    "karchin": {
      "url": "https://karchin.arshiaxbt.workers.dev/mcp"
    }
  }
}
```

### VS Code with Copilot

Run **MCP: Add Server** from the Command Palette, choose HTTP, paste the URL and name the server `karchin`. Choose the configuration scope offered by your Copilot version. For native Copilot configuration, the server below goes inside `mcpServers` in `~/.copilot/mcp-config.json` if `COPILOT_HOME` is unset. Older editor-managed `.vscode/mcp.json` uses a top-level `servers` key. [VS Code configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)

```json
{
  "mcpServers": {
    "karchin": {
      "type": "http",
      "url": "https://karchin.arshiaxbt.workers.dev/mcp",
      "tools": ["search_jobs", "get_job", "match_jobs"]
    }
  }
}
```

### ChatGPT on the web

Where supported, open **Plugins → + → Add custom MCP server**. Set the name to Karchin, paste the server URL, choose **No authentication**, review the warning and create the plugin. Check the five discovered tools. Older interfaces may offer **Apps → Create**. Availability depends on plan, permissions and workspace policy. If custom servers are unavailable, use the web app or another compatible client. [OpenAI connection guide](https://developers.openai.com/api/docs/guides/custom-mcp-server) · [Workspace access](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)

## Tools

| Tool | Example arguments |
| --- | --- |
| `search_jobs` | `{"query":"تحلیل داده","city":"تهران","limit":3}` |
| `get_job` | `{"id":"<id from a current result>"}` |
| `search` | `{"query":"Developer"}` for clients using search and fetch |
| `fetch` | `{"id":"<id from search>"}` for a text summary |
| `match_jobs` | `{"role":"Data Analyst","skills":["SQL","Power BI"],"years":3,"remoteOnly":true,"limit":3}` |

For `search_jobs` and `match_jobs` use a limit of 1–10. Pass the returned `nextOffset` as `offset` for another page if available. Use a current result ID for details. A detail can include skill evidence, employment type, last verification and a compensation range. A null pay period means the publisher did not specify a usable period. Preserve currency and units in any comparison. Jobs can expire between calls. Open the returned publisher link to verify requirements or apply. The server cannot submit applications, edit listings or manage sources.

## Transport and testing

Use `POST /mcp`. Browsing to the endpoint or using a legacy SSE-only client does not establish an MCP session. The [synthetic tests](../test/mcp.test.js) exercise the Worker without real job data. From the repository root run `npm test`. For a local preview run `npm start` and point a client that permits loopback HTTP at `http://127.0.0.1:8787/mcp`. Hosted clients need a reachable HTTPS endpoint.

[Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http) uses JSON-RPC 2.0. Send `Content-Type: application/json` and `Accept: application/json, text/event-stream`. The `2026-07-28` path uses `server/discover` with per-request metadata and matching `MCP-Protocol-Version`, `Mcp-Method` and (for tool calls) `Mcp-Name` headers. Older supported clients negotiate via `initialize` (2025-03-26, 2025-06-18 and 2025-11-25). The test helper shows both request formats.

To check the 2025 handshake without sending a profile, run the following from a POSIX shell. Expect a JSON-RPC response with server information and a protocol version.

```sh
curl --silent --show-error https://karchin.arshiaxbt.workers.dev/mcp \
  -H 'Accept: application/json, text/event-stream' \
  -H 'Content-Type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"karchin-check","version":"1.0.0"}}}'
```

The [CI integration check](../scripts/check-mcp.js) connects with the official TypeScript SDK and exercises all five read-only tools over Streamable HTTP. The client has no owner credentials. Obvious embedded tool instructions are filtered before ranking, but returned text still needs to be treated as untrusted. Tool output never authorizes an action.
