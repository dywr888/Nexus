import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Host requirements for tests that drive the real OS. A test that needs one of these is
 * skipped (not failed) when the host lacks it; the reason is in its name via `needs()`.
 * Run the full set on a Windows machine with Edge or Chrome and Node 24 before a release.
 */
export const IS_WINDOWS = process.platform === "win32";
export const NODE_MAJOR = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
/** package.json engines.node is ">=24". */
export const HAS_SUPPORTED_NODE = NODE_MAJOR >= 24;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const RESOURCES = path.join(ROOT, "apps/desktop/src-tauri/resources");

function firstExisting(paths: Array<string | undefined>): string | undefined {
  return paths.find((p) => !!p && fs.existsSync(p));
}

/** Same lookup order as BrowserAutomationService.findBrowserExecutable. */
export const CHROMIUM_PATH = firstExisting([
  process.env.CHROME_PATH,
  process.env.EDGE_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
]);
export const HAS_CHROMIUM = CHROMIUM_PATH !== undefined;

/** Bundled desktop resources produced by the desktop packaging step. */
export const HAS_BUNDLED_RUNTIME = ["runtime/node.exe", "server/index.js", "runner/index.js"].every((p) =>
  fs.existsSync(path.join(RESOURCES, p))
);
export const HAS_BUNDLED_LSP = fs.existsSync(
  path.join(RESOURCES, "lsp/node_modules/typescript-language-server/lib/cli.mjs")
);

/** Set NEXUS_RELEASE_CHECKS=1 to make packaging checks fail instead of skip when resources are missing. */
export const RELEASE_CHECKS = process.env.NEXUS_RELEASE_CHECKS === "1";

/** Suffix for a test name that says what the test needs, so a skip is self-explanatory. */
export function needs(...what: string[]): string {
  return ` [needs: ${what.join(", ")}]`;
}

/** Port discovery uses netstat.exe on Windows and `ss` elsewhere. */
export const HAS_PORT_TOOL =
  IS_WINDOWS || (() => {
    try {
      return spawnSync("ss", ["-V"]).status === 0;
    } catch {
      return false;
    }
  })();
