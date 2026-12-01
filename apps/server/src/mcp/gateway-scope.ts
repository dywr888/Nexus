import { requiredScopeForTool, type McpScope } from "./scope-policy.js";

/**
 * Scope enforcement for MCP requests that enter on :18080 with an lb_ token and are
 * forwarded to the MCP gateway (:8787).
 *
 * The gateway re-issues every downstream call with its own full-scope bridge token, so
 * the caller's token scopes must be applied here, before forwarding. The gateway exposes
 * its own tool names (nexus_file_read, nexus_execute_action, nexus_run_script, ...), so
 * this table classifies those names. It is fail-closed: a tool name that is not listed
 * here needs a token that holds read, write and execute.
 */
const GATEWAY_TOOL_SCOPE: Readonly<Record<string, McpScope>> = Object.freeze({
  // read
  nexus_project_list: "read",
  nexus_project_info: "read",
  nexus_directory_list: "read",
  nexus_file_read: "read",
  nexus_git_status: "read",
  nexus_runtime_list: "read",
  nexus_project_status: "read",
  nexus_project_artifact_get: "read",
  nexus_capability_list: "read",
  nexus_get_active_directives: "read",
  nexus_session_cache_load: "read",
  nexus_session_cache_list: "read",
  nexus_discover_tools: "read",
  nexus_get_tool_schema: "read",
  nexus_handle_read: "read",
  nexus_checkpoint_load: "read",
  nexus_checkpoint_list: "read",
  // write
  nexus_file_create: "write",
  nexus_file_write: "write",
  nexus_session_cache_save: "write",
  nexus_session_cache_clear: "write",
  nexus_session_handoff: "write",
  nexus_checkpoint_save: "write",
  // execute
  nexus_run_script: "execute",
  nexus_batch_execute: "execute",
  mcp_batch_execute: "execute",
  nexus_relay_dispatch: "execute",
  nexus_wait_condition: "execute",
  nexus_project_blueprint_submit: "execute",
  nexus_project_replan: "execute",
});

const FULL: readonly McpScope[] = ["read", "write", "execute"];

export type ScopeDecision =
  | { allow: true }
  | { allow: false; tool: string; requiredScope: McpScope | "full"; id: unknown };

function isFullScope(scopes: readonly string[]): boolean {
  return FULL.every((s) => scopes.includes(s));
}

/** Scopes a single tools/call needs, or "full" when the tool is not classified. */
export function requiredScopeForGatewayCall(
  toolName: unknown,
  args: unknown
): McpScope | "full" {
  if (typeof toolName !== "string" || toolName === "") return "full";

  if (toolName === "nexus_execute_action") {
    const a = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
    // A provider-routed action can reach external MCP tools that have no scope mapping.
    if (a.provider !== undefined && a.provider !== null && a.provider !== "") return "full";
    if (a._internal) return "full";
    const inner = typeof a.tool === "string" ? a.tool.trim() : "";
    const innerArgs = a.arguments && typeof a.arguments === "object" ? (a.arguments as Record<string, unknown>) : {};
    if (innerArgs._internal) return "full";
    // Only exact canonical names are classified; aliases and dynamic tools need full scope.
    const scope = requiredScopeForTool(inner) ?? GATEWAY_TOOL_SCOPE[inner];
    return scope ?? "full";
  }

  return GATEWAY_TOOL_SCOPE[toolName] ?? "full";
}

function checkOne(message: unknown, scopes: readonly string[]): ScopeDecision {
  if (!message || typeof message !== "object") return { allow: true };
  const m = message as Record<string, any>;
  if (m.method !== "tools/call") return { allow: true };
  const params = (m.params && typeof m.params === "object" ? m.params : {}) as Record<string, unknown>;
  const required = requiredScopeForGatewayCall(params.name, params.arguments);
  const ok = required === "full" ? isFullScope(scopes) : scopes.includes(required);
  if (ok) return { allow: true };
  return {
    allow: false,
    tool: typeof params.name === "string" ? params.name : String(params.name),
    requiredScope: required,
    id: m.id ?? null,
  };
}

/**
 * Checks a JSON-RPC body (single message or batch) against the caller's scopes.
 * A token holding read, write and execute is not restricted.
 */
export function checkGatewayScopes(body: unknown, scopes: readonly string[]): ScopeDecision {
  if (isFullScope(scopes)) return { allow: true };
  const messages = Array.isArray(body) ? body : [body];
  for (const msg of messages) {
    const d = checkOne(msg, scopes);
    if (!d.allow) return d;
  }
  return { allow: true };
}
