export function requireE2eToken(envNames = ["NEXUS_E2E_TOKEN", "NEXUS_BRIDGE_TOKEN"]) {
  for (const name of envNames) {
    const val = process.env[name]?.trim();
    if (val) return val;
  }
  console.error(`Error: ${envNames[0]} environment variable is required.`);
  process.exit(1);
}
