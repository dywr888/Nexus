import { describe, it, expect } from "vitest";
import { JobStartToolInputSchema } from "@localbridge/protocol";
import { toMcpSchema } from "../apps/server/src/mcp/schema.js";
import { z } from "zod";

// Regression: fields with a default must be optional in tool input schemas, nested ones too.
describe("MCP tool input schemas: defaults are optional", () => {
  it("job_start accepts a node-script command without cwd, args or timeoutMs", () => {
    const json = z.toJSONSchema(JobStartToolInputSchema, { io: "input" }) as any;
    const command = json.properties.command;
    expect(command.required ?? []).not.toContain("cwd");
    expect(command.required ?? []).not.toContain("args");
    expect(command.required ?? []).not.toContain("timeoutMs");
    expect(json.required ?? []).not.toContain("timeoutMs");
  });

  it("toMcpSchema produces a schema that validates such a call", async () => {
    for (const preserveStrict of [false, true]) {
      const schema: any = toMcpSchema(JobStartToolInputSchema, { preserveStrict });
      const result = await schema["~standard"].validate({
        command: { kind: "node-script", projectId: "proj_1", path: "loop.js" },
      });
      expect(result.issues, `preserveStrict=${preserveStrict}`).toBeUndefined();
    }
  });
});
