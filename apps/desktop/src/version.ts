import pkg from "../package.json";

/** Single source of truth for the app version shown in the UI (apps/desktop/package.json). */
export const APP_VERSION: string = pkg.version;
