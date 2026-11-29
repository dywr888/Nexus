import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const tauriConfPath = path.join(rootDir, "apps", "desktop", "src-tauri", "tauri.conf.json");
const nsisDir = path.join(rootDir, "apps", "desktop", "src-tauri", "target", "release", "bundle", "nsis");

const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, "utf-8"));
const version = process.env.NEXUS_RELEASE_VERSION || tauriConf.version;
const baseUrl = (process.env.NEXUS_R2_BASE_URL || "https://pub-207ec818f386485fba5801236723f946.r2.dev").replace(/\/+$/, "");
const notes = process.env.NEXUS_RELEASE_NOTES || `Nexus Control Center v${version}`;

const installerName = `Nexus_${version}_x64-setup.exe`;
const sigPath = path.join(nsisDir, `${installerName}.sig`);
const exePath = path.join(nsisDir, installerName);

if (!fs.existsSync(exePath)) {
  console.error(`Missing installer: ${exePath}`);
  process.exit(1);
}
if (!fs.existsSync(sigPath)) {
  console.error(`Missing signature file: ${sigPath}`);
  console.error("Ensure TAURI_SIGNING_PRIVATE_KEY_PATH is set when running tauri build.");
  process.exit(1);
}

const signature = fs.readFileSync(sigPath, "utf-8").trim();
const manifest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  platforms: {
    "windows-x86_64": {
      signature,
      url: `${baseUrl}/${installerName}`,
    },
  },
};

const outPath = path.join(nsisDir, "latest.json");
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n", "utf-8");
console.log(`Generated updater manifest: ${outPath}`);
console.log(`Upload these 3 files to R2 bucket root (${baseUrl}):`);
console.log(`  1. ${outPath}`);
console.log(`  2. ${exePath}`);
console.log(`  3. ${sigPath}`);
