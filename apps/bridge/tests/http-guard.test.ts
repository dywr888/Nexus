import { describe, it, expect } from "vitest";
import {
  evaluateRequest,
  isAllowedHostHeader,
  isTrustedBrowserOrigin,
  configuredAllowedHosts,
} from "../src/http-guard.js";

const H = "127.0.0.1:8787";

describe("bridge http guard: browser origins", () => {
  it("rejects untrusted origins on GET as well as POST, with no CORS origin", () => {
    for (const method of ["GET", "POST", "OPTIONS", "HEAD"]) {
      const r = evaluateRequest({ method, host: H, origin: "https://evil.example" });
      expect(r.allow).toBe(false);
      if (!r.allow) expect([r.status, r.code]).toEqual([403, "ORIGIN_NOT_TRUSTED"]);
    }
  });

  it("rejects look-alike and opaque origins", () => {
    for (const origin of ["null", "https://chatgpt.com.evil.io", "http://chatgpt.com", "https://evilchatgpt.com"]) {
      expect(evaluateRequest({ method: "GET", host: H, origin }).allow).toBe(false);
    }
  });

  it("rejects cross-site browser reads that omit Origin, using Referer", () => {
    const r = evaluateRequest({
      method: "GET",
      host: H,
      secFetchSite: "cross-site",
      secFetchMode: "no-cors",
      referer: "https://evil.example/page",
    });
    expect(r.allow).toBe(false);
    const noRef = evaluateRequest({ method: "GET", host: H, secFetchSite: "cross-site", secFetchMode: "no-cors" });
    expect(noRef.allow).toBe(false);
  });

  it("allows trusted origins and reflects only that origin", () => {
    for (const origin of [
      "https://chatgpt.com",
      "https://chat.deepseek.com",
      "chrome-extension://abcdefghijklmnop",
      "tauri://localhost",
      "http://tauri.localhost",
      "http://127.0.0.1:8787",
      "http://localhost:1420",
    ]) {
      const r = evaluateRequest({ method: "GET", host: H, origin });
      expect(r.allow).toBe(true);
      if (r.allow) expect(r.corsOrigin).toBe(origin);
    }
  });

  it("leaves non-browser clients (CLI / MCP agents) unaffected and sends no CORS header", () => {
    const r = evaluateRequest({ method: "GET", host: H });
    expect(r.allow).toBe(true);
    if (r.allow) expect(r.corsOrigin).toBeNull();
    // Node's fetch sends Sec-Fetch-Mode: cors but no Sec-Fetch-Site or Origin.
    expect(evaluateRequest({ method: "POST", host: H, secFetchMode: "cors" }).allow).toBe(true);
    // A typed URL / bookmark (Sec-Fetch-Site: none) is a top-level navigation by the user.
    expect(evaluateRequest({ method: "GET", host: H, secFetchSite: "none", secFetchMode: "navigate" }).allow).toBe(true);
  });
});

describe("bridge http guard: Host header (DNS rebinding)", () => {
  it("accepts loopback names and IP literals", () => {
    for (const h of ["127.0.0.1:8787", "localhost:8787", "[::1]:8787", "localhost", "192.168.1.20:8787"]) {
      expect(isAllowedHostHeader(h)).toBe(true);
    }
  });

  it("rejects unknown hostnames unless configured", () => {
    expect(isAllowedHostHeader("evil.example:8787")).toBe(false);
    expect(isAllowedHostHeader("my-tunnel.trycloudflare.com", ["my-tunnel.trycloudflare.com"])).toBe(true);
    expect(isAllowedHostHeader(undefined)).toBe(false);
  });

  it("blocks a rebound same-origin browser request", () => {
    const r = evaluateRequest({
      method: "GET",
      host: "evil.example:8787",
      secFetchSite: "same-origin",
      secFetchMode: "cors",
    });
    expect(r.allow).toBe(false);
    if (!r.allow) expect(r.code).toBe("HOST_NOT_ALLOWED");
    const withReferer = evaluateRequest({
      method: "POST",
      host: "evil.example:8787",
      origin: "http://evil.example:8787",
    });
    expect(withReferer.allow).toBe(false);
  });

  it("still lets a trusted AI site reach a tunnel hostname", () => {
    const r = evaluateRequest({ method: "POST", host: "abc.trycloudflare.com", origin: "https://chatgpt.com" });
    expect(r.allow).toBe(true);
  });

  it("reads PUBLIC_BASE_URL and NEXUS_ALLOWED_HOSTS", () => {
    const hosts = configuredAllowedHosts({
      PUBLIC_BASE_URL: "https://nexus.example.org",
      NEXUS_ALLOWED_HOSTS: "a.example, b.example:8787",
    } as any);
    expect(hosts).toEqual(["nexus.example.org", "a.example", "b.example"]);
  });
});

describe("isTrustedBrowserOrigin", () => {
  it("requires https for remote AI sites", () => {
    expect(isTrustedBrowserOrigin("https://kimi.com")).toBe(true);
    expect(isTrustedBrowserOrigin("http://kimi.com")).toBe(false);
  });
});
