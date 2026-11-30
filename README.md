<p align="right"><a href="README.md">English</a> · <a href="docs/README.zh-CN.md">简体中文</a></p>

<p align="center">
  <img src="docs/assets/nexus-mascot.png" width="130" alt="Nexus Mascot" style="border-radius: 20px; box-shadow: 0 8px 30px rgba(0,0,0,0.15);" />
</p>

<h1 align="center">Nexus</h1>

<p align="center">
  <strong>The Universal Execution Layer for AI</strong><br>
  Connect web AI, local LLMs, and professional AI agents to your computer, development environment, and creative tools.<br>
  <i>3 Meta-Tools · 332 Canonical Capabilities · Token-Efficient Execution · Persistent Tasks · User-Controlled Security</i><br>
  <sub>One gateway. Multiple AI models. Real-world execution.</sub>
</p>

<p align="center">
  <strong><a href="https://github.com/ysunyang4/Nexus/releases/latest">Download Nexus</a></strong> · <strong><a href="#4-quick-start">Quick Start</a></strong> · <strong><a href="#5-live-demonstrations">Watch Demos</a></strong><br>
  <a href="#6-built-for-context-efficient-ai-agents">Three Meta-Tools</a> · <a href="#7-what-you-can-build-with-nexus">Showcase</a> · <a href="https://github.com/ysunyang4/webagent">WebAgent</a> · <a href="PRIVACY.md">Privacy</a> · <a href="LICENSE">License</a>
</p>

<p align="center">
  <a href="https://m8ven.ai/mcp/ysunyang4-nexus-9j6zw4?s=readme"><img src="https://img.shields.io/badge/M8ven-Verified-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="M8ven Verified"></a>
  <img src="https://img.shields.io/badge/MCP_Tools-332_Canonical-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="332 MCP Tools">
  <img src="https://img.shields.io/badge/Meta--Tools-3_Universal-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="3 Universal Meta-Tools">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-2563EB?labelColor=1E40AF&amp;style=flat-square" height="20" alt="License AGPL-3.0"></a>
</p>
<p align="center">
  <a href="https://trendshift.io/repositories/358532?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-358532" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/358532/daily?language=TypeScript" alt="ysunyang4%2FNexus | Trendshift" width="250" height="55"/></a>
</p>

---

## 1. Overview: Three AI Worlds, One Execution Gateway

**Nexus** separates model intelligence from local execution. Whether you rely on browser-based AI subscriptions, local open-source models, or professional MCP coding clients, Nexus connects them to a single, user-governed execution layer covering **ComfyUI, Blender, Unity, AutoCAD, Photoshop, Playwright**, local Git repositories, terminals, and external MCP servers.

| AI Category | How Nexus Helps | Key Outcome |
| :--- | :--- | :--- |
| **🌐 Web AI** | Bridges browser AI tabs to local repositories, terminals, VS Code, and desktop tools via **WebAgent** or **MCP Tunnel**. | **No separate model API key required** for supported web assistants—turn existing web chats into local workstation operators. |
| **🤖 Local Open-Source AI** | Exposes only **3 minimalist meta-tools** over standard Streamable HTTP MCP instead of dumping hundreds of tool schemas. | **Fits small context windows.** Enables lightweight models (Qwen, DeepSeek, Llama, GLM via Ollama / LM Studio / vLLM) to perform structured multi-file workflows. |
| **⚡ Native AI Clients** | Adds **CAS hash concurrency protection**, **atomic file/checkpoint rollback**, **WAL recovery**, and **local batch scripting**. | **Reduced intermediate context overhead** and stronger engineering safeguards for Claude Code, Cursor, OpenCode, Windsurf, and Antigravity. |

---

## 2. Works with Your Favorite AI

Nexus does not lock you into a single vendor or act as an inference engine itself—it enhances the execution capabilities of whichever AI client you already use:

| AI / Client | Integration Method | Notes |
| :--- | :--- | :--- |
| **ChatGPT** | WebAgent / MCP Connector | Supports Streamable HTTP & OAuth 2.0 |
| **Google AI Studio** | WebAgent | Direct local workspace & script execution |
| **Gemini** | WebAgent | Supported browser workflows |
| **DeepSeek / Kimi / Qwen** | WebAgent | Browser-to-local execution |
| **OpenCode** | Streamable HTTP MCP | Works with cloud models and local Ollama / LM Studio models |
| **Claude Code** | Streamable HTTP MCP | One-line `claude mcp add` setup |
| **Cursor / Windsurf / Antigravity / Codex CLI** | Streamable HTTP MCP | Standard `mcpServers` JSON or CLI configuration |
| **Local Open-Source LLMs** | Compatible MCP Clients | Connect Ollama, LM Studio, or vLLM via OpenCode, Cline, or Roo Code |

---

## 3. Why Nexus?

- **Model-Independent Execution**: Separate model reasoning from local tool execution across web assistants, local open-weight models, and native MCP agents.
- **Beyond Code Generation**: Operate local repositories, terminals, Git worktrees, LSP, browsers, documents, Windows UI automation, **ComfyUI**, **Blender**, **Unity**, and external MCP providers.
- **Context-Efficient Tool Architecture**: Access 332 canonical capabilities through 3 meta-tools with on-demand discovery, local scripting, pagination, and built-in Token Guardrail.
- **Durable Engineering Workflows**: Persistent terminals, background jobs, WAL action ledgers, checkpoints, and atomic rollback support tasks that extend beyond a single AI turn.
- **Persistent Project Intelligence**: Store project knowledge, engineering rules, memories (with automatic credential redaction), and reusable skills outside the conversation window.
- **User-Controlled Security**: Manage authorized directories, `read-only` / `read-write` access, command risk classification, backups, and rollback policies from the Desktop Control Center.
- **Extensible MCP Ecosystem**: Aggregate and manage third-party MCP servers behind one unified local gateway.
- **Open-Source and Self-Hosted**: Self-host the Nexus execution infrastructure on your own workstation under the **AGPL-3.0** license.

### More Than an MCP Gateway

Nexus brings together four complementary layers of AI execution:
- **Universal Connectivity** — Connect supported web AI assistants, local LLMs, and native MCP clients.
- **Execution Intelligence** — Discover, compose, and execute tools through a context-efficient meta-tool architecture.
- **Persistent Runtime** — Maintain task state, project memory, checkpoints, and reusable skills beyond individual conversations.
- **Real-World Capabilities** — Operate development environments, desktop applications, browsers, creative software, and external MCP services.

> *Nexus does not replace your favorite AI. It extends what your AI can actually do.*

### Designed for Local and Lightweight Models

Powerful AI execution should not require massive context windows.

Through its three-meta-tool architecture, local scripting, structured results, and persistent project memory, Nexus reduces the operational complexity that local and lightweight models must handle.

*Use the model you prefer. Let Nexus handle the execution infrastructure.*

| Core Technology | Practical User Value |
| :--- | :--- |
| **332 Canonical Tools** | Connect dozens of software environments and dev tools through one unified entry point |
| **3 Universal Meta-Tools** | Prevent hundreds of tool schemas from flooding the AI's context window |
| **Token Guardrail** | Trim giant logs, offload screenshots, and paginate long responses automatically |
| **Local Script Execution** | Complete multi-step file & build workflows in a single round-trip |
| **WAL-Based Action Ledger** | Operation tracking, crash recovery, and idempotent replay |
| **Persistent Runtime** | Persistent jobs and terminal recovery mechanisms |
| **Local Intelligence** | Retain cross-session engineering memory and `nx-xxxxxxxx` handoff handles |
| **Skills Hub** | Turn repeated workflows into hot-reloaded, reusable `SKILL.md` skills |
| **Generic MCP Hub** | Continuously expand supported tools (ComfyUI, Figma, GitHub, etc.) |
| **Security Engine** | User-controlled path boundaries, CAS hash locks, and AST command risk checks |
| **Git Worktree & LSP** | Isolate concurrent edits and give AI accurate symbol-level code awareness |

---

## 4. Quick Start

### Option A: Desktop Installer (Recommended)
1. Download the latest installer for your OS from the **[GitHub Releases](https://github.com/ysunyang4/Nexus/releases/latest)** page:
   - **Windows (x64)**: `Nexus_<version>_x64-setup.exe`
   - **macOS (Apple Silicon / Universal)**: `Nexus_<version>_aarch64.dmg` / `Nexus_<version>_universal.dmg`
   - **Linux (`.deb` / `.AppImage`)**: `Nexus_<version>_amd64.deb` / `Nexus_<version>_amd64.AppImage`
2. Launch **Nexus Control Center**. The bundled runtime, local MCP gateway, and background runner start automatically.

### Option B: Connect Your AI Client

1. **Authorize a workspace**: In **Nexus Control Center → Workspace → Projects**, click **Authorize Project** and select your folder (choose `read-write` / `project-code` when ready).
2. **Copy your local token**: Go to **Settings → AI Connections**, select the **Token Scope** you need (e.g. `Full Control` or `Read & Write`), and copy the `lb_...` token.

**OpenCode (Cloud or Local Ollama / LM Studio Models)**:
```bash
opencode mcp add nexus --url http://127.0.0.1:8787/mcp --header "Authorization=Bearer <YOUR_NEXUS_TOKEN>"
opencode mcp list
```

**Claude Code**:
```bash
claude mcp add --transport http nexus http://127.0.0.1:8787/mcp --header "Authorization: Bearer <YOUR_NEXUS_TOKEN>"
claude mcp list
```

**Cursor / Windsurf / Cline (`mcpServers` JSON)**:
```json
{
  "mcpServers": {
    "nexus": {
      "url": "http://127.0.0.1:8787/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_NEXUS_TOKEN>",
        "MCP-Protocol-Version": "2024-11-05"
      }
    }
  }
}
```

**WebAgent 2.0 (Browser AI — ChatGPT, AI Studio, DeepSeek, Kimi, Qwen)**:
1. Install **[WebAgent v2.0.1](https://github.com/ysunyang4/webagent/releases/latest)** in Chrome / Edge.
2. Confirm the local endpoint in WebAgent settings is `http://127.0.0.1:8787`, then open your web AI tab and run local tasks directly.

> **Skills Hub Note**: Skills Hub starts clean by default. Mount any local skill directory (`SKILL.md` / `skill.yaml`) in **Skills Hub → Sources Management** with instant hot-reloading.

### Try Your First Nexus Task

Once connected, authorize a test folder and send this prompt to your AI client:

```text
Create a small Python application with app.py, README.md, and config.json in a single local workflow. Run the application, verify its output, introduce a deliberate code error, and restore the previous working version.
```

This demonstrates local scripting, filesystem operations, command execution, SHA-256 concurrency protection, and rollback capabilities in one practical workflow.

### Option C: Build & Run from Source
Prerequisites: **Node.js >= 24**, **pnpm >= 10**, **Rust stable**.
```powershell
git clone https://github.com/ysunyang4/Nexus.git
cd Nexus
pnpm install
pnpm run build
pnpm --filter @localbridge/desktop dev
```

---

## 5. Live Demonstrations

<div align="center">
  <table>
    <tr>
      <td width="33%" valign="top">
        <p align="center"><b>OpenCode + Nexus + Skill</b><br><sub>1-line setup, single-turn script & SHA-256 rollback</sub></p>

https://github.com/user-attachments/assets/cc99a4f3-3c26-4562-b285-9a2b3e52339e

      </td>
      <td width="33%" valign="top">
        <p align="center"><b>ChatGPT Web → VS Code</b><br><sub>Live local file creation, execution & rollback</sub></p>

https://github.com/user-attachments/assets/98ad56b1-cb68-4e2f-99e4-72da59f9c7ba

      </td>
      <td width="33%" valign="top">
        <p align="center"><b>Google AI Studio → VS Code</b><br><sub>Web AI authoring, testing & atomic recovery</sub></p>

https://github.com/user-attachments/assets/03b8ed20-e98a-4847-a789-442e8bcc199a

      </td>
    </tr>
  </table>
</div>

### Desktop Control Center Showcase

<div align="center">
  <img src="docs/assets/showcase/desktop-overview-143.png" alt="Nexus Desktop Control Center Overview" width="850" />
  <p><i>Nexus Control Center: Real-time engine status, MCP gateway readiness, runner state, and authorized workspaces.</i></p>
</div>

<br>

<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/ai-connections-chatgpt.png" alt="AI Connections & DPAPI Token Scopes" />
        <p align="center"><b>AI Connections & Granular Token Scopes</b><br>DPAPI-secured local tokens with Read-Only, Write-Only, and Full Control presets.</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/skills-center.png" alt="Skills Center & Hot-Reload Engine" />
        <p align="center"><b>Skills Center & Hot-Reload Engine</b><br>Modular skill orchestration paired with Nexus MCP.</p>
      </td>
    </tr>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/ai-connections-webagent.png" alt="WebAgent Browser Extension Bridge" />
        <p align="center"><b>WebAgent Browser Bridge</b><br>Connect ChatGPT, AI Studio, and DeepSeek web tabs to your local workstation.</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/mcp-plugin-center.png" alt="MCP Plugin Center & Ecosystem" />
        <p align="center"><b>MCP Plugin Center & Creative Ecosystem</b><br>Unify ComfyUI, Blender, Unity, Playwright, and external MCP servers under 1 gateway.</p>
      </td>
    </tr>
  </table>
</div>

---

## 6. Built for Context-Efficient AI Agents

More tools should not mean more context overhead.

Nexus exposes hundreds of capabilities through **three universal meta-tools**:

| Meta-Tool | Purpose |
| :--- | :--- |
| `nexus_discover_tools` | Discover relevant capabilities and compact signatures on demand |
| `nexus_execute_action` | Execute a targeted operation or controlled orchestrator |
| `nexus_run_script` | Compose and execute multi-step Python / Node.js workflows locally |

Instead of repeatedly sending tool definitions, intermediate results, screenshots, and large logs back to the model, Nexus provides local workflow execution, structured results, pagination, and payload optimization. This allows AI agents to spend less context on mechanical operations and more on solving the actual task.

*Mechanism illustration (conceptual comparison, not a benchmark measurement):*

```text
Traditional Step-by-Step Tool Calling         Nexus Local Batch / Script Mode
─────────────────────────────────────         ───────────────────────────────
AI requests file read                         AI submits multi-step script
  └─▶ returns full file content                 └─▶ Nexus executes locally:
AI requests file edit                                 • reads file & passes contentHash
  └─▶ returns edit result                             • edits file with CAS protection
AI requests test run                                  • runs tests & inspects output
  └─▶ returns raw test logs                     └─▶ returns concise final summary to AI
AI evaluates result
```

**More execution capability. Less unnecessary context.**

---

## 7. What You Can Build with Nexus

### AI Software Engineering
Project analysis, hash-verified multi-file edits, builds, test runs, Git worktree isolation, error diagnosis, and atomic `operationId` / checkpoint rollback.

### AI 3D Creation (Blender 4.x / 5.x)
Procedural 3D modeling, geometry node orchestration, PBR shader synthesis, and photorealistic asset generation directly from conversational prompts.

<div align="center">
  <img src="docs/assets/showcase/blender-cottage-render.png" alt="Stylized Cartoon Cottage - Procedural Render" width="850" />
  <p><i>Autonomous 3D Scene Generation: Stylized Cartoon Cottage featuring procedural masonry, wooden framing, roof shingles, and atmospheric lighting.</i></p>
</div>

<br>

<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/blender-cottage-wireframe.png" alt="Blender Quad Topology & Wireframe" />
        <p align="center"><b>Production-Grade Clean Quad Topology</b><br>Optimized edge flow, non-destructive modifiers, and game-ready mesh density.</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/blender-bottle-generator.png" alt="Blender Steampunk Bottle Generator" />
        <p align="center"><b>Procedural Hard-Surface & PBR Shading</b><br>Steampunk brass apparatus with real-time procedural glass and liquid shaders.</p>
      </td>
    </tr>
  </table>
</div>

### AI Game Development (Unity Editor)
Real-time Unity scene construction, GameObject hierarchy management, custom HLSL / Shader Graph authoring, and gameplay verification via bidirectional JSON-RPC MCP bridges.

<div align="center">
  <img src="docs/assets/showcase/unity-blackhole-scene.png" alt="Unity Deep Space Black Hole Scene" width="850" />
  <p><i>Nexus In-Editor Copilot: Real-time generation of the gravitational lensing accretion disk and deep space photon ring.</i></p>
</div>

<br>

<div align="center">
  <table>
    <tr>
      <td width="50%">
        <img src="docs/assets/showcase/unity-blackhole-shader.png" alt="Custom Shader Properties & AI Game Developer Tab" />
        <p align="center"><b>AI Game Developer Tab & Custom Shaders</b><br>Interactive shader parameter tuning and in-editor inspector integration.</p>
      </td>
      <td width="50%">
        <img src="docs/assets/showcase/unity-gameplay-preview.png" alt="Unity Viewport & Gameplay Real-Time Simulation" />
        <p align="center"><b>Scene Hierarchy & Real-Time Simulation</b><br>Automated GameObject hierarchy construction, skybox configuration, and camera positioning.</p>
      </td>
    </tr>
  </table>
</div>

### AI Computer Use & Browser Automation
- **AI Computer Use**: Windows desktop interaction, window management, screenshot capture, WinRT OCR, and UI Automation locating.
- **AI Browser Automation**: Semantic DOM snapshots, structured extraction, interactive web testing, and multi-tab workflows.

---

## 8. Core Capabilities & Technical Highlights

1. **Schema-Validated Tool Execution (332 Canonical Tools)**
   - Defined in `@localbridge/protocol` with strict input schemas, risk ratings, and behavior hints across 24 capability areas (Filesystem, Git, Commands, Background Jobs, LSP, Worktrees, Browser, Computer Use, Vision, Documents, Memory, Orchestration).
2. **WAL-Based Action Ledger & Recovery**
   - Records critical operations before side effects, supporting crash recovery, idempotent replay, `localbridge_file_restore`, and workspace checkpoints.
3. **Native Windows Computer Use & Vision**
   - Combines WinRT OCR and UI Accessibility trees with human takeover and execution interruption controls.
4. **Durable Execution & Process Isolation**
   - Windows Job Objects, persistent `node-pty` terminal sessions, and AST-based command risk classification (`SAFE`, `CAUTION`, `DANGEROUS` — blocking destructive commands like `rm -rf /` and `git push --force`).
5. **Local Intelligence Store & Session Handoff**
   - SQLite-backed memory with automatic secret redaction before disk persistence, plus `nexus_session_handoff` (`nx-xxxxxxxx`) for cross-chat resumption.
6. **User-Controlled Security & Workspace Isolation**
   - Canonical path containment (`fs.realpathSync.native`), symlink/junction escape prevention, DPAPI-protected tokens, and sensitive file masking (`.env*`, `*.pem`, `*.key`).

### Platform Compatibility

| Capability | Windows | macOS | Linux |
| :--- | :---: | :---: | :---: |
| **MCP Gateway & 3 Meta-Tools** | Supported | Available via build/release | Available via build/release |
| **Local Runner & Filesystem / Git / LSP** | Supported | Available via build/release | Available via build/release |
| **Persistent Memory & Session Handoff** | Supported | Available via build/release | Available via build/release |
| **Windows UI Automation & WinRT OCR** | Supported | N/A | N/A |
| **DPAPI Credential Vault** | Supported | N/A | N/A |
| **Blender / Unity MCP** | Plugin-dependent | Plugin-dependent | Plugin-dependent |

---

## 9. Architecture & Monorepo Layout

### Product Execution Flow

```text
  Web AI (WebAgent)   |   Local Open-Source LLMs   |   Native MCP Clients (Cursor / Claude Code / OpenCode)
                                          │
                                          ▼
                   ┌──────────────────────────────────────────────┐
                   │     Nexus Universal Execution Gateway        │
                   │  3 Meta-Tools · Discovery · Routing · Guard  │
                   └──────────────────────┬───────────────────────┘
                                          │
          ┌───────────────────────────────┼───────────────────────────────┐
          ▼                               ▼                               ▼
  Code & Dev Environment        Desktop, Browser & Creative       External MCP Ecosystem
  (FS, Git, LSP, Jobs, WAL)     (WinRT OCR, ComfyUI, Blender)    (Unity, Figma, Custom MCPs)
```

### Engineering Runtime Architecture

```text
┌────────────────────────────────────────────────────────────────────────┐
│                   Nexus Desktop Control Center (Tauri 2)               │
│  Fastify MCP & REST API Server (18080 / 8787)   SQLite WAL Persistence │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ Bidirectional JSON-RPC 2.0 (WebSocket)
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   Nexus Local Runner Daemon                            │
│  332 Canonical Tools · Action Ledger WAL · Sandboxed Worktrees · LSP   │
│  Windows Computer Use · Browser Engine · Local Intelligence Store      │
└────────────────────────────────────────────────────────────────────────┘
```

### Monorepo Layout

```text
Nexus/
├── apps/
│   ├── desktop/          # Tauri 2 + React + Vite Desktop Control Center
│   ├── runner/           # Local execution daemon (332 tools, Action Ledger, Computer Use)
│   ├── server/           # Fastify MCP Server with SQLite WAL persistence & REST API
│   └── bridge/           # Nexus MCP Bridge & 3-meta-tool gateway
├── packages/
│   ├── protocol/         # Protocol types, 332 Canonical tool definitions, RPC schemas
│   ├── security/         # Sandboxing, path verification, and command risk engine
│   └── shared/           # Structured logger (Pino), config loader, crypto utilities
├── tests/                # Compliance, contract, and runtime test suites
├── docs/                 # Architectural specifications, security models, and guides
└── scripts/              # Build automation, bundling tools, and release scripts
```

---

## 10. Development & Quality Verification

```powershell
# Typecheck across all workspace packages
pnpm run typecheck

# Build all packages, bundles, and Tauri resources
pnpm run build

# Run the compliance & contract test suite
pnpm run test

# Run Rust desktop check
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml
```

---

## 11. Community & Discussions

Join the discussion, report issues, and follow updates across channels:
- **Blog & Tutorials**: [https://blog.ycu.de5.net/](https://blog.ycu.de5.net/)
- **X (Twitter)**: [@yngstein](https://x.com/yngstein)
- **LINUX DO**: [yang_sunny](https://linux.do/u/yang_sunny/summary)
- **Reddit**: [u/OutrageousRabbit3296](https://www.reddit.com/user/OutrageousRabbit3296)
- **Issues & Bug Reports**: [GitHub Issues](https://github.com/ysunyang4/Nexus/issues)
- **Q&A & Community Discussions**: [GitHub Discussions](https://github.com/ysunyang4/Nexus/discussions)
- **Commercial Licensing & Enterprise Inquiries**: `ysunyang4@gmail.com`

---

## 12. 💖 Support & Sponsorship

If **Nexus** has accelerated your research, engineering workflow, or daily development, consider supporting the continuous open-source maintenance of this project. Donations are completely voluntary and help sustain infrastructure, active maintenance, and ecosystem development.

- **Afdian (爱发电)**: [https://afdian.com/a/ysunyang4](https://afdian.com/a/ysunyang4)
- **Ko-fi**: [https://ko-fi.com/ryansun](https://ko-fi.com/ryansun)

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/ryansun)

> 💼 **Enterprise Sponsorship & Commercial Licensing**  
> For enterprise sponsorship, dedicated SLA support, or commercial closed-source licensing inquiries (dual-licensing exempt from AGPL-3.0 copyleft obligations), feel free to reach out via [GitHub Issues](https://github.com/ysunyang4/Nexus/issues) or email: `ysunyang4@gmail.com`.

### Supported Contribution Channels

| 🟢 WeChat Pay | 🔵 Alipay | 🟡 Binance Pay | ☕ Ko-fi |
| :---: | :---: | :---: | :---: |
| <img src="docs/assets/wechat-pay.jpg" width="210" alt="WeChat Pay" /> | <img src="docs/assets/alipay.jpg" width="210" alt="Alipay" /> | <img src="docs/assets/binance-pay.jpg" width="210" alt="Binance Pay" /> | <img src="docs/assets/ko-fi-qr.png" width="210" alt="Ko-fi" /> |

| Method | Network / Platform | Address / Account | Notes |
| :--- | :--- | :--- | :--- |
| **USDT (on-chain)** | **TRON (TRC-20)** | `TPRrDW8DGsrDmcnWvanTbFz7XEJuywu21i` | Transfer from any wallet or exchange via **TRON (TRC-20)** |
| **Binance Pay** | Internal Transfer | **UID: `1292741809`** | Direct zero-fee internal transfer via Binance Pay |
| **Ko-fi** | Web (PayPal) | [https://ko-fi.com/ryansun](https://ko-fi.com/ryansun) | Buy me a coffee via Ko-fi |

> 🌟 **Thank you for your support.** Every contribution helps sustain active development, performance optimizations, and open-source toolkits.

### Official Security Notice

- **Unique Official Channels**: The channels listed above are the **only** official donation channels for this project.
- **No Private Solicitation**: The maintainers of this project will **never** contact you privately via email, messaging apps, or social media to solicit funds, donations, or account credentials.
- **Anti-Impersonation**: If you encounter any fork, mirror, or distribution claiming to be this project with inconsistent donation details, please report it immediately via [GitHub Issues](https://github.com/ysunyang4/Nexus/issues).

### Disclaimer

- **Network & Regional Availability**: Crypto donations are subject to network handling and platform terms. Please verify whether Binance Pay is compliant and legally available in your region before transferring funds.
- **Taxation & Compliance**: Donors are solely responsible for complying with the tax obligations and legal regulations of their local jurisdictions.

---

## 13. License, Anti-Rebranding & Security Disclaimer

- **Software license ([GNU AGPL-3.0](LICENSE))**: Nexus is distributed under the GNU Affero General Public License v3.0 (AGPL-3.0-only), which permits personal **and commercial** use, modification and redistribution subject to its terms.
  - **When source obligations apply**: Distributing covered works (including modified binaries), and allowing users to interact over a network with a modified version, can trigger the license's corresponding-source and notice requirements. Private modifications not conveyed or offered as a modified network service are not automatically required to be publicly published. Refer to the actual [AGPL-3.0 license](LICENSE), especially Sections 4–6 and 13, for the precise scope.
  - **Attribution and accurate origin**: Preserve copyright, license and other legal notices as the AGPL requires, indicate relevant changes, and do not falsely represent modified builds as official releases. The AGPL's termination and reinstatement provisions are governed by Section 8; this README does not add an automatic-termination rule.
  - **Branding**: The software license does not automatically grant trademark rights or permission to imply official endorsement. See [Brand Guidelines](BRAND_GUIDELINES.md). These guidelines do not override AGPL-granted software freedoms.
  - **Third-party notices**: See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for dependencies and a separate architecture-reference acknowledgement.
- **Security & Unrestricted Mode Disclaimer ([SECURITY.md](SECURITY.md))**:
  - By default, Nexus enforces strict path sandboxing (`read-only`) and AST command risk filtering (`safe-only`).
  - If you explicitly enable `read-write`, `project-code`, Computer Use UI automation, or **Unrestricted / Full-Control Mode**, you assume full responsibility for all commands executed and files modified by connected AI models. Always back up critical work or use Git version control.

<p align="center">
  <a href="https://m8ven.ai/mcp/ysunyang4-nexus-9j6zw4?s=readme"><img src="https://m8ven.ai/badge/mcp/ysunyang4-nexus-9j6zw4?variant=verified&v=1e0eb455a089a7be305d42fcbb972652" alt="M8ven Verified" height="20"></a>
</p>
