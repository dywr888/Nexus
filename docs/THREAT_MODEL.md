# Nexus Threat Model (STRIDE & Defense-in-Depth Analysis)

**Applies to**: Nexus — current releases.

---

## 1. Scope, System Architecture & Trust Boundaries

Nexus connects autonomous AI developer agents (such as DeepSeek, ChatGPT, Codex, Cursor) to local software repositories on a user's computer via the Model Context Protocol (MCP 2026-07-28).

The system consists of four primary components:
1. **AI Client**: External or local process connecting via `POST /mcp` using a Bearer token (`lb_...`).
2. **Nexus Server**: Fastify-based HTTP server managing tokens, projects, audit records, and loopback routes.
3. **Nexus Runner**: Daemon executing verified filesystem, Git, and structured command operations inside authorized project sandboxes.
4. **Desktop Control Center**: Tauri 2 + React 19 UI providing user-in-the-loop oversight, token generation, and approval management.

```text
               TRUST BOUNDARY 1: Untrusted / Semi-Trusted AI Input
                                      │
                                      ▼
             [ AI Client (DeepSeek, ChatGPT, Codex, Cursor) ]
                                      │
                 MCP 2026-07-28 Streamable HTTP (POST /mcp)
                    Bearer Token Domain: lb_*
                                      │
                                      ▼
             ┌─────────────────────────────────────────────────┐
             │            Nexus Server (Node.js)               │
             │  - SQLite (WAL Mode, Pre-migration Backups)     │
             │  - Loopback Enforcer (127.0.0.1, ::1 only)      │
             │  - DNS Rebinding / Browser Pivot Defense        │
             │  - Token Domain Boundary (lb_ vs lbr_ vs lm_)   │
             └─────────────────────────────────────────────────┘
                   │                                     │
  Runner WebSocket │ lbr_*            Management REST    │ lm_* (Local Only)
  TRUST BOUNDARY 2 │                  TRUST BOUNDARY 3   │
                   ▼                                     ▼
┌──────────────────────────────────────┐     ┌───────────────────────────────┐
│     Nexus Runner Daemon              │     │  Desktop Control Center (GUI) │
│ - Canonical Path Sandboxing          │     │ - Tauri 2 Webview (No shell)  │
│ - Structured Specs, Policy Checks    │     │ - Human Approval Center       │
│ - Git Command Hijack Defense         │     │ - Emergency Kill Switch       │
│ - Process Tree Termination           │     │ - Activity & Audit Viewer     │
└──────────────────────────────────────┘     └───────────────────────────────┘
                   │
  TRUST BOUNDARY 4 │ User-Authorized Repositories Only
                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       Local Filesystem & Project Trees                      │
│                  (e.g., C:\Users\user\Projects\my-app)                      │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Comprehensive 14-Vector Threat Analysis

### Vector 1: Prompt Injection & AI Agent Manipulation
- **Threat**: A malicious repository file (e.g. `README.md`, comments in code) contains adversarial instructions designed to trick the AI into executing destructive actions, exfiltrating credentials, or overwriting files outside the project.
- **Impact**: Unauthorized modifications, data leakage, or service abuse.
- **Mitigation & Countermeasures**:
  - **Tool Parameter Boundary**: In the default safe configuration, the AI client cannot supply raw operating system commands, and file paths are confined to authorized project roots. Command execution (`safe-only`, `project-code`) and Unrestricted Mode are opt-in per project.
  - **Human-in-the-Loop Approvals**: Potentially disruptive actions (such as project code execution or write access on read-only projects) require manual user approval with SHA-256 parameter binding.
  - **Global Pause & Emergency Stop**: User can pause all AI tool executions immediately with zero disruption to runner operations.

### Vector 2: Path Traversal & Windows Path Canonicalization
- **Threat**: Attackers supply crafted path inputs attempting to traverse outside the authorized repository directory.
- **Attack Variations Addressed**:
  - Classic traversal (`../`, `..\`, `....//`).
  - URL / percent-encoded traversal and null bytes (`%2e%2e%2f`, `%00`).
  - Unicode fullwidth slashes (`\uFF0F` `／`, `\uFF3C` `＼`).
  - Windows Alternate Data Streams (`filename.txt::$DATA`, `file.txt:hidden`).
  - Windows 8.3 short filename aliasing (`PROGRA~1`, `DOCUME~1`).
  - UNC network paths (`\\attacker-host\share`).
  - Device namespaces (`\\.\`, `\\?\`, `CON`, `PRN`, `AUX`, `NUL`, `COM1-9`, `LPT1-9`).
- **Mitigation & Countermeasures**:
  - Every path is processed through `validateWindowsPathSecurity` and `canonicalizePath` before access.
  - The resulting realpath is verified against the canonical project root using case-normalized path prefix comparisons (`path.relative(root, resolved)`).

### Vector 3: Command Injection & Arbitrary Code Execution
- **Threat**: AI models attempting to pass shell command separators (`&`, `|`, `;`, `` ` ``, `$()`) or arbitrary shell strings.
- **Impact**: Remote Code Execution (RCE) on the host workstation.
- **Mitigation & Countermeasures**:
  - **Command Execution Modes** (per project, set by the user):
    - `disabled` (default for new projects): no commands run.
    - `safe-only`: only inspection commands and tests classified as `SAFE` run. Everything else is denied outright; there is no approval prompt in this mode.
    - `project-code` (requires `read-write`): inspection, test, lint, typecheck, git-read, build and package-script commands run **without per-command approval**; dev-server and package-install commands require approval. The executable allowlist includes interpreters and shells (`node`, `python`, `bash`, `sh`, `cmd`, `powershell`, `pwsh`), and commands such as `bash -c` or `powershell -Command` are classified `CAUTION` and fall in the package-script category, so they run without a prompt. The classifier looks at the outer executable and does not parse the string passed to `-c` / `-Command` / `/c`, so treat `project-code` as equivalent to giving the AI a shell in that workspace. Enable it only for workspaces you trust.
    - Commands classified `DANGEROUS` (e.g. `git push --force`, `rm -rf /`) are denied in every mode unless Unrestricted Mode is enabled (off by default).
    - A per-project trust policy can tighten this (`ask` or `deny` for commands, or per-category rules).
    - **Unrestricted Mode** turns the command safety layer off: policy denials are bypassed. It is off by default and must be enabled explicitly.
  - **Structured Command Specifications**: Commands can only be executed via strongly typed `CommandSpec` schemas: `tool-version`, `node-script`, `python-script`, or `package-script`.
  - Process arguments are passed as discrete string arrays (`spawn(executable, args, { shell: false })`), so arguments are not subject to shell expansion.

### Vector 4: Git Command & Process Hijacking
- **Threat**: Malicious `.git/config` or crafted arguments invoking external programs via Git configuration keys (e.g., `core.fsmonitor`, `diff.external`, `pager`, `textconv`, or Git hooks).
- **Impact**: Code execution triggered during read-only Git status or diff operations.
- **Mitigation & Countermeasures**:
  - All Git invocations explicitly override dangerous configuration settings via command-line flags:
    `-c core.fsmonitor= -c diff.external= -c core.pager=cat -c core.hooksPath=/dev/null`.
  - Git operations are exposed as structured tools (`status`, `diff`, `log`, branch list/create/switch, `stage`/`unstage`, `commit`) that run only inside authorized projects. There is no structured push tool. A `git push` issued through command execution is classified by the risk engine: a regular push is `CAUTION` and a force push is `DANGEROUS` (see T7 in [BENCHMARKS](BENCHMARKS.md)).

### Vector 5: Token Theft, Forgery, and Domain Cross-Contamination
- **Threat**: An attacker acquiring an MCP token tries to authenticate as a Runner or access administrative management endpoints, or vice versa.
- **Impact**: Privilege escalation, unauthorized token minting, or project reconfiguration.
- **Mitigation & Countermeasures**:
  - **Three Disjoint Token Domains**:
    - `lb_`: Model Context Protocol clients only.
    - `lbr_`: Runner WebSocket connection only.
    - `lm_`: Desktop Management REST API only.
  - Using an `lb_` or `lbr_` token on `/api/management/*` immediately returns HTTP 401 `INVALID_TOKEN_TYPE`.
  - Tokens use 256-bit CSPRNG entropy (`crypto.randomBytes(32)`).
  - Plaintext tokens are returned once upon creation and never persisted.
  - Database stores only SHA-256 digests (`token_hash`), compared with `crypto.timingSafeEqual`.

### Vector 6: DNS Rebinding & Web Browser Pivot Attacks
- **Threat**: A victim visits a malicious website in Chrome/Firefox/Edge. The attacker uses DNS rebinding or cross-origin `fetch` to pivot into `http://127.0.0.1:port/api/management` to steal tokens or alter projects.
- **Impact**: Host takeover from the browser sandbox.
- **Mitigation & Countermeasures**:
  - **Request Guard (all listeners, every method)**: Browser requests (those carrying `Origin` or `Sec-Fetch-*` headers) are accepted only from trusted origins: the WebAgent extension, the desktop app, loopback pages, and over HTTPS the AI sites WebAgent supports. Reads are covered as well as writes. When `Origin` is absent on a cross-site request, the `Referer` origin is checked. Others get HTTP 403 `ORIGIN_NOT_TRUSTED`.
  - **No Wildcard CORS**: CORS headers are returned only to a trusted origin, echoing that origin.
  - **Host Header Validation**: A browser request whose `Host` is not a loopback name, an IP literal, the `PUBLIC_BASE_URL` host or a host in `NEXUS_ALLOWED_HOSTS` is rejected with HTTP 403 `HOST_NOT_ALLOWED` unless its origin is trusted, so a rebound attacker hostname cannot reach the API.
  - **Scope**: Non-browser local processes are not restricted by these rules; Nexus treats processes running as your user as trusted. See [HTTP_ROUTES.md](HTTP_ROUTES.md) for each route's protection.
  - **History**: Before v1.4.7 the bridge on port 8787 sent `Access-Control-Allow-Origin: *` and only checked the origin of state-changing requests, so any web page could read its unauthenticated GET routes (project-builder state, managed MCP service lists and logs, remote MCP service lists). Fixed in v1.4.7. v1.4.7 missed two listeners: the per-service managed stdio MCP gateways (wildcard CORS, no origin check, could forward `tools/call` from any web page) and WebSocket upgrades on the Unity service listener. Both are covered from v1.4.8.
  - **Management Secret Required**: Management routes require the local secret (`lm_...`).

### Known Residual Risk: Token-Free Bridge Routes
- **What**: Many bridge routes on `8787` take no token (Project Builder, managed MCP services and logs, remote MCP list, `/api/mcp/execute`, `/api/mcp/execute-script`, and the external-MCP security policy routes). They are protected only by the request guard (trusted browser origin, allowed `Host`).
- **Who can still call them**: (1) scripts on any page of a trusted AI site, if that site were compromised (e.g. XSS), from the user's browser while Nexus runs; (2) any program running locally as the user.
- **Notable**: `POST /api/mcp/security-policy/unrestricted` takes no token and turns on Unrestricted Execution Mode for external MCP tools (their calls run without approval). `POST /api/mcp/security-policy/trust` marks an external MCP server as trusted. Both are reachable by the two callers above.
- **Why not fixed yet**: the desktop app and WebAgent call these routes without a token; requiring one needs coordinated changes in both. Planned as separate work.
- **What users can do now**: open AI sites only while using them with Nexus and close unneeded tabs while Nexus runs; in the desktop app, check that MCP Servers → Global MCP Safety shows PROTECTED and review which external MCP servers are trusted. Local processes running as the user are out of scope by design.
- **Not affected**: management routes that require the per-install management token.

### Token-Free `/mcp` Access (since v1.5.1)
- **Rule**: `/mcp` accepts a request without a token only from this machine (loopback peer, no forwarding headers, loopback `Host`) with no browser origin or a trusted one. Tunnel and proxy traffic needs a token. See [HTTP_ROUTES.md](HTTP_ROUTES.md#mcp-access-rules-since-v151).
- **Residual risk**: requests without a token have full access. Two kinds of caller can make them: (1) any program running locally as the user; (2) scripts on a trusted AI site, if that site were compromised (e.g. XSS), from the user's browser while Nexus runs. Websites outside the trusted list cannot call `/mcp` from the browser.
- **Scopes**: `lb_` token scopes are enforced on `8787` and `18080` from v1.5.1. Before v1.5.1 they were not applied to tool calls forwarded through the gateway.

### Vector 7: Malicious Web Content & XSS in Desktop Activity/Audit
- **Threat**: Project filenames, file contents, or error messages containing HTML/JavaScript tags (`<script>alert(1)</script>`) executed within the Desktop UI webview.
- **Impact**: Local webview compromise, session hijacking, or unauthorized approval clicks.
- **Mitigation & Countermeasures**:
  - **Zero Raw HTML / InnerHTML**: All Desktop UI rendering in React 19 uses JSX text nodes which automatically HTML-entity-encode all strings.
  - **Safe Audit Whitelist**: Audit records strip raw content, arguments, and stdout before storing or serving to the UI.

### Vector 8: Symlink & Hardlink Junction Exploitation
- **Threat**: A project directory contains symlinks or NTFS directory junctions pointing to sensitive system paths (e.g., `C:\Windows\System32`, `C:\Users\user\.ssh`).
- **Impact**: Reading or writing sensitive files outside the project sandbox.
- **Mitigation & Countermeasures**:
  - The Runner resolves realpaths (`fs.realpath`) before performing reading, writing, patching, or deletion.
  - If a symlink resolves to a target path outside the project's canonical root, the operation is rejected with `PATH_OUTSIDE_PROJECT`.

### Vector 9: Sensitive File & Credential Exposure
- **Threat**: The AI client reads credentials from `.env`, `.git/config`, `id_rsa`, or private certificates.
- **Impact**: Secret exfiltration.
- **Mitigation & Countermeasures**:
  - **Sensitive File Policy**: Built-in pattern blacklist blocks reading or listing files matching sensitive patterns (`.env*`, `*.pem`, `*.key`, `id_*`, `credentials*`, etc.).
  - **Canary Redaction in Audit**: Audit logs are designed to exclude file contents, patches, and command arguments.

### Vector 10: Denial of Service & Resource Exhaustion
- **Threat**: AI client spawns infinite background jobs, writes gigabytes of files, or floods the server with requests.
- **Impact**: Disk exhaustion, CPU saturation, memory exhaustion.
- **Mitigation & Countermeasures**:
  - **In-Memory Rate Limiting**: Per-token rate limiting on MCP requests (default 60 req/min).
  - **Job Concurrency & Execution Limits**: Strict caps on concurrent background jobs; mandatory `timeoutMs` (max 300,000ms / 5 minutes).
  - **Process Tree Kill**: Immediate termination of runaway child processes and their subchildren (`taskkill /PID <pid> /T /F`).
  - **Automated Backup Pruning**: Maximum 100 backups per project with a 100 MiB total quota; oldest backups automatically evicted.

### Vector 11: State Tampering & SQLite Database Corruption
- **Threat**: Crash during database migration or concurrent writes corrupting configuration and token state.
- **Impact**: Service unavailability or loss of project authorization state.
- **Mitigation & Countermeasures**:
  - **WAL Mode**: SQLite configured with Write-Ahead Logging (`PRAGMA journal_mode = WAL`) and foreign key enforcement (`PRAGMA foreign_keys = ON`).
  - **Pre-Migration Backups**: Every schema migration creates an automatic timestamped backup copy (`<dbPath>.pre-migration.bak`).
  - **Atomic Config Writes**: Application configuration writes use atomic rename patterns (`write tmp -> rename`).

### Vector 12: Desktop UI Hijacking & Native Capability Escalation
- **Threat**: Compromised webview executing OS commands through Tauri IPC.
- **Impact**: Privilege escalation to the desktop user.
- **Mitigation & Countermeasures**:
  - **Zero Shell Plugin**: `tauri-plugin-shell` is completely omitted from desktop capabilities.
  - **Zero FS Plugin**: `tauri-plugin-fs` is disabled for webview; file operations must route through verified Nexus server APIs.
  - **Scoped Dialog Plugin**: `@tauri-apps/plugin-dialog` is restricted strictly to folder selection (`open` directory picker).

### Vector 13: Runner-Server MitM & Desynchronization
- **Threat**: An attacker impersonates a Runner daemon or captures messages between Server and Runner over WebSocket.
- **Impact**: Hijacking execution or intercepting code.
- **Mitigation & Countermeasures**:
  - Runner connects over local WebSocket requiring valid `lbr_` token.
  - Heartbeat ping/pong every 15 seconds; disconnected runners are promptly unregistered.
  - All pending approvals and ephemeral state associated with a runner are immediately expired upon disconnect.

### Vector 14: Supply Chain & Dependency Compromise
- **Threat**: Vulnerabilities or malicious code introduced through third-party npm packages or Rust crates.
- **Impact**: Backdoored binary or runtime vulnerability.
- **Mitigation & Countermeasures**:
  - Pinned lockfiles (`pnpm-lock.yaml`, `Cargo.lock`).
  - Automated CI dependency audits (`pnpm audit`).
  - CycloneDX Software Bill of Materials (`sbom.json`) published for all release artifacts.

---

## 3. Residual Risk & User Responsibilities

1. **User Approvals**: Nexus cannot protect against users blindly approving high-risk actions in the Approval Center without reading the prompt details.
2. **Authorized Project Contents**: Granting access to a folder containing pre-existing malicious code allows that code to be executed when the user runs project scripts.
3. **Local Machine Security**: If the host machine is already compromised with rootkit or malware, Nexus's local security boundaries can be bypassed by processes with equivalent or higher privileges.
