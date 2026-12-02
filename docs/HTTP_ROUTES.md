# Nexus HTTP Routes and Access Control

This lists every HTTP route the local services expose and what protects it. It reflects the code as of v1.5.2.

## Global rules (every listener)

Every request first goes through the request guard (`apps/bridge/src/http-guard.ts`, mirrored in `apps/server/src/security/http-guard.ts`):

- **Browser requests** (anything carrying `Origin`, or `Sec-Fetch-*` headers) are accepted only from trusted origins: the WebAgent extension (`chrome-extension://`, `moz-extension://`, `edge-extension://`), the desktop app (`tauri://localhost`, `tauri.localhost`), loopback pages (`localhost`, `127.0.0.1`, `[::1]`, any port) and, over HTTPS only, the AI sites WebAgent supports. This applies to **every method, reads included**. When `Origin` is missing on a cross-site request, the `Referer` origin is used instead. Untrusted or opaque (`null`) origins get `403 ORIGIN_NOT_TRUSTED`.
- **CORS** headers are sent only to a trusted origin, echoing that origin. There is no `Access-Control-Allow-Origin: *`.
- **Host header (DNS rebinding)**: accepted hosts are loopback names, IP literals, the host of `PUBLIC_BASE_URL`, and hosts listed in `NEXUS_ALLOWED_HOSTS` (comma-separated). A browser request with any other `Host` and an untrusted origin gets `403 HOST_NOT_ALLOWED`. Set `NEXUS_ALLOWED_HOSTS` if you expose Nexus through a tunnel hostname that browsers open directly.
- **Non-browser clients** (CLI tools, MCP agents, tunnel connectors) send neither `Origin` nor `Sec-Fetch-*` and are not affected by the two browser rules. Any local process can therefore reach the routes marked "local / trusted origin" below. Nexus treats local processes running as your user as trusted; it does not defend against malware already on the machine.

Rejections are HTTP 403 with these `code` values:

| Listener | Untrusted browser origin | Unknown `Host` | Remote host / tunnel, origin not allowed |
|---|---|---|---|
| Bridge, managed stdio MCP gateways, fallback gateway, Unity listener | `ORIGIN_NOT_TRUSTED` | `HOST_NOT_ALLOWED` | `ORIGIN_NOT_ALLOWED` (bridge only) |
| Core Server | `BROWSER_CROSS_ORIGIN_FORBIDDEN` | `HOST_NOT_ALLOWED` | `ORIGIN_NOT_ALLOWED` |

Requests through a remote host or tunnel (forwarding headers or a non-loopback `Host`) are further limited to ChatGPT, OpenAI, Google AI Studio and DeepSeek origins (hostname equal to or a subdomain of the allowed domain).

See [THREAT_MODEL.md](THREAT_MODEL.md) for the residual risk of token-free routes.

Legend:

- **lm_ token**: loopback connection, no proxy headers, loopback `Host`, plus the management token.
- **Bearer**: an `lb_` access token or OAuth access token, validated.
- **local / trusted origin**: no token; protected by the global rules above.
- **public metadata**: no token; returns no user data.

## Bridge / MCP gateway — `127.0.0.1:8787` (`apps/bridge`)

| Route | Methods | Protection | Returns / does |
|---|---|---|---|
| `/`, `/health`, `/api/health`, `/api/version`, `/version` | GET, HEAD | public metadata | version, status |
| `/.well-known/oauth-protected-resource*`, `/.well-known/oauth-authorization-server`, `/.well-known/openid-configuration`, `/oauth/jwks.json` | GET | public metadata | OAuth discovery |
| `/oauth/manifest`, `/.well-known/nexus-tool-manifest` | GET | public metadata | tool names and schemas |
| `/oauth/register`, `/oauth/authorize` | any | disabled | returns an error |
| `/oauth/token` | POST | client credentials / PKCE | issues tokens |
| `/oauth/requests` | GET | lm_ token | pending OAuth requests |
| `/oauth/requests/:id/status` | GET | local / trusted origin | status of one request (unguessable id) |
| `/oauth/requests/:id/resolve` | POST | lm_ token | approve / deny |
| `/oauth/connections`, `/oauth/connections/:id/disconnect`, `/oauth/connections/:id/refresh`, `/oauth/connections/clean-expired` | GET, POST | lm_ token | OAuth connections |
| `/mcp`, `/mcp/*`, `/api/mcp` | GET, POST, DELETE | see [MCP access rules](#mcp-access-rules-since-v151) | MCP sessions and tool calls |
| `/unity/*`, `/api/unity/*` (service, permission, mode, ledger, evidence, gamedev-mcp, hierarchy, inspector, console, action, runtime, tools, circuit-breaker, endpoint) | GET, POST | local / trusted origin | Unity integration state and actions |
| `/api/project-builder/projects`, `/api/project-builder/projects/*`, `/api/project-builder/capabilities`, `/api/project-builder/providers` | GET, POST | local / trusted origin | project goals, ledger, evidence; create/run |
| `/api/mcp/providers`, `/api/mcp/providers/*` | GET, POST | local / trusted origin | provider registry, logs, metrics |
| `/api/mcp/managed`, `/api/mcp/managed/*`, `/api/mcp/auto-install` | GET, POST | local / trusted origin | managed MCP processes, logs, config |
| `/api/mcp/remote`, `/api/mcp/remote/*` | GET, POST | local / trusted origin | remote MCP services (tokens masked) |
| `/api/mcp/token-mode`, `/api/mcp/security-policy`, `/api/mcp/security-policy/unrestricted`, `/api/mcp/security-policy/trust` | GET, POST | local / trusted origin | policy state and changes |
| `/api/mcp/execute`, `/api/mcp/batch`, `/api/mcp/execute-script`, `/api/mcp/catalog` | GET, POST | local / trusted origin | tool and script execution |
| `/nexus-browser`, `/nexus-browser/icon.png`, `/proxy`, `/nexus-proxy`, `/api/nexus-browser/*`, `/api/nexus-reader/extract`, `/api/browser/open`, `/api/browser/open-system` | GET, POST | local / trusted origin | built-in browser portal |

The "local / trusted origin" routes are the ones the desktop app and WebAgent call without a token. Before v1.4.7 the GET routes in this group were readable by any web page (wildcard CORS, no origin check on reads).

## Core Server — `127.0.0.1:18080` (`apps/server`)

- Request guard as above, plus the existing CORS allowlist (loopback, `tauri://localhost`, `tauri.localhost`).
- `/api/management`, `/api/intelligence`, `/api/tokens`, `/api/approvals`, `/api/projects`, `/api/runners`, `/api/skills`, `/api/status`: refused when any proxy header is present; route handlers require the management token.
- Requests through a remote host are limited to ChatGPT, OpenAI, Google AI Studio and DeepSeek origins, matched by exact hostname or subdomain.

- `/mcp` (GET, POST): see [MCP access rules](#mcp-access-rules-since-v151). Requests that pass are forwarded to the bridge on `8787`.

<a id="mcp-access-rules-since-v151"></a><a id="mcp-access-rules-v149"></a>
## MCP access rules (since v1.5.1)

These apply to `/mcp` on the bridge (`8787`) and on the Core Server (`18080`).

**Without a token.** Accepted only when all of these hold; otherwise `401` with code `MISSING_TOKEN`, `initialize` included:

- the TCP peer is a loopback address (`127.0.0.1`, `::1`, `::ffff:127.0.0.1`);
- no forwarding header is present (`CF-Connecting-IP`, `CF-Ray`, `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Proto`, `X-Real-IP`, `X-Original-Host`, `True-Client-IP`, `Fastly-Client-IP`, `Forwarded`);
- `Host`, if present, is `127.0.0.1`, `localhost` or `::1`;
- `Origin`, if present, is a trusted browser origin (see Global rules).

Requests without a token are not scope-limited. This is the path WebAgent and other local tools use.

**Order of checks for forwarded requests.** A request that carries a forwarding header, or a `Host` other than loopback, is first checked against the remote origin rule: it must come from an allowed origin (`Origin` or `Referer` host is ChatGPT, OpenAI, Google AI Studio or DeepSeek, exact hostname or subdomain) or, with no `Origin` and no `Referer`, have a `User-Agent` that contains `openai`, `chatgpt` or `oai-`. If it does not, it gets `403` with code `ORIGIN_NOT_ALLOWED` before the token is checked. If it does and has no token, it gets `401 MISSING_TOKEN`. Tested on Windows on 2026-12-01: a request with `X-Forwarded-For` or `CF-Connecting-IP`, no token and no allowed origin or user agent got `403 ORIGIN_NOT_ALLOWED` on both ports.

**With a token.** An unknown, revoked or expired token gets `401` (`TOKEN_NOT_FOUND`, `TOKEN_REVOKED`, `TOKEN_EXPIRED`), from loopback too. An empty `Bearer` value gets `401 MISSING_TOKEN`.

**`lb_` token scopes.** Checked before the request is forwarded. A `tools/call` the token's scopes do not cover gets HTTP `403` with JSON-RPC error `-32003` and `data.code` `MCP_SCOPE_DENIED`, `data.requiredScope` and `data.tool`; nothing is forwarded. A batch is refused as a whole if any call in it is refused.

| Scope needed | Gateway tools |
|---|---|
| `read` | `nexus_project_list`, `nexus_project_info`, `nexus_directory_list`, `nexus_file_read`, `nexus_git_status`, `nexus_runtime_list`, `nexus_project_status`, `nexus_project_artifact_get`, `nexus_capability_list`, `nexus_get_active_directives`, `nexus_session_cache_load`, `nexus_session_cache_list`, `nexus_discover_tools`, `nexus_get_tool_schema`, `nexus_handle_read`, `nexus_checkpoint_load`, `nexus_checkpoint_list` |
| `write` | `nexus_file_create`, `nexus_file_write`, `nexus_session_cache_save`, `nexus_session_cache_clear`, `nexus_session_handoff`, `nexus_checkpoint_save` |
| `execute` | `nexus_run_script`, `nexus_batch_execute`, `mcp_batch_execute`, `nexus_relay_dispatch`, `nexus_wait_condition`, `nexus_project_blueprint_submit`, `nexus_project_replan` |
| the inner tool's scope | `nexus_execute_action` with an exact canonical tool name and no `provider` |
| `read` + `write` + `execute` | any other tool name, aliases, external MCP tools, and `nexus_execute_action` with `provider` set |

A token holding `read`, `write` and `execute` is not filtered. An active Full Control (Extended) session for the token grants all scopes while it lasts.

On `8787`, a request with an `lb_` token is handed to the Core Server's `/mcp` (`NEXUS_CORE_URL`, default `http://127.0.0.1:18080`), which applies these checks and forwards allowed requests back to the bridge. OAuth access tokens (`mcp_oa_…`) are validated by the bridge and are not covered by this scope table.

**Before v1.5.1**: `/mcp` accepted requests without a token from anywhere, including through a tunnel; on `8787` an invalid token from loopback was accepted; and `lb_` scopes were not applied to tool calls forwarded through the gateway, so a Read-Only token could call write tools.

## Integrated gateway (fallback) — `127.0.0.1:8787` (`apps/server/src/mcp-gateway`)

Only used when the bundled bridge is not running.

| Route | Methods | Protection |
|---|---|---|
| `/health`, `/api/health` | GET | public metadata (project count) |
| `/mcp` | GET, POST | Bearer (always required) |

## Managed stdio MCP gateways — `127.0.0.1:<configured port>` (`apps/bridge/src/generic-mcp/native-stdio-gateway.ts`)

One listener per managed stdio MCP service, started on the port set in that service's config. It forwards MCP requests (`initialize`, `tools/list`, `tools/call`) to the child process.

| Route | Methods | Protection |
|---|---|---|
| any path | GET, POST, DELETE | local / trusted origin (request guard since v1.4.8; wildcard CORS and no guard before) |

## Unity service listener (`apps/server/src/routes/unity-service-manager.ts`)

Request guard as above on HTTP requests and on WebSocket upgrades (since v1.4.8); no wildcard CORS.
