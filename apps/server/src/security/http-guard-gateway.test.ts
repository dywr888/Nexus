import { describe, it, expect, afterAll, beforeAll } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { createGatewayHttpServer } from "../mcp-gateway/gateway-server.js";

const stubClient: any = {
  checkHealth: async () => ({ ok: false, error: "stub" }),
  getProjects: async () => [],
};

let server: http.Server;
let port = 0;

function request(path: string, headers: Record<string, string>, method = "GET") {
  return new Promise<{ status: number; headers: http.IncomingHttpHeaders }>((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
      res.resume();
      res.on("end", () => resolve({ status: res.statusCode || 0, headers: res.headers }));
    });
    req.on("error", reject);
    req.end();
  });
}

beforeAll(async () => {
  server = createGatewayHttpServer({}, stubClient);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("MCP gateway request guard (HTTP)", () => {
  it("GET from an untrusted origin is 403 with no CORS header", async () => {
    const r = await request("/health", { Origin: "https://evil.example" });
    expect(r.status).toBe(403);
    expect(r.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("rebound Host from a browser is 403", async () => {
    const r = await request("/health", { Host: "evil.example", "Sec-Fetch-Site": "same-origin", "Sec-Fetch-Mode": "cors" });
    expect(r.status).toBe(403);
  });

  it("trusted origin gets its own origin back, never a wildcard", async () => {
    const r = await request("/health", { Origin: "https://chatgpt.com" });
    expect(r.status).toBe(200);
    expect(r.headers["access-control-allow-origin"]).toBe("https://chatgpt.com");
  });

  it("non-browser client works and gets no CORS header", async () => {
    const r = await request("/health", {});
    expect(r.status).toBe(200);
    expect(r.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("/mcp without a token is 401", async () => {
    const r = await request("/mcp", { "Content-Type": "application/json" }, "POST");
    expect(r.status).toBe(401);
  });
});
