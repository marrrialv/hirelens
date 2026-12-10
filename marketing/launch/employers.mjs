/* The landing page's floating employer tiles, for the film's opening → employers.js.
 *
 *   node marketing/launch/employers.mjs
 *
 * The list, the order and the sizes are read from hero-playful.tsx, and the marks from the
 * same two packages the page uses, so the film shows what the page shows. */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
const require = createRequire(path.join(ROOT, "package.json"));
const set = JSON.parse(fs.readFileSync(path.join(ROOT, "node_modules/@iconify-json/logos/icons.json"), "utf8"));
const simple = require("simple-icons");
const src = fs.readFileSync(path.join(ROOT, "src/components/marketing/hero-playful.tsx"), "utf8");
const list = [...src.matchAll(/\{ icon: ("([^"]+)"|\w+), label: "([^"]+)", className: "([^"]+)", size: "(\w+)" \}/g)];
if (list.length !== 10) throw new Error(`Expected the landing page's ten tiles, found ${list.length}. Has hero-playful.tsx changed?`);

/* Several marks define gradients called "a" and "b"; side by side, the first one wins for all. */
const ns = (body, k) => [...body.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]).reduce((b, id) => b.replaceAll(`id="${id}"`, `id="${id}-${k}"`).replaceAll(`url(#${id})`, `url(#${id}-${k})`).replaceAll(`href="#${id}"`, `href="#${id}-${k}"`), body);
const out = list.map(([, raw, name, label, cls, size]) => {
  let svg;
  if (name) {
    const i = set.icons[name]; if (!i) throw new Error(`No mark called ${name}`);
    svg = `<svg viewBox="${i.left ?? 0} ${i.top ?? 0} ${i.width ?? set.width} ${i.height ?? set.height}" style="width:50%;height:50%">${ns(i.body, name)}</svg>`;
  } else {
    const i = simple[raw]; if (!i) throw new Error(`No mark called ${raw}`);
    svg = `<svg viewBox="0 0 24 24" style="width:50%;height:50%" fill="#${i.hex}"><path d="${i.path}"/></svg>`;
  }
  return { label, size, side: cls.startsWith("left") ? "left" : "right", svg };
});
fs.writeFileSync(path.join(HERE, "employers.js"), "window.EMPLOYERS=" + JSON.stringify(out) + ";\n");
console.log(out.map((o) => `${o.label} (${o.size}, ${o.side})`).join(", "));
const note = src.match(/Companies people apply to with HireLens\. They are not our customers or partners\./);
console.log(note ? "note: as on the page" : "NOTE CHANGED ON THE PAGE");
