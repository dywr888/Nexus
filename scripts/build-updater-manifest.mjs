// Merge per-platform updater artifacts into one Tauri 2 latest.json.
// Usage: node scripts/build-updater-manifest.mjs <collected-dir> <out-file>
// Env: NEXUS_RELEASE_VERSION (required), NEXUS_UPDATE_BASE_URL (public base incl. version folder),
//      NEXUS_RELEASE_NOTES (optional)
import fs from "node:fs";
import path from "node:path";

const [, , dir, outFile] = process.argv;
const version = process.env.NEXUS_RELEASE_VERSION;
const base = (process.env.NEXUS_UPDATE_BASE_URL || "").replace(/\/+$/, "");
if (!dir || !outFile || !version || !base) {
  console.error("usage: NEXUS_RELEASE_VERSION=x NEXUS_UPDATE_BASE_URL=url node build-updater-manifest.mjs <dir> <out>");
  process.exit(1);
}

// platform key -> updater payload file name produced by the release workflow
const expected = {
  "windows-x86_64": `Nexus_${version}_x64-setup.exe`,
  "darwin-aarch64": `Nexus_${version}_aarch64.app.tar.gz`,
  "darwin-x86_64": `Nexus_${version}_x64.app.tar.gz`,
  "linux-x86_64": `Nexus_${version}_amd64.AppImage`,
};

const platforms = {};
const missing = [];
for (const [key, file] of Object.entries(expected)) {
  const payload = path.join(dir, file);
  const sig = `${payload}.sig`;
  if (!fs.existsSync(payload) || !fs.existsSync(sig)) {
    missing.push(`${key}: ${file}${fs.existsSync(payload) ? " (no .sig)" : ""}`);
    continue;
  }
  platforms[key] = {
    signature: fs.readFileSync(sig, "utf-8").trim(),
    url: `${base}/${encodeURIComponent(file)}`,
  };
}
if (missing.length) {
  console.error("Missing updater artifacts:\n  " + missing.join("\n  "));
  process.exit(1);
}

const manifest = {
  version,
  notes: process.env.NEXUS_RELEASE_NOTES || `Nexus v${version}`,
  pub_date: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  platforms,
};
fs.writeFileSync(outFile, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Wrote ${outFile} for ${Object.keys(platforms).join(", ")}`);
