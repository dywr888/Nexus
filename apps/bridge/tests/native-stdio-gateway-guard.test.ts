import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import net from "node:net";
import { NativeStdioGateway } from "../src/generic-mcp/native-stdio-gateway.js";

let gw: NativeStdioGateway;
let port = 0;

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = (s.address() as net.AddressInfo).port;
      s.close(() => resolve(p));
    });
  });
}

function get(headers: Record<string, string>) {
  return new Promise<{ status: number; acao?: string }>((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: "/mcp", method: "GET", headers }, (res) => {
      res.resume();
      res.on("end", () => resolve({ status: res.statusCode || 0, acao: res.headers["access-control-allow-origin"] as string | undefined }));
    });
    req.on("error", reject);
    req.end();
  });
}

beforeAll(async () => {
  port = await freePort();
  gw = new NativeStdioGateway({
    serviceId: "guard-test",
    command: process.execPath,
    args: ["-e", "process.stdin.resume()"],
    port,
  });
  await gw.start();
});

afterAll(async () => {
  await gw.close();
});

describe("managed stdio MCP gateway request guard", () => {
  it("rejects untrusted browser origins with no CORS header", async () => {
    const r = await get({ Origin: "https://evil.example" });
    expect(r.status).toBe(403);
    expect(r.acao).toBeUndefined();
  });

  it("rejects a rebound Host from a browser", async () => {
    const r = await get({ Host: "evil.example", "Sec-Fetch-Site": "same-origin" });
    expect(r.status).toBe(403);
  });

  it("allows trusted origins and non-browser clients", async () => {
    expect((await get({ Origin: "https://chatgpt.com" })).acao).toBe("https://chatgpt.com");
    const cli = await get({});
    expect(cli.status).toBe(200);
    expect(cli.acao).toBeUndefined();
  });
});
