import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { buildApp } from "../apps/server/src/app.js";
import { AppConfigSchema } from "@localbridge/shared";

/**
 * Nexus 1.4.9 ingress rules for POST/GET /mcp on :18080 (the path that forwards to the
 * MCP gateway on :8787). A stub gateway records what reaches it.
 *
 * The handler treats every request as an internal downstream call while VITEST /
 * NODE_ENV=test are set, so these tests clear them around each request.
 */
describe("Nexus 1.4.9: /mcp ingress auth and scope enforcement", () => {
  let app: any;
  let tmpDir: string;
  let tokenService: any;
  let gateway: http.Server;
  const gatewayHits: Array<{ method?: string; authorization?: string; body: string }> = [];
  const saved: Record<string, string | undefined> = {};
  const migrationsDir = path.resolve(process.cwd(), "apps/server/src/db/migrations");
  const BRIDGE_TOKEN = "test-bridge-token-1-4-9";

  beforeAll(async () => {
    gateway = http.createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        gatewayHits.push({ method: req.method, authorization: req.headers.authorization, body });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { ok: true } }));
      });
    });
    await new Promise<void>((r) => gateway.listen(0, "127.0.0.1", () => r()));
  });

  afterAll(async () => {
    await new Promise<void>((r) => gateway.close(() => r()));
  });

  beforeEach(async () => {
    for (const k of ["NEXUS_BRIDGE_PORT", "NEXUS_BRIDGE_HOST", "NEXUS_BRIDGE_TOKEN", "NEXUS_DIRECT_MCP"]) saved[k] = process.env[k];
    process.env.NEXUS_BRIDGE_PORT = String((gateway.address() as AddressInfo).port);
    process.env.NEXUS_BRIDGE_HOST = "127.0.0.1";
    process.env.NEXUS_BRIDGE_TOKEN = BRIDGE_TOKEN;
    delete process.env.NEXUS_DIRECT_MCP;
    gatewayHits.length = 0;

    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nexus-ingress-149-"));
    const config = AppConfigSchema.parse({
      server: { host: "127.0.0.1", port: 18080, dbPath: path.join(tmpDir, "test.db") },
      logging: { level: "silent", pretty: false },
    });
    const result = await buildApp({ config, migrationsDir, enableLogging: false });
    app = result.app;
    tokenService = result.tokenService;
    await app.ready();
  });

  afterEach(async () => {
    await app?.close();
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  async function ingress(opts: {
    method?: "POST" | "GET";
    headers?: Record<string, string>;
    body?: unknown;
    remoteAddress?: string;
  }) {
    const vitest = process.env.VITEST;
    const nodeEnv = process.env.NODE_ENV;
    delete process.env.VITEST;
    process.env.NODE_ENV = "production";
    try {
      return await app.inject({
        method: opts.method ?? "POST",
        url: "/mcp",
        headers: { host: "127.0.0.1:18080", "content-type": "application/json", ...(opts.headers ?? {}) },
        payload: opts.method === "GET" ? undefined : JSON.stringify(opts.body ?? init),
        remoteAddress: opts.remoteAddress ?? "127.0.0.1",
      });
    } finally {
      if (vitest === undefined) delete process.env.VITEST;
      else process.env.VITEST = vitest;
      if (nodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = nodeEnv;
    }
  }

  const init = {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "t", version: "0" } },
  };
  const call = (name: string, args: Record<string, unknown> = {}) => ({
    jsonrpc: "2.0",
    id: 7,
    method: "tools/call",
    params: { name, arguments: args },
  });
  const tokenWith = (scopes: string[]) =>
    tokenService.createToken({ name: `scope-${scopes.join("-")}`, type: "mcp", scopes }).token as string;

  // ---- 1. Token-free access -------------------------------------------------

  it("forwards a plain local request without a token (WebAgent path)", async () => {
    const res = await ingress({});
    expect(res.statusCode).toBe(200);
    expect(gatewayHits).toHaveLength(1);
    expect(gatewayHits[0].authorization).toBe(`Bearer ${BRIDGE_TOKEN}`);
  });

  it("forwards a local request from a trusted browser origin without a token", async () => {
    const res = await ingress({ headers: { origin: "https://chat.deepseek.com" } });
    expect(res.statusCode).toBe(200);
  });

  // A tunnel connector passes the app-level remote barrier (it identifies as an OpenAI
  // client); the 1.4.9 rule must still demand a token from it.
  const TUNNEL_UA = { "user-agent": "openai-mcp/1.0" };

  for (const [header, value] of [
    ["cf-connecting-ip", "203.0.113.9"],
    ["x-forwarded-for", "203.0.113.9"],
    ["x-forwarded-client-cert", "By=https://tunnel.example;Hash=abc"],
    ["forwarded", "for=203.0.113.9"],
    ["cf-ray", "8f00000000000000-LHR"],
  ]) {
    it(`rejects a tokenless initialize relayed with ${header} (401 MISSING_TOKEN)`, async () => {
      const res = await ingress({ headers: { ...TUNNEL_UA, [header]: value } });
      expect(res.statusCode).toBe(401);
      expect(JSON.parse(res.body).code).toBe("MISSING_TOKEN");
      expect(gatewayHits).toHaveLength(0);
    });
  }

  it("accepts a valid lb_ token relayed with x-forwarded-client-cert", async () => {
    const token = tokenWith(["read"]);
    const res = await ingress({
      headers: {
        ...TUNNEL_UA,
        "x-forwarded-client-cert": "By=https://tunnel.example;Hash=abc",
        authorization: `Bearer ${token}`,
      },
    });
    expect(res.statusCode).toBe(200);
    expect(gatewayHits).toHaveLength(1);
  });

  it("rejects a tokenless request with a non-loopback Host", async () => {
    const res = await ingress({ headers: { ...TUNNEL_UA, host: "random-name.trycloudflare.com" } });
    expect(res.statusCode).toBe(401);
    expect(JSON.parse(res.body).code).toBe("MISSING_TOKEN");
    expect(gatewayHits).toHaveLength(0);
  });

  it("rejects a tokenless request from a non-loopback peer", async () => {
    const res = await ingress({ remoteAddress: "192.168.1.20" });
    expect(res.statusCode).toBe(401);
  });

  it("rejects a tokenless request from an untrusted or look-alike Origin", async () => {
    // The app-level browser guard answers these first with 403; either way nothing is forwarded.
    for (const origin of ["https://evil.example", "https://deepseek.com.evil.io"]) {
      const res = await ingress({ headers: { origin } });
      expect([401, 403]).toContain(res.statusCode);
    }
    expect(gatewayHits).toHaveLength(0);
  });

  it("rejects a spoofed ChatGPT User-Agent over a tunnel without a token", async () => {
    const res = await ingress({ headers: { "cf-connecting-ip": "203.0.113.9", "user-agent": "openai-mcp/1.0" } });
    expect(res.statusCode).toBe(401);
  });

  it("applies the same rule to GET /mcp", async () => {
    const res = await ingress({ method: "GET", headers: { ...TUNNEL_UA, "x-forwarded-for": "203.0.113.9" } });
    expect(res.statusCode).toBe(401);
    expect(gatewayHits).toHaveLength(0);
  });

  it("rejects an empty Bearer value", async () => {
    const res = await ingress({ headers: { authorization: "Bearer " } });
    expect(res.statusCode).toBe(401);
    expect(gatewayHits).toHaveLength(0);
  });

  it("rejects an unknown token with 401 TOKEN_NOT_FOUND, from loopback too", async () => {
    const res = await ingress({ headers: { authorization: "Bearer lb_not_a_real_token_000000" } });
    expect(res.statusCode).toBe(401);
    expect(JSON.parse(res.body).code).toBe("TOKEN_NOT_FOUND");
  });

  it("accepts a valid token over a tunnel", async () => {
    const t = tokenWith(["read"]);
    const res = await ingress({
      headers: { ...TUNNEL_UA, authorization: `Bearer ${t}`, "cf-connecting-ip": "203.0.113.9" },
    });
    expect(res.statusCode).toBe(200);
  });

  // ---- 2. Scope enforcement ------------------------------------------------

  it("read-only token: initialize, tools/list and read tools pass", async () => {
    const t = tokenWith(["read"]);
    const h = { authorization: `Bearer ${t}` };
    expect((await ingress({ headers: h })).statusCode).toBe(200);
    expect((await ingress({ headers: h, body: { jsonrpc: "2.0", id: 2, method: "tools/list" } })).statusCode).toBe(200);
    expect((await ingress({ headers: h, body: call("nexus_file_read", { path: "a.txt" }) })).statusCode).toBe(200);
    expect((await ingress({ headers: h, body: call("nexus_discover_tools", { query: "file" }) })).statusCode).toBe(200);
  });

  it("read-only token: file write is refused with 403 MCP_SCOPE_DENIED and never forwarded", async () => {
    const t = tokenWith(["read"]);
    const res = await ingress({
      headers: { authorization: `Bearer ${t}` },
      body: call("nexus_file_write", { path: "a.txt", content: "x" }),
    });
    expect(res.statusCode).toBe(403);
    const body = JSON.parse(res.body);
    expect(body.error.code).toBe(-32003);
    expect(body.error.data).toMatchObject({ code: "MCP_SCOPE_DENIED", requiredScope: "write", tool: "nexus_file_write" });
    expect(body.id).toBe(7);
    expect(gatewayHits).toHaveLength(0);
  });

  it("read-only token: run_script and unknown tools are refused", async () => {
    const t = tokenWith(["read"]);
    const h = { authorization: `Bearer ${t}` };
    const script = await ingress({ headers: h, body: call("nexus_run_script", { script: "print(1)" }) });
    expect(script.statusCode).toBe(403);
    expect(JSON.parse(script.body).error.data.requiredScope).toBe("execute");
    const unknown = await ingress({ headers: h, body: call("some_dynamic_tool") });
    expect(unknown.statusCode).toBe(403);
    expect(JSON.parse(unknown.body).error.data.requiredScope).toBe("full");
  });

  it("read-only token: execute_action is checked against the inner tool", async () => {
    const t = tokenWith(["read"]);
    const h = { authorization: `Bearer ${t}` };
    const write = await ingress({
      headers: h,
      body: call("nexus_execute_action", { tool: "nexus_file_write", arguments: { path: "a", content: "b" } }),
    });
    expect(write.statusCode).toBe(403);
    const alias = await ingress({ headers: h, body: call("nexus_execute_action", { tool: "cmd", arguments: {} }) });
    expect(alias.statusCode).toBe(403);
    const viaProvider = await ingress({
      headers: h,
      body: call("nexus_execute_action", { tool: "nexus_file_read", provider: "x", arguments: {} }),
    });
    expect(viaProvider.statusCode).toBe(403);
    const read = await ingress({ headers: h, body: call("nexus_execute_action", { tool: "nexus_file_read", arguments: {} }) });
    expect(read.statusCode).toBe(200);
  });

  it("read-only token: a batch containing a write is refused as a whole", async () => {
    const t = tokenWith(["read"]);
    const res = await ingress({
      headers: { authorization: `Bearer ${t}` },
      body: [call("nexus_file_read", { path: "a" }), call("nexus_file_write", { path: "a", content: "b" })],
    });
    expect(res.statusCode).toBe(403);
    expect(gatewayHits).toHaveLength(0);
  });

  it("read-write token: file write passes, run_script is refused", async () => {
    const t = tokenWith(["read", "write"]);
    const h = { authorization: `Bearer ${t}` };
    expect((await ingress({ headers: h, body: call("nexus_file_write", { path: "a", content: "b" }) })).statusCode).toBe(200);
    const script = await ingress({ headers: h, body: call("nexus_run_script", { script: "print(1)" }) });
    expect(script.statusCode).toBe(403);
    expect(JSON.parse(script.body).error.data.code).toBe("MCP_SCOPE_DENIED");
  });

  it("full token (read, write, execute): nothing is filtered", async () => {
    const t = tokenWith(["read", "write", "execute"]);
    const h = { authorization: `Bearer ${t}` };
    expect((await ingress({ headers: h, body: call("nexus_run_script", { script: "print(1)" }) })).statusCode).toBe(200);
    expect((await ingress({ headers: h, body: call("some_dynamic_tool") })).statusCode).toBe(200);
  });

  it("a revoked token gets 401 TOKEN_REVOKED", async () => {
    const created = tokenService.createToken({ name: "revoke-me", type: "mcp", scopes: ["read"] });
    tokenService.revokeToken(created.id);
    const res = await ingress({ headers: { authorization: `Bearer ${created.token}` } });
    expect(res.statusCode).toBe(401);
    expect(["TOKEN_REVOKED", "TOKEN_NOT_FOUND"]).toContain(JSON.parse(res.body).code);
  });
});
