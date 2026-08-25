import { parseCv } from "../src/lib/parsing/cv-parser";

const body = `Senior Backend Engineer, Northwind Systems — Jan 2018 to Present
- Rebuilt the payments ledger service in Go, cutting p99 latency from 840ms to 120ms.
- Led migration of 60 microservices to Kubernetes.

Backend Engineer, Halcyon Data — Jun 2014 to Dec 2017
- Built a streaming ETL pipeline in Python and Kafka processing 2TB per day.`;

const cases: [string, string][] = [
  ["WITHOUT any heading", body],
  ["WITH an EXPERIENCE heading", `EXPERIENCE\n\n${body}`],
  ["WITH a name line and heading", `Alex Morgan\nalex@example.com\n\nEXPERIENCE\n\n${body}`],
];

for (const [label, text] of cases) {
  const cv = parseCv(text, "probe.txt");
  console.log(label);
  console.log("  totalYears :", cv.totalYears);
  console.log("  roles      :", cv.roles.length);
  for (const role of cv.roles) {
    console.log(
      `      title="${role.title}" company="${role.company}" bullets=${role.bullets.length} start=${role.start ?? "?"} end=${role.end ?? "?"}`,
    );
  }
  console.log("  skills     :", cv.skills.slice(0, 8).map((s) => s.label).join(", ") || "(none)");
  console.log("");
}
