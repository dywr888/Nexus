import { CANONICAL_TOOL_COUNT } from "@localbridge/protocol";

/**
 * Tools the MCP server registers in addition to the canonical protocol definitions
 * (`CANONICAL_TOOL_DEFINITIONS`). They have scopes and annotations like canonical tools.
 * Adding or removing a server tool must update this list on purpose; tests compare
 * against it instead of a hard-coded count.
 */
export const NON_CANONICAL_SERVER_TOOLS = [
  "nexus_get_active_directives",
  "nexus_session_cache_save",
  "nexus_session_cache_load",
  "nexus_session_cache_list",
  "nexus_session_cache_clear",
  "nexus_session_handoff",
  "localbridge_relay_discover_nodes",
  "localbridge_relay_dispatch_task",
] as const;

/** Number of tools on the MCP server's tools/list: canonical tools plus the list above. */
export const EXPECTED_SERVER_TOOL_COUNT = CANONICAL_TOOL_COUNT + NON_CANONICAL_SERVER_TOOLS.length;
