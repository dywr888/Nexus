import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SecureSecretStorage } from "./connection-service.js";

describe("SecureSecretStorage", () => {
  let tempRoot: string;
  let oldLocalAppData: string | undefined;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "nexus-secret-storage-"));
    oldLocalAppData = process.env.LOCALAPPDATA;
    process.env.LOCALAPPDATA = tempRoot;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (oldLocalAppData === undefined) {
      delete process.env.LOCALAPPDATA;
    } else {
      process.env.LOCALAPPDATA = oldLocalAppData;
    }
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it("creates master.key.dpapi under LocalBridge\\secrets on fresh Windows install and persists across instances", () => {
    if (process.platform !== "win32") {
      // Exercise Windows DPAPI path with deterministic stub when running off-Windows
      const fakeDpapi = (op: "Protect" | "Unprotect", data: Buffer) =>
        op === "Protect" ? Buffer.concat([Buffer.from("DPAPI:"), data]) : data.subarray(6);
      const first = new SecureSecretStorage(undefined, { platform: "win32", dpapi: fakeDpapi });
      const encrypted = first.encrypt("fresh-secret-value");
      expect(encrypted).not.toContain("fresh-secret-value");
      expect(first.decrypt(encrypted)).toBe("fresh-secret-value");

      const dpapiFile = path.join(tempRoot, "LocalBridge", "secrets", "master.key.dpapi");
      const plainFile = path.join(tempRoot, "LocalBridge", "secrets", "master.key");
      expect(fs.existsSync(dpapiFile)).toBe(true);
      expect(fs.existsSync(plainFile)).toBe(false);

      const second = new SecureSecretStorage(undefined, { platform: "win32", dpapi: fakeDpapi });
      expect(second.decrypt(encrypted)).toBe("fresh-secret-value");
      return;
    }

    const first = new SecureSecretStorage();
    const encrypted = first.encrypt("fresh-secret-value");
    expect(encrypted).not.toContain("fresh-secret-value");
    expect(first.decrypt(encrypted)).toBe("fresh-secret-value");

    const secretsDir = path.join(tempRoot, "LocalBridge", "secrets");
    const dpapiFile = path.join(secretsDir, "master.key.dpapi");
    const plainFile = path.join(secretsDir, "master.key");
    expect(fs.existsSync(dpapiFile)).toBe(true);
    expect(fs.readFileSync(dpapiFile).length).toBeGreaterThan(32);
    expect(fs.existsSync(plainFile)).toBe(false);

    const second = new SecureSecretStorage();
    expect(second.decrypt(encrypted)).toBe("fresh-secret-value");
  });

  it("migrates legacy plaintext master.key to master.key.dpapi, verifies self-check, and still decrypts old ciphertext", () => {
    const secretsDir = path.join(tempRoot, "LocalBridge", "secrets");
    fs.mkdirSync(secretsDir, { recursive: true });
    const legacyKey = crypto.randomBytes(32);
    const plainFile = path.join(secretsDir, "master.key");
    const dpapiFile = path.join(secretsDir, "master.key.dpapi");
    fs.writeFileSync(plainFile, legacyKey, { mode: 0o600 });

    // Encrypt a secret using the pre-migration plaintext key
    const preMigration = new SecureSecretStorage(secretsDir, { platform: "linux" });
    const legacyCiphertext = preMigration.encrypt("before-migration-secret");

    const dpapiStub =
      process.platform === "win32"
        ? undefined
        : (op: "Protect" | "Unprotect", data: Buffer) =>
            op === "Protect" ? Buffer.concat([Buffer.from("DPAPI:"), data]) : data.subarray(6);

    const migrated = new SecureSecretStorage(undefined, {
      platform: "win32",
      ...(dpapiStub ? { dpapi: dpapiStub } : {}),
    });

    expect(fs.existsSync(dpapiFile)).toBe(true);
    expect(fs.existsSync(plainFile)).toBe(false);
    expect(migrated.decrypt(legacyCiphertext)).toBe("before-migration-secret");

    const reopened = new SecureSecretStorage(undefined, {
      platform: "win32",
      ...(dpapiStub ? { dpapi: dpapiStub } : {}),
    });
    expect(reopened.decrypt(legacyCiphertext)).toBe("before-migration-secret");
  });

  it("keeps plaintext master.key and warns if DPAPI migration self-check fails", () => {
    const secretsDir = path.join(tempRoot, "LocalBridge", "secrets");
    fs.mkdirSync(secretsDir, { recursive: true });
    const legacyKey = crypto.randomBytes(32);
    const plainFile = path.join(secretsDir, "master.key");
    const dpapiFile = path.join(secretsDir, "master.key.dpapi");
    fs.writeFileSync(plainFile, legacyKey, { mode: 0o600 });

    const preMigration = new SecureSecretStorage(secretsDir, { platform: "linux" });
    const legacyCiphertext = preMigration.encrypt("keep-me-readable");

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const brokenDpapi = (op: "Protect" | "Unprotect", _data: Buffer) =>
      op === "Protect" ? Buffer.from("corrupted") : Buffer.alloc(32, 0xaa);

    const storage = new SecureSecretStorage(secretsDir, {
      platform: "win32",
      dpapi: brokenDpapi,
    });

    expect(fs.existsSync(plainFile)).toBe(true);
    expect(fs.existsSync(dpapiFile)).toBe(false);
    expect(warnSpy).toHaveBeenCalled();
    expect(storage.decrypt(legacyCiphertext)).toBe("keep-me-readable");
  });

  it("prefers master.key.dpapi when both master.key.dpapi and master.key exist", () => {
    const secretsDir = path.join(tempRoot, "LocalBridge", "secrets");
    fs.mkdirSync(secretsDir, { recursive: true });
    const dpapiRawKey = crypto.randomBytes(32);
    const stalePlainKey = crypto.randomBytes(32);
    const fakeDpapi = (op: "Protect" | "Unprotect", data: Buffer) =>
      op === "Protect" ? Buffer.concat([Buffer.from("DPAPI:"), data]) : data.subarray(6);

    fs.writeFileSync(path.join(secretsDir, "master.key.dpapi"), fakeDpapi("Protect", dpapiRawKey));
    fs.writeFileSync(path.join(secretsDir, "master.key"), stalePlainKey);

    const storage = new SecureSecretStorage(secretsDir, { platform: "win32", dpapi: fakeDpapi });
    const ciphertext = storage.encrypt("dpapi-wins");

    // Verify ciphertext was encrypted with dpapiRawKey, not stalePlainKey
    const plainOnlyDir = path.join(tempRoot, "plain-only");
    fs.mkdirSync(plainOnlyDir, { recursive: true });
    fs.writeFileSync(path.join(plainOnlyDir, "master.key"), stalePlainKey);
    const staleStorage = new SecureSecretStorage(plainOnlyDir, { platform: "linux" });
    expect(staleStorage.decrypt(ciphertext)).toBe("");
    expect(storage.decrypt(ciphertext)).toBe("dpapi-wins");
  });

  it("handles non-Windows platforms by writing 32-byte master.key with 0o600 and warning", () => {
    const nonWinDir = path.join(tempRoot, "non-win-secrets");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const first = new SecureSecretStorage(nonWinDir, { platform: "linux" });
    const encrypted = first.encrypt("linux-secret");
    expect(first.decrypt(encrypted)).toBe("linux-secret");

    const keyFile = path.join(nonWinDir, "master.key");
    expect(fs.existsSync(keyFile)).toBe(true);
    expect(fs.readFileSync(keyFile).length).toBe(32);
    expect(fs.existsSync(path.join(nonWinDir, "master.key.dpapi"))).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("unencrypted"));

    const second = new SecureSecretStorage(nonWinDir, { platform: "linux" });
    expect(second.decrypt(encrypted)).toBe("linux-secret");
  });

  it("falls back to unencrypted 32-byte key with warning when DPAPI Protect fails on Windows", () => {
    const secretsDir = path.join(tempRoot, "dpapi-fail-secrets");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const failingDpapi = () => {
      throw new Error("PowerShell DPAPI unavailable");
    };

    const first = new SecureSecretStorage(secretsDir, {
      platform: "win32",
      dpapi: failingDpapi,
    });
    const encrypted = first.encrypt("fallback-file-secret");
    expect(first.decrypt(encrypted)).toBe("fallback-file-secret");

    const keyFile = path.join(secretsDir, "master.key");
    expect(fs.existsSync(keyFile)).toBe(true);
    expect(fs.readFileSync(keyFile).length).toBe(32);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("unencrypted"),
      expect.any(Error)
    );
  });

  it("falls back to ephemeral in-memory random key and warns when directory cannot be written", () => {
    const blockingFile = path.join(tempRoot, "not-a-directory");
    fs.writeFileSync(blockingFile, "occupied");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const first = new SecureSecretStorage(blockingFile, { platform: "win32" });
    const encrypted = first.encrypt("ephemeral-secret");
    expect(first.decrypt(encrypted)).toBe("ephemeral-secret");
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("ephemeral in-memory key"),
      expect.any(Error)
    );

    const second = new SecureSecretStorage(blockingFile, { platform: "win32" });
    expect(second.decrypt(encrypted)).toBe("");
  });

  it("does not contain the hardcoded scrypt fallback salt in connection-service.ts", () => {
    const sourcePath = path.resolve(import.meta.dirname, "connection-service.ts");
    const source = fs.readFileSync(sourcePath, "utf8");
    const forbiddenSalt = ["localbridge", "secure", "storage", "salt"].join("-");
    expect(source).not.toContain(forbiddenSalt);
    expect(source).not.toContain("scryptSync");
  });
});
