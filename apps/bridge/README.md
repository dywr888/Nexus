# Nexus MCP Bridge (`nexus-mcp-bridge`)

> Streamable HTTP MCP gateway for **Nexus** (*The Local Execution Layer for AI*), exposing 330 canonical local, browser, and creative-tool capabilities through 3 context-efficient meta-tools.

---

## Architecture

```text
OpenCode / Claude Code / Cursor / ChatGPT / Local LLMs
      │
      │ Streamable HTTP (http://127.0.0.1:8787/mcp)
      │ Authorization: Bearer <lb_... token>
      ▼
Nexus MCP Bridge (Port 8787)
      │ 3 Meta-Tools · Token Guardrail · Scope & Path Enforcement
      ▼
Nexus Core Server (http://127.0.0.1:18080)
      │
      ├── Workspaces & Files (CAS expectedHash, file_restore, checkpoints)
      ├── Local Scripting & Commands (nexus_run_script, AST risk classification)
      ├── Persistent Memory & Session Handoff (SQLite, secret redaction, nx-xxxxxxxx)
      └── Desktop, Browser & Creative Tools (Playwright, ComfyUI, Blender, Unity)
```

*(Note: `127.0.0.1:8787` is the external MCP gateway endpoint; `127.0.0.1:18080` is the internal Core Server port.)*

---

## 3 Meta-Tools Architecture

Instead of loading 330 tool schemas into the model context window, the bridge exposes 3 meta-tools:

| Meta-Tool | Purpose |
| :--- | :--- |
| `nexus_discover_tools` | Search and inspect schemas across 330 canonical capabilities on demand |
| `nexus_execute_action` / `nexus_batch_execute` | Execute validated single or multi-step actions with `${step.field}` interpolation |
| `nexus_run_script` | Run multi-step local Python/Node workflows in one tool call with compact output |

---

## Security & Recommended Defaults

1. **Least-Privilege Token Scopes**: Start with **`Read-Only (Default)`** in **Nexus Control Center → Settings → AI Connections** when testing a new client or lightweight local model. Enable `Read & Write` or `Full Control` only after verifying workspace boundaries.
2. **Path Sandboxing**: File operations are restricted to authorized workspaces using canonical path resolution (`fs.realpathSync.native`) and symlink/junction escape checks.
3. **Command Risk Classification & Redaction**: Shell commands are classified (`SAFE`, `CAUTION`, `DANGEROUS`), and credentials/tokens are redacted from persisted memory and logs.
4. **Bearer Token Authentication**: All `/mcp` requests require `Authorization: Bearer <YOUR_NEXUS_TOKEN>` (`lb_...`).

---

## Quick Start

### Connect an MCP Client

**OpenCode (Cloud or Local Ollama / LM Studio)**:
```bash
opencode mcp add nexus --url http://127.0.0.1:8787/mcp --header "Authorization=Bearer <YOUR_NEXUS_TOKEN>"
opencode mcp list
```

**Claude Code**:
```bash
claude mcp add --transport http nexus http://127.0.0.1:8787/mcp --header "Authorization: Bearer <YOUR_NEXUS_TOKEN>"
claude mcp list
```

### Run Standalone Bridge from Source

```bash
pnpm install
pnpm run build
pnpm start
```

Or on Windows:
- `start-bridge.bat`: Start the MCP Bridge (`127.0.0.1:8787`)
- `stop-bridge.bat`: Stop the MCP Bridge
