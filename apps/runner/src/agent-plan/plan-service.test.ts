import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AgentPlanService } from "./plan-service.js";
import { AgentTaskManager } from "../agent-task/agent-task-manager.js";
import { createLogger } from "@localbridge/shared";

describe("AgentPlanService.join timeout", () => {
  let tmpDir: string;
  let planService: AgentPlanService;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lb-plan-join-"));
    const logger = createLogger({ level: "silent", pretty: false });
    const taskManager = new AgentTaskManager(tmpDir, undefined, undefined, undefined, logger);
    planService = new AgentPlanService(tmpDir, logger, taskManager);
  });

  afterEach(() => {
    vi.useRealTimers();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("uses finite default timeout when timeoutMs is omitted and rejects with explicit error", async () => {
    vi.useFakeTimers();
    const joinPromise = planService.join({
      parentAgentId: "parent_1",
      childAgentIds: ["missing_child"],
    } as any);

    const assertion = expect(joinPromise).rejects.toThrow(/timed out after 30000ms/);
    await vi.advanceTimersByTimeAsync(30100);
    await assertion;
  });

  it("rejects with explicit error when explicit timeoutMs expires", async () => {
    await expect(
      planService.join({
        parentAgentId: "parent_1",
        childAgentIds: ["missing_child"],
        timeoutMs: 50,
      })
    ).rejects.toThrow(/timed out after 50ms/);
  });
});
