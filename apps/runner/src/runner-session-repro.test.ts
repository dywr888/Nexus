import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LocalBridgeRunner } from "./runner.js";
import { RunnerDaemonConfigSchema } from "./config/schema.js";
import { RunnerRpcMethods } from "@localbridge/protocol";
import { createLogger } from "@localbridge/shared";

/**
 * Minimal reproduction for worktree sessionId loss:
 *
 * Confirmed root cause:
 * 1. The RPC caller passes `sessionId` in `params` (verified in `RpcRouter.handle` -> `interceptor(method, parsed.params)`).
 * 2. `setupActionLedgerInterceptor` in `apps/runner/src/runner.ts` deletes `cleanParams.sessionId`
 *    (alongside `taskId`, `executionId`, `idempotencyKey`, `_executionContext`, `_toolName`)
 *    for all methods outside `agentTask.*`, `safetyLayer.*`, `checkpoint.*`, and `event.*`.
 * 3. As a result, `filesystemService.stat` receives `sessionId === undefined`, and
 *    `workspaceResolver.resolve(projectId, sessionId)` is called with `(projectId, undefined)`.
 *
 * Why skipped:
 * Propagating `sessionId` via a separate non-polluting context field (without restoring `sessionId`,
 * `taskId`, `executionId`, or `idempotencyKey` on `cleanParams`) requires updating > 50 lines across
 * ~25 handler/service files (`filesystem/service.ts`, `git/service.ts`, `process/service.ts`,
 * `runtime/manager.ts`, `jobs/manager.ts`, `file-*.ts`, `git-*.ts`, `code-*.ts`, `worktree/service.ts`).
 */
describe("setupActionLedgerInterceptor sessionId propagation", () => {
  let tmpDir: string;
  let projectDir: string;
  let runner: LocalBridgeRunner;
  let projectId: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lb-session-repro-"));
    projectDir = path.join(tmpDir, "proj");
    fs.mkdirSync(projectDir, { recursive: true });
    fs.writeFileSync(path.join(projectDir, "hello.txt"), "hello", "utf8");

    const config = RunnerDaemonConfigSchema.parse({
      serverUrl: "ws://127.0.0.1:0/runner/ws",
      token: "test-token",
      runnerName: "repro-runner",
      statePath: path.join(tmpDir, "runner-state.json"),
      projectsPath: path.join(tmpDir, "projects.json"),
      logging: { level: "silent", pretty: false },
    });

    runner = new LocalBridgeRunner(config, createLogger({ level: "silent", pretty: false }));
    const proj = runner.projectRegistry.add(projectDir, {
      name: "repro-project",
      accessMode: "read-write",
    });
    projectId = proj.id;
    runner.projectRegistry.setExecutionMode(projectId, "project-code");
    runner.projectRegistry.setTrustPolicy(projectId, {
      trustLevel: "full-project-trust",
      commandPolicy: "allow",
      filePolicy: "allow",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("delivers sessionId to file.stat workspace resolution without restoring taskId/executionId/idempotencyKey", async () => {
    const statSpy = vi.spyOn(runner.filesystemService, "stat");
    const resolveSpy = vi.spyOn(runner.workspaceResolver, "resolve");

    const rpcRequest = JSON.stringify({
      jsonrpc: "2.0",
      id: "repro-1",
      method: RunnerRpcMethods.FileStat,
      params: {
        projectId,
        path: "hello.txt",
        sessionId: "sess_repro_123",
        taskId: "task_should_strip",
        executionId: "exec_should_strip",
        idempotencyKey: "idem_should_strip",
      },
    });

    const response = await runner.rpcRouter.handle(rpcRequest);
    expect(response && "error" in response ? response.error : undefined).toBeUndefined();
    expect(statSpy).toHaveBeenCalledTimes(1);

    const receivedParams = statSpy.mock.calls[0]?.[0] as Record<string, any>;
    // sessionId is preserved while taskId / executionId / idempotencyKey remain stripped
    expect(receivedParams.sessionId).toBe("sess_repro_123");
    expect(receivedParams.taskId).toBeUndefined();
    expect(receivedParams.executionId).toBeUndefined();
    expect(receivedParams.idempotencyKey).toBeUndefined();

    // WorkspaceResolver must still receive the sessionId
    expect(resolveSpy).toHaveBeenCalledWith(projectId, "sess_repro_123");
  });
});
