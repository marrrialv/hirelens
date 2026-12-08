import fs from "node:fs";

/**
 * Read KEY=VALUE lines into process.env without printing any of them.
 *
 * Used for .env.eval.local — a file git ignores and the app never reads, so
 * the dev server cannot start making paid calls by accident.
 */
export function loadEnv(file: string) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}
