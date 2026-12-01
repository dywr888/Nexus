import pkg from "../package.json" with { type: "json" };

/** Single source of truth for the server version (apps/server/package.json). */
export const SERVER_VERSION: string = pkg.version;
