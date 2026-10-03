#!/usr/bin/env node
/**
 * Point the browser extension at a deployment.
 *
 *   node scripts/stamp-extension.mjs https://hirelens.example
 *
 * The extension's origin lives in two places that have to agree —
 * `extension/config.js` (what it fetches) and `extension/manifest.json` (what
 * the browser lets it fetch). Editing one without the other produces a failure
 * that looks like a network error. This writes both from one argument and
 * refuses anything that is not an https origin, because a production
 * extension talking to http is a token in the clear.
 *
 * Run it, review the diff, then load the extension unpacked or zip it for
 * the store. The default checked in is the dev server.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const configPath = path.join(root, "extension", "config.js");
const manifestPath = path.join(root, "extension", "manifest.json");

const arg = process.argv[2];
if (!arg) {
  console.error("usage: node scripts/stamp-extension.mjs <https-origin>");
  process.exit(2);
}

let origin;
try {
  const url = new URL(arg);
  if (url.pathname !== "/" || url.search || url.hash) throw new Error("an origin has no path");
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !local) throw new Error("a production origin must be https");
  origin = url.origin;
} catch (error) {
  console.error(`refused: ${arg} — ${error.message}`);
  process.exit(2);
}

const config = fs.readFileSync(configPath, "utf8");
const stampedConfig = config.replace(
  /export const HIRELENS_ORIGIN = "[^"]*";/,
  `export const HIRELENS_ORIGIN = "${origin}";`,
);
if (stampedConfig === config && !config.includes(`"${origin}"`)) {
  console.error("could not find HIRELENS_ORIGIN in extension/config.js");
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
manifest.host_permissions = [`${origin}/*`];

fs.writeFileSync(configPath, stampedConfig);
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`extension now points at ${origin}`);
console.log("  extension/config.js       HIRELENS_ORIGIN");
console.log("  extension/manifest.json   host_permissions");
