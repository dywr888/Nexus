import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PermissionGateway, VerificationEngine } from "./generic-mcp/index.js";
import { createMcpServer } from "./server.js";
import { UnityGameDevMcpProvider } from "./unity-gamedev-provider.js";

let handleBridgeRequest: (req: any, res: any) => Promise<void>;

async function invokeBridge(
  method: string,
  url: string,
  body?: unknown
): Promise<{ status: number; json: any }> {
  const payload = body !== undefined ? JSON.stringify(body) : "";
  const req = Readable.from(payload ? [Buffer.from(payload, "utf8")] : []) as any;
  req.method = method;
  req.url = url;
  req.headers = {
    host: "127.0.0.1:8787",
    ...(payload ? { "content-type": "application/json" } : {}),
  };
  req.socket = { remoteAddress: "127.0.0.1" };

  let statusCode = 200;
  const chunks: Buffer[] = [];
  const headers: Record<string, string> = {};
  const res: any = Object.assign(new EventEmitter(), {
    setHeader: (k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    },
    writeHead: (code: number) => {
      statusCode = code;
      return res;
    },
    end: (chunk?: string | Buffer) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      res.emit("finish");
    },
  });

  await handleBridgeRequest(req, res);
  const text = Buffer.concat(chunks).toString("utf8");
  return { status: statusCode, json: text ? JSON.parse(text) : null };
}

describe("Unity control routes, circuit-breaker allowlist, and evidence fallback", () => {
  beforeAll(async () => {
    process.env.NEXUS_MANAGEMENT_TOKEN = process.env.NEXUS_MANAGEMENT_TOKEN || "test-mgmt-token";
    const mod = await import("./index.js");
    handleBridgeRequest = mod.handleBridgeRequest;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    const provider = UnityGameDevMcpProvider.getInstance();
    provider.setExecutionMode("FAST");
    provider.resetCircuitBreaker();
    provider.resetEndpoint();
    PermissionGateway.getInstance().setSystemLevel("L2");
  });

  it("handles /unity/service/mode get, set, and invalid mode 400", async () => {
    const getRes = await invokeBridge("GET", "/unity/service/mode");
    expect(getRes.status).toBe(200);
    expect(getRes.json.executionMode).toBe("FAST");

    const setRes = await invokeBridge("POST", "/unity/service/mode", { executionMode: "DEEP" });
    expect(setRes.status).toBe(200);
    expect(setRes.json.executionMode).toBe("DEEP");

    const getAfter = await invokeBridge("GET", "/unity/service/mode");
    expect(getAfter.json.executionMode).toBe("DEEP");

    const badRes = await invokeBridge("POST", "/unity/service/mode", { executionMode: "TURBO" });
    expect(badRes.status).toBe(400);
    expect(badRes.json.error).toBe("INVALID_EXECUTION_MODE");
  });

  it("handles /unity/circuit-breaker status, trip, reset, and strict config allowlist", async () => {
    const provider = UnityGameDevMcpProvider.getInstance();

    const initStatus = await invokeBridge("GET", "/unity/circuit-breaker");
    expect(initStatus.status).toBe(200);
    expect(initStatus.json.state).toBe("CLOSED");

    const tripRes = await invokeBridge("POST", "/unity/circuit-breaker/trip", { reason: "unit test" });
    expect(tripRes.status).toBe(200);
    expect(tripRes.json.status.state).toBe("OPEN");

    const resetRes = await invokeBridge("POST", "/unity/circuit-breaker/reset");
    expect(resetRes.status).toBe(200);
    expect(resetRes.json.status.state).toBe("CLOSED");

    const okConfig = await invokeBridge("POST", "/unity/circuit-breaker/config", {
      failureThreshold: 4,
      cooldownMs: 2500,
    });
    expect(okConfig.status).toBe(200);
    expect(okConfig.json.config.failureThreshold).toBe(4);
    expect(okConfig.json.config.cooldownMs).toBe(2500);

    const spy = vi.spyOn(provider, "setCircuitBreakerConfig");

    const unknownField = await invokeBridge("POST", "/unity/circuit-breaker/config", {
      failureThreshold: 2,
      extraField: 123,
    });
    expect(unknownField.status).toBe(400);

    const negativeField = await invokeBridge("POST", "/unity/circuit-breaker/config", {
      cooldownMs: -1,
    });
    expect(negativeField.status).toBe(400);

    const nonNumericField = await invokeBridge("POST", "/unity/circuit-breaker/config", {
      requestTimeoutMs: "5000",
    });
    expect(nonNumericField.status).toBe(400);

    expect(spy).not.toHaveBeenCalled();
  });

  it("enforces localhost/127.0.0.1/::1 allowlist and blocks non-http(s) or external hosts on /unity/endpoint", async () => {
    for (const allowed of [
      "http://localhost:20705/mcp",
      "http://127.0.0.1:20705/mcp",
      "http://[::1]:20705/mcp",
    ]) {
      const res = await invokeBridge("POST", "/unity/endpoint", { endpoint: allowed });
      expect(res.status).toBe(200);
      expect(res.json.success).toBe(true);
    }

    for (const blocked of [
      "http://169.254.169.254/latest/meta-data",
      "https://example.com/mcp",
      "file:///C:/Windows/System32",
      "ftp://localhost:21/mcp",
    ]) {
      const res = await invokeBridge("POST", "/unity/endpoint", { endpoint: blocked });
      expect(res.status).toBe(403);
      expect(res.json.error).toBe("SSRF_BLOCKED");
    }
  });

  it("prefers VerificationEngine for /unity/evidence/:id, falls back to Unity provider, and returns 404 when absent", async () => {
    const provider = UnityGameDevMcpProvider.getInstance();
    const engine = VerificationEngine.getInstance();

    const bothId = "ev_both_123";
    vi.spyOn(engine, "getEvidence").mockImplementation((id: string) =>
      id === bothId ? ({ id: bothId, source: "verification-engine" } as any) : undefined
    );
    vi.spyOn(provider, "getEvidence").mockImplementation((id: string) =>
      id === "ev_provider_only" ? ({ id: "ev_provider_only", source: "unity-provider" } as any) : undefined
    );

    const fromEngine = await invokeBridge("GET", `/unity/evidence/${bothId}`);
    expect(fromEngine.status).toBe(200);
    expect(fromEngine.json.evidence.source).toBe("verification-engine");

    const fromProvider = await invokeBridge("GET", "/unity/evidence/ev_provider_only");
    expect(fromProvider.status).toBe(200);
    expect(fromProvider.json.evidence.source).toBe("unity-provider");

    const missing = await invokeBridge("GET", "/unity/evidence/ev_nonexistent");
    expect(missing.status).toBe(404);
    expect(missing.json.evidence).toBeNull();
  });

  it("forwards top-level evidenceId in /mcp tools/call responses", async () => {
    const provider = UnityGameDevMcpProvider.getInstance();
    (provider as any).tools = [
      { name: "gameobject-create", description: "Create", inputSchema: { type: "object" } },
    ];
    (provider as any).toolsMap = new Map((provider as any).tools.map((t: any) => [t.name, t]));
    PermissionGateway.getInstance().setSystemLevel("L1");

    const mcpServer = createMcpServer({} as any);
    const handler = (mcpServer as any)._requestHandlers.get("tools/call");
    expect(typeof handler).toBe("function");

    const result = await handler(
      {
        method: "tools/call",
        params: { name: "gameobject-create", arguments: { name: "Blocked" } },
      },
      {}
    );

    expect(result?.isError).toBe(true);
    expect(result?.evidenceId).toBeTruthy();
    expect(result?.permission?.evidenceId).toBe(result?.evidenceId);
  });
});
