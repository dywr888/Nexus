import { describe, it, expect } from "vitest";
import { DisabledDecisionProvider } from "../packages/security/src/intelligence/provider.js";
import type { DecisionContext } from "@localbridge/protocol";

describe("DecisionProvider Engine Lifecycle & Status Suite", () => {
  it("verifies DisabledDecisionProvider returns expected disabled status and safe fallback advice", async () => {
    const disabledProvider = new DisabledDecisionProvider();
    const status = disabledProvider.getStatus();

    expect(status.provider).toBe("disabled");
    expect(status.status).toBe("disabled");

    const context: DecisionContext = {
      operation: "git.status",
      toolName: "git",
      projectId: "proj_test",
    };

    const advice = await disabledProvider.getAdvice(context);
    expect(advice.provider).toBe("disabled");
    expect(advice.advisoryOnly).toBe(true);
    expect(advice.reasoningTags).toContain("intelligence_disabled");
    expect(advice.risk.label).toBe("medium");
  });
});
