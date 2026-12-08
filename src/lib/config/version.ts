import "server-only";
import { version } from "../../../package.json";

/**
 * What the Settings footer prints. iOS shows `Version <short> (<build>)` plus a ` · review` suffix
 * on review builds (`UserSettingsView.swift:289-300`); the web has no build number and one
 * environment, so it prints the version alone. Read from the real `package.json` so it can't drift.
 */
export const APP_VERSION: string = version;
