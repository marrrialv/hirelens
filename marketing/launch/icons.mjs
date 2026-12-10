/* Pulls the few lucide icons the film draws (the app's own icon set) into icons.js. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)); const DIR = path.join(HERE, "../../node_modules/lucide-react/dist/esm/icons");
const NAMES = ["file-text","scan-search","pen-line","message-square-text","briefcase","house","network","square-arrow-right-enter","handshake","settings","calendar","target","list-checks","mic","mouse-pointer-2","sliders-horizontal","layers","chevron-down","check","x","mail","trash-2","arrow-up-right","folder","bell","search","list-ordered","message-circle-heart"];
const out = {};
for (const n of NAMES) { const f = path.join(DIR, n + ".js"); if (!fs.existsSync(f)) { console.log("missing", n); continue; }
  let src = fs.readFileSync(f, "utf8"); if (/export \{ default \} from/.test(src)) src = fs.readFileSync(path.join(DIR, src.match(/from '\.\/(.+?)'/)[1]), "utf8");
  const m = src.match(/const __iconNode = (\[[\s\S]*?\]);\s*\nconst/) || src.match(/__iconNode = (\[[\s\S]*?\]);/) || src.match(/createLucideIcon\("[^"]+", (\[[\s\S]*?\])\)/);
  if (!m) { console.log("unparsed", n); continue; }
  const node = Function("return " + m[1])(); out[n] = node.map(([t, a]) => `<${t} ${Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join(""); }
fs.writeFileSync(path.join(HERE, "icons.js"), "window.ICONS=" + JSON.stringify(out) + ";\n"); console.log(Object.keys(out).length, "icons");
