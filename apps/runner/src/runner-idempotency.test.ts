import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LocalBridgeRunner } from "./runner.js";
import { RunnerDaemonConfigSchema } from "./config/schema.js";
import { RunnerRpcMethods } from "@localbridge/protocol";
import { createLogger } from "@localbridge/shared";

describe("ActionLedger idempotency scope", () => {
  let tmpDir: string;
  let projectDir: string;
  let runner: LocalBridgeRunner;
  let projectId: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lb-idem-scope-"));
    projectDir = path.join(tmpDir, "proj");
    fs.mkdirSync(projectDir, { recursive: true });
    fs.writeFileSync(path.join(projectDir, "notes.txt"), "v1-content\n", "utf8");

    const config = RunnerDaemonConfigSchema.parse({
      serverUrl: "ws://127.0.0.1:0/runner/ws",
      token: "test-token",
      runnerName: "idem-runner",
      statePath: path.join(tmpDir, "runner-state.json"),
      projectsPath: path.join(tmpDir, "projects.json"),
      logging: { level: "silent", pretty: false },
    });

    runner = new LocalBridgeRunner(
      config,
      createLogger({ level: "silent", pretty: false, enabled: false })
    );
    const proj = runner.projectRegistry.add(projectDir, {
      name: "idem-project",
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
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("re-executes file.read within the same ambient task when file changes on disk (no stale cache)", async () => {
    const read1 = await runner.rpcRouter.handle(
      JSON.stringify({
        jsonrpc: "2.0",
        id: "r1",
        method: RunnerRpcMethods.FileRead,
        params: { projectId, path: "notes.txt" },
      })
    );
    expect(read1 && "result" in read1).toBe(true);
    expect((read1 as any).result.lines[0].text).toBe("v1-content");

    // Modify file on disk within the same ambient task
    fs.writeFileSync(path.join(projectDir, "notes.txt"), "v2-updated\n", "utf8");

    const read2 = await runner.rpcRouter.handle(
      JSON.stringify({
        jsonrpc: "2.0",
        id: "r2",
        method: RunnerRpcMethods.FileRead,
        params: { projectId, path: "notes.txt" },
      })
    );
    expect(read2 && "result" in read2).toBe(true);
    expect((read2 as any).result.lines[0].text).toBe("v2-updated");
  });
});
