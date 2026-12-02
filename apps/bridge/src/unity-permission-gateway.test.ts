import http from "node:http";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionGateway } from "./generic-mcp/permission-gateway.js";
import { handleMcpHttpRequest } from "./server.js";
import { UnityGameDevMcpProvider } from "./unity-gamedev-provider.js";

function parseSseOrJson(text: string): any {
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("data: ")) {
      try {
        return JSON.parse(trimmed.slice(6));
      } catch {
        // continue
      }
    }
  }
  return JSON.parse(text);
}

async function postMcp(
  baseUrl: string,
  method: string,
  params: Record<string, any>,
  id = 1
): Promise<{ status: number; data: any }> {
  const res = await fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params,
    }),
  });
  const text = await res.text();
  return { status: res.status, data: parseSseOrJson(text) };
}

describe("Unity PermissionGateway Single Source of Truth", () => {
  let server: http.Server;
  let baseUrl = "";
  let callToolSpy: ReturnType<typeof vi.spyOn>;

  beforeAll(async () => {
    const unityProvider = UnityGameDevMcpProvider.getInstance();
    // Seed tool definitions without requiring a live Unity Editor on 20705
    (unityProvider as any).tools = [
      {
        name: "gameobject-create",
        description: "Create a GameObject",
        inputSchema: { type: "object", properties: { name: { type: "string" } } },
      },
      {
        name: "gameobject-find",
        description: "Find a GameObject",
        inputSchema: { type: "object", properties: { name: { type: "string" } } },
      },
    ];
    (unityProvider as any).toolsMap = new Map(
      (unityProvider as any).tools.map((t: any) => [t.name, t])
    );

    const mockNexusClient = {
      callNexusTool: vi.fn(async () => ({
        content: [{ type: "text", text: JSON.stringify({ ok: true }) }],
        isError: false,
      })),
    } as any;

    server = http.createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.from(chunk));
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      const body = raw ? JSON.parse(raw) : {};
      await handleMcpHttpRequest(req, res, body, mockNexusClient);
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    PermissionGateway.getInstance().setSystemLevel("L2");
    callToolSpy = vi
      .spyOn(UnityGameDevMcpProvider.getInstance() as any, "callDownstream")
      .mockResolvedValue({
        success: true,
        result: {
          content: [{ type: "text", text: JSON.stringify({ ok: true }) }],
          isError: false,
        },
      });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    PermissionGateway.getInstance().setSystemLevel("L2");
  });

  it("denies gameobject-create via /mcp tools/call and nexus_execute_action when PermissionGateway is L1, while allowing gameobject-find", async () => {
    PermissionGateway.getInstance().setSystemLevel("L1");
    expect(UnityGameDevMcpProvider.getInstance().getPermission()).toBe("L1");

    const directCreate = await postMcp(baseUrl, "tools/call", {
      name: "gameobject-create",
      arguments: { name: "BlockedCube" },
    });
    expect(directCreate.status).toBe(200);
    expect(directCreate.data?.result?.isError).toBe(true);
    expect(directCreate.data?.result?.permission?.status).toBe(403);
    expect(directCreate.data?.result?.permission?.code).toBe("PERMISSION_DENIED");

    const actionCreate = await postMcp(baseUrl, "tools/call", {
      name: "nexus_execute_action",
      arguments: { tool: "gameobject-create", arguments: { name: "BlockedCube" } },
    });
    expect(actionCreate.status).toBe(200);
    expect(actionCreate.data?.result?.isError).toBe(true);
    expect(actionCreate.data?.result?.structuredContent?.permission?.status).toBe(403);
    expect(actionCreate.data?.result?.structuredContent?.permission?.code).toBe("PERMISSION_DENIED");
    expect(callToolSpy).not.toHaveBeenCalled();

    const directFind = await postMcp(baseUrl, "tools/call", {
      name: "gameobject-find",
      arguments: { name: "Main Camera" },
    });
    expect(directFind.status).toBe(200);
    expect(directFind.data?.result?.isError).toBeFalsy();

    const actionFind = await postMcp(baseUrl, "tools/call", {
      name: "nexus_execute_action",
      arguments: { tool: "gameobject-find", arguments: { name: "Main Camera" } },
    });
    expect(actionFind.status).toBe(200);
    expect(actionFind.data?.result?.isError).toBeFalsy();
    expect(callToolSpy).toHaveBeenCalledTimes(2);
  });

  it("allows gameobject-create via /mcp tools/call and nexus_execute_action after elevating PermissionGateway back to L2", async () => {
    PermissionGateway.getInstance().setSystemLevel("L1");
    PermissionGateway.getInstance().setSystemLevel("L2");

    const directCreate = await postMcp(baseUrl, "tools/call", {
      name: "gameobject-create",
      arguments: { name: "AllowedCube" },
    });
    expect(directCreate.status).toBe(200);
    expect(directCreate.data?.result?.isError).toBeFalsy();

    const actionCreate = await postMcp(baseUrl, "tools/call", {
      name: "nexus_execute_action",
      arguments: { tool: "gameobject-create", arguments: { name: "AllowedCube2" } },
    });
    expect(actionCreate.status).toBe(200);
    expect(actionCreate.data?.result?.isError).toBeFalsy();
    expect(callToolSpy).toHaveBeenCalledTimes(2);
  });

  it("fails closed (denies write operations) when permission state is unavailable", async () => {
    const gw = PermissionGateway.getInstance();
    (gw as any).currentSystemLevel = undefined;

    const evalRes = gw.evaluate(
      "unity-gamedev::gameobject-create",
      "L2"
    );
    expect(evalRes.granted).toBe(false);

    const execRes = await UnityGameDevMcpProvider.getInstance().executeTool(
      "gameobject-create",
      { name: "FailClosedCube" }
    );
    expect(execRes.isError).toBe(true);
    expect(execRes.permission?.status).toBe(403);
    expect(execRes.permission?.code).toBe("PERMISSION_DENIED");
    expect(callToolSpy).not.toHaveBeenCalled();
  });
});
