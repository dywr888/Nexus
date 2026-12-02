// Copy of apps/bridge/src/http-guard.ts (the bridge is bundled separately). Keep in sync.
/**
 * HTTP request guard for the Nexus bridge (127.0.0.1:8787).
 *
 * Threat: a web page the user happens to visit must not be able to drive local
 * tools or read local data through the user's browser, either with a cross-origin
 * request or through DNS rebinding (an attacker hostname that resolves to 127.0.0.1).
 *
 * Model:
 *  - Non-browser clients (CLI / MCP agents / tunnel connectors) send no Origin and no
 *    Sec-Fetch-* headers and are not affected by the browser rules below.
 *  - Browser requests are accepted only from trusted origins (the WebAgent extension,
 *    the desktop app, loopback pages and the AI sites WebAgent supports). This applies
 *    to every method, reads included.
 *  - CORS headers are only returned to trusted origins; never a wildcard.
 *  - Host must be a loopback name, an IP literal, the configured public base URL host,
 *    or listed in NEXUS_ALLOWED_HOSTS. Other hostnames are only accepted from trusted
 *    browser origins (remote AI sites calling a tunnel) or from non-browser clients.
 */

export const TRUSTED_AI_ORIGIN_SUFFIXES = [
  // Keep in sync with the WebAgent extension's content-script hosts.
  "chatgpt.com", "openai.com", "deepseek.com", "kimi.ai", "kimi.com", "moonshot.cn",
  "doubao.com", "dola.com", "duck.ai", "duckduckgo.com", "qwen.ai", "tongyi.aliyun.com",
  "aistudio.google.com", "gemini.google.com", "perplexity.ai", "copilot.microsoft.com",
  "copilot.cloud.microsoft", "dangbei.com", "z.ai", "claude.ai", "grok.com",
];

/** Browser origins allowed to call the bridge without a token. */
export function isTrustedBrowserOrigin(origin: string): boolean {
  const o = origin.trim().toLowerCase();
  if (!o || o === "null") return false;
  if (o.startsWith("chrome-extension://") || o.startsWith("moz-extension://") || o.startsWith("edge-extension://")) return true;
  if (o === "tauri://localhost" || o === "http://tauri.localhost" || o === "https://tauri.localhost") return true;
  let host: string;
  let protocol: string;
  try {
    const u = new URL(o);
    host = u.hostname;
    protocol = u.protocol;
  } catch {
    return false;
  }
  if (host === "127.0.0.1" || host === "localhost" || host === "[::1]" || host === "::1") return true;
  if (protocol !== "https:") return false;
  return TRUSTED_AI_ORIGIN_SUFFIXES.some((d) => host === d || host.endsWith("." + d));
}

function hostnameOf(hostHeader: string): string {
  let host = hostHeader.toLowerCase().trim();
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    return end !== -1 ? host.slice(1, end) : host;
  }
  const colon = host.lastIndexOf(":");
  if (colon !== -1 && host.indexOf(":") === colon) host = host.slice(0, colon);
  return host;
}

function isIpLiteral(host: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
  return host.includes(":"); // IPv6 (brackets already stripped)
}

/** Hostnames that are always acceptable in the Host header. */
export function isAllowedHostHeader(hostHeader: string | undefined, extraHosts: string[] = []): boolean {
  if (!hostHeader) return false;
  const host = hostnameOf(hostHeader);
  if (!host) return false;
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return true;
  // DNS rebinding needs an attacker-controlled hostname; an IP literal cannot be rebound.
  if (isIpLiteral(host)) return true;
  return extraHosts.map((h) => h.toLowerCase().trim()).filter(Boolean).includes(host);
}

/** Hosts configured by the user: PUBLIC_BASE_URL host and NEXUS_ALLOWED_HOSTS (comma separated). */
export function configuredAllowedHosts(env: NodeJS.ProcessEnv = process.env): string[] {
  const out: string[] = [];
  const base = (env.PUBLIC_BASE_URL || "").trim();
  if (base) {
    try {
      out.push(new URL(base).hostname.toLowerCase());
    } catch {}
  }
  for (const h of (env.NEXUS_ALLOWED_HOSTS || "").split(",")) {
    if (h.trim()) out.push(hostnameOf(h.trim()));
  }
  return out;
}

export interface GuardInput {
  method: string;
  host?: string;
  origin?: string;
  referer?: string;
  secFetchSite?: string;
  secFetchMode?: string;
  allowedHosts?: string[];
}

export type GuardResult =
  | { allow: true; corsOrigin: string | null; browser: boolean }
  | { allow: false; status: number; code: string; message: string };

/**
 * The browser origin a request comes from. Uses Origin when present; otherwise, for
 * requests the browser marks as cross-site or same-site, falls back to the Referer's origin.
 * Returns undefined for non-browser requests.
 */
export function effectiveBrowserOrigin(input: GuardInput): string | undefined {
  if (input.origin !== undefined) return input.origin;
  const site = (input.secFetchSite || "").toLowerCase();
  // Browsers send Sec-Fetch-Site on every request; Node's fetch sends Sec-Fetch-Mode but not
  // Sec-Fetch-Site, so Sec-Fetch-Mode alone does not mark a request as coming from a browser.
  if (!site) return undefined; // not a (modern) browser request
  if (site === "none") return undefined; // user typed the URL / bookmark
  if (input.referer) {
    try {
      return new URL(input.referer).origin;
    } catch {
      return "null";
    }
  }
  // Browser request without Origin or Referer (e.g. referrerpolicy=no-referrer).
  return site === "same-origin" ? (input.host ? `http://${input.host}` : "null") : "null";
}

export function evaluateRequest(input: GuardInput): GuardResult {
  const origin = effectiveBrowserOrigin(input);
  const isBrowser = origin !== undefined;
  const trustedOrigin = isBrowser && isTrustedBrowserOrigin(origin!);

  // 1. Host check (DNS rebinding).
  if (!isAllowedHostHeader(input.host, input.allowedHosts ?? [])) {
    if (isBrowser && !trustedOrigin) {
      return {
        allow: false,
        status: 403,
        code: "HOST_NOT_ALLOWED",
        message: "Forbidden: unrecognized Host header for a browser request",
      };
    }
  }

  // 2. Browser origin check, every method.
  if (isBrowser && !trustedOrigin) {
    return {
      allow: false,
      status: 403,
      code: "ORIGIN_NOT_TRUSTED",
      message: "Forbidden: requests from this web origin are not allowed",
    };
  }

  const corsOrigin = trustedOrigin && input.origin !== undefined ? input.origin : null;
  return { allow: true, corsOrigin, browser: isBrowser };
}

/**
 * Token-free access rule (Nexus 1.4.9).
 *
 * A request may skip the Authorization header only when ALL of these hold:
 *  - the TCP peer is a loopback address (127.0.0.1, ::1, ::ffff:127.0.0.1);
 *  - it carries no proxy/tunnel forwarding header (CF-Connecting-IP, CF-Ray,
 *    X-Forwarded-*, X-Real-IP, Forwarded and similar; see FORWARDING_HEADERS), so traffic that a
 *    local tunnel process relays from the internet is not treated as local;
 *  - its Host header, when present, is a loopback name;
 *  - its Origin is absent or a trusted browser origin (see isTrustedBrowserOrigin).
 * Everything else must present a valid token or receive 401.
 */
export const FORWARDING_HEADERS = [
  "cf-connecting-ip",
  "cf-ray",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-real-ip",
  "x-original-host",
  "true-client-ip",
  "fastly-client-ip",
  "forwarded",
] as const;

export interface TokenlessInput {
  remoteAddress: string | undefined;
  headers: Record<string, string | string[] | undefined>;
}

export type TokenlessVerdict = { allow: true } | { allow: false; reason: string };

const LOOPBACK_PEERS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

function headerValue(v: string | string[] | undefined): string | undefined {
  if (v === undefined) return undefined;
  return Array.isArray(v) ? v[0] : v;
}

export function evaluateTokenlessAccess(input: TokenlessInput): TokenlessVerdict {
  const peer = (input.remoteAddress || "").trim();
  if (!LOOPBACK_PEERS.has(peer)) return { allow: false, reason: "NOT_LOOPBACK_PEER" };

  for (const h of FORWARDING_HEADERS) {
    if (input.headers[h] !== undefined) return { allow: false, reason: "FORWARDED_REQUEST" };
  }
  for (const [k, v] of Object.entries(input.headers)) {
    if (v !== undefined && k.toLowerCase().startsWith("x-forwarded-")) {
      return { allow: false, reason: "FORWARDED_REQUEST" };
    }
  }

  const host = headerValue(input.headers["host"]);
  if (host !== undefined && host.trim() !== "") {
    const name = hostnameOf(host);
    if (name !== "127.0.0.1" && name !== "localhost" && name !== "::1") {
      return { allow: false, reason: "NON_LOOPBACK_HOST" };
    }
  }

  const origin = headerValue(input.headers["origin"]);
  if (origin !== undefined && origin.trim() !== "" && !isTrustedBrowserOrigin(origin)) {
    return { allow: false, reason: "ORIGIN_NOT_TRUSTED" };
  }

  return { allow: true };
}
