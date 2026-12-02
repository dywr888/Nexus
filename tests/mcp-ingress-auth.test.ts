/**
 * Token-free access rule for /mcp (apps/bridge/src/http-guard.ts, Nexus 1.4.9).
 *
 * This file used to import isLoopbackHost / isDirectLocalhostRequest from the bridge entry
 * point; both were replaced by evaluateTokenlessAccess in 1.4.9. The unit cases below are the
 * same cases, run against the current function. The HTTP cases this file also had are covered,
 * with the 1.4.9 status codes, in tests/mcp-ingress-auth-1.4.9.test.ts:
 *   1. local request without a token is allowed   -> "forwards a plain local request without a token"
 *   2. cf-connecting-ip without a token is refused  -> "rejects a tokenless initialize relayed with cf-connecting-ip"
 *   2b. x-forwarded-for without a token is refused  -> "rejects a tokenless initialize relayed with x-forwarded-for"
 *   3. valid token over a tunnel is allowed         -> "accepts a valid token over a tunnel"
 *   4. invalid token is refused with 401            -> "rejects an unknown token with 401 TOKEN_NOT_FOUND"
 */
import { describe, it, expect } from "vitest";
import { evaluateTokenlessAccess, FORWARDING_HEADERS } from "../apps/bridge/src/http-guard.js";

const allow = (remoteAddress: string, headers: Record<string, string>) =>
  evaluateTokenlessAccess({ remoteAddress, headers });

describe("MCP ingress: token-free access is limited to direct loopback requests", () => {
  it("accepts direct loopback requests with a loopback Host and no proxy headers", () => {
    for (const host of ["localhost", "localhost:20705", "127.0.0.1", "127.0.0.1:8787", "[::1]:8787"]) {
      expect(allow("127.0.0.1", { host }).allow, host).toBe(true);
    }
    expect(allow("::1", { host: "localhost:8787" }).allow).toBe(true);
    expect(allow("::ffff:127.0.0.1", { host: "127.0.0.1:8787" }).allow).toBe(true);
    // No Host header at all (raw HTTP/1.0 clients) is still a local request.
    expect(allow("127.0.0.1", {}).allow).toBe(true);
  });

  it("rejects a loopback request that carries any proxy forwarding header", () => {
    expect(FORWARDING_HEADERS).toEqual(
      expect.arrayContaining(["cf-connecting-ip", "x-forwarded-for", "x-real-ip", "forwarded"])
    );
    for (const header of FORWARDING_HEADERS) {
      const verdict = allow("127.0.0.1", { host: "127.0.0.1:8787", [header]: "203.0.113.1" });
      expect(verdict.allow, header).toBe(false);
      expect(verdict.reason, header).toBe("FORWARDED_REQUEST");
    }
    for (const header of ["x-forwarded-client-cert", "X-Forwarded-Client-Cert", "x-forwarded-custom"]) {
      const verdict = allow("127.0.0.1", { host: "127.0.0.1:8787", [header]: "By=tunnel" });
      expect(verdict.allow, header).toBe(false);
      expect(verdict.reason, header).toBe("FORWARDED_REQUEST");
    }
  });

  it("rejects a request whose peer is not a loopback address", () => {
    const verdict = allow("192.168.1.50", { host: "127.0.0.1:8787" });
    expect(verdict.allow).toBe(false);
    expect(verdict.reason).toBe("NOT_LOOPBACK_PEER");
  });

  it("rejects a non-loopback Host even from a loopback socket", () => {
    for (const host of ["nexus-tunnel.trycloudflare.com", "tunnel.example.com", "localbridge.dev", "192.168.1.10:8787"]) {
      const verdict = allow("127.0.0.1", { host });
      expect(verdict.allow, host).toBe(false);
      expect(verdict.reason, host).toBe("NON_LOOPBACK_HOST");
    }
  });

  it("rejects an untrusted browser Origin on an otherwise local request", () => {
    const verdict = allow("127.0.0.1", { host: "127.0.0.1:8787", origin: "https://evil.example" });
    expect(verdict.allow).toBe(false);
    expect(verdict.reason).toBe("ORIGIN_NOT_TRUSTED");
  });
});
