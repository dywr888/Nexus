export function requireE2eToken(envNames = ["NEXUS_E2E_TOKEN", "NEXUS_BRIDGE_TOKEN"]) {
  for (const name of envNames) {
    const val = process.env[name]?.trim();
    if (val) return val;
  }
  console.error(`Error: ${envNames[0]} environment variable is required.`);
  process.exit(1);
}

export function requireE2eTokenOrSkip(envNames = ["NEXUS_E2E_TOKEN", "NEXUS_BRIDGE_TOKEN"]) {
  for (const name of envNames) {
    const val = process.env[name]?.trim();
    if (val) return val;
  }
  console.log(`SKIP: ${envNames[0]} environment variable is not set.`);
  process.exit(0);
}

export function requirePublicMcpUrl(envName = "NEXUS_PUBLIC_MCP_URL") {
  const val = process.env[envName]?.trim();
  if (val) return val.replace(/\/+$/, "");
  console.log(`SKIP: ${envName} environment variable is not set.`);
  process.exit(0);
}
