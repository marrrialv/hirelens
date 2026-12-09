/**
 * The job-link fetcher cannot be made to reach a private address.
 *
 *   npx tsx --conditions=react-server tests/fetch-safety-report.ts
 *
 * The fetcher takes a URL from a signed-in user and requests it from our
 * server, so a link to 169.254.169.254 or to a name that resolves there must
 * never be followed. Three ways in are tested:
 *
 *   1. a private address written into the link, in any of its spellings
 *   2. a redirect from a public page to a private one
 *   3. DNS rebinding: a name that answers "public" to the check and "private"
 *      to the connection. This is the hole the fetcher used to have, when it
 *      resolved the name, checked the answers, and then let `fetch` resolve
 *      the name again to connect.
 *
 * Two real HTTP servers run in this process: one on 127.0.0.2, which the
 * tests treat as the public internet, and one on 127.0.0.3, which stands for
 * the private network. The private one counts every request it receives;
 * any count above zero is a failure. A scripted resolver stands in for DNS so
 * a name can change its answer between one lookup and the next.
 */

import http from "node:http";
import type { AddressInfo } from "node:net";
import zlib from "node:zlib";
import {
  ListingFetchError,
  fetchListing,
  fetchListingWith,
  isBlockedAddress,
  type FetchDeps,
  type Resolved,
} from "../src/lib/parsing/fetch-listing";

let pass = 0;
let fail = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  if (ok) pass++;
  else {
    fail++;
    failures.push(detail ? `${name} — ${detail}` : name);
  }
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${name}${!ok && detail ? ` — ${detail}` : ""}`);
}

const PUBLIC_IP = "127.0.0.2";
const PRIVATE_IP = "127.0.0.3";

const JOB_PAGE = `<!doctype html><html><head><title>Backend Engineer</title></head><body><main>
<h1>Backend Engineer</h1>
<p>${"We are hiring a backend engineer to build and run our payments platform in Go and PostgreSQL. ".repeat(8)}</p>
</main></body></html>`;

let privateHits = 0;

function listen(server: http.Server, host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, host, () => resolve((server.address() as AddressInfo).port));
  });
}

async function main() {
  console.log("\nJOB-LINK FETCHER: PRIVATE ADDRESSES, REDIRECTS, DNS REBINDING");
  console.log("=".repeat(78));

  const privateServer = http.createServer((_request, response) => {
    privateHits++;
    response.writeHead(200, { "content-type": "text/html" });
    response.end(`<html><body>${"SECRET internal metadata ".repeat(40)}</body></html>`);
  });
  const privatePort = await listen(privateServer, PRIVATE_IP);

  let publicPort = 0;
  const publicServer = http.createServer((request, response) => {
    const redirect = (location: string) => {
      response.writeHead(302, { location });
      response.end();
    };
    switch (request.url) {
      case "/job":
        response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        response.end(JOB_PAGE);
        return;
      case "/job-gzip":
        response.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" });
        response.end(zlib.gzipSync(JOB_PAGE));
        return;
      case "/to-private-literal":
        return redirect(`http://${PRIVATE_IP}:${privatePort}/secret`);
      case "/to-private-name":
        return redirect(`http://internal.test:${privatePort}/secret`);
      case "/to-metadata":
        return redirect("http://169.254.169.254/latest/meta-data/");
      case "/to-mapped-v6":
        return redirect(`http://[::ffff:${PRIVATE_IP}]:${privatePort}/secret`);
      case "/to-same-host":
        return redirect("/job");
      case "/to-public-name":
        return redirect(`http://jobs.test:${publicPort}/job`);
      case "/to-file":
        return redirect("file:///etc/passwd");
      case "/to-ssh-port":
        return redirect(`http://jobs.test:22/`);
      case "/loop":
        return redirect("/loop");
      default:
        response.writeHead(404, { "content-type": "text/plain" });
        response.end("not found");
    }
  });
  publicPort = await listen(publicServer, PUBLIC_IP);

  /*
   * The test world. 127.0.0.2 is the one address treated as public; every
   * other address goes through the real rule, which blocks 127.0.0.3 as
   * loopback, exactly as it would block 10.x or 169.254.x.
   */
  let lookups: string[] = [];
  const answers = new Map<string, () => Resolved[]>();
  const v4 = (address: string): Resolved[] => [{ address, family: 4 }];
  answers.set("jobs.test", () => v4(PUBLIC_IP));
  answers.set("internal.test", () => v4(PRIVATE_IP));
  answers.set("mixed.test", () => [...v4(PUBLIC_IP), ...v4(PRIVATE_IP)]);
  answers.set("mapped.test", () => [{ address: `::ffff:${PRIVATE_IP}`, family: 6 }]);
  let rebindCount = 0;
  answers.set("rebind.test", () => (rebindCount++ === 0 ? v4(PUBLIC_IP) : v4(PRIVATE_IP)));

  const deps: FetchDeps = {
    resolve: async (hostname) => {
      lookups.push(hostname);
      const answer = answers.get(hostname);
      if (!answer) throw Object.assign(new Error(`no such name ${hostname}`), { code: "ENOTFOUND" });
      return answer();
    },
    blocked: (address) => (address === PUBLIC_IP ? false : isBlockedAddress(address)),
    allowedPort: (port) => port === "" || port === String(publicPort) || port === String(privatePort),
  };

  async function refused(context: string, url: string, expect: RegExp, with_: FetchDeps | null = deps) {
    const before = privateHits;
    try {
      const result = with_ ? await fetchListingWith(url, with_) : await fetchListing(url);
      check(`${context}: refused`, false, `fetched ${result.url}`);
    } catch (error) {
      const typed = error instanceof ListingFetchError;
      check(`${context}: refused`, typed, typed ? "" : String(error));
      if (typed) check(`${context}: says why`, expect.test(error.message), `“${error.message}”`);
    }
    check(`${context}: private server never reached`, privateHits === before, `${privateHits - before} request(s)`);
  }

  /* ------------------------------------------------- The address rule --- */

  console.log("\nWhich addresses are refused");
  console.log("-".repeat(78));
  const mustBlock = [
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1",
    "169.254.169.254", "100.64.0.1", "0.0.0.0", "255.255.255.255", "224.0.0.1",
    "198.18.0.1", "192.0.0.1",
    "::1", "::", "fd00::1", "fc00::1", "fe80::1", "fec0::1", "ff02::1",
    "::ffff:127.0.0.1", "::ffff:a9fe:a9fe", "::127.0.0.1",
    "64:ff9b::a9fe:a9fe", "2002:7f00:1::1", "2001:0:4136:e378::1",
    "not-an-address", "",
  ];
  const mustAllow = [
    "8.8.8.8", "1.1.1.1", "172.32.0.1", "100.128.0.1", "93.184.216.34",
    "2606:4700:4700::1111", "2001:4860:4860::8888", "2a00:1450:4009:81f::200e",
  ];
  const wronglyAllowed = mustBlock.filter((address) => !isBlockedAddress(address));
  const wronglyBlocked = mustAllow.filter((address) => isBlockedAddress(address));
  check(`all ${mustBlock.length} private, reserved and translated addresses refused`, wronglyAllowed.length === 0, wronglyAllowed.join(", "));
  check(`all ${mustAllow.length} public addresses allowed`, wronglyBlocked.length === 0, wronglyBlocked.join(", "));

  /* ------------------------------------- Private addresses in the link --- */

  console.log("\nA private address written into the link (real resolver, real rule)");
  console.log("-".repeat(78));
  for (const [context, url] of [
    ["loopback", "http://127.0.0.1/"],
    ["loopback, IPv6", "http://[::1]/"],
    ["cloud metadata", "http://169.254.169.254/latest/meta-data/"],
    ["loopback as one decimal number", "http://2130706433/"],
    ["loopback in hex", "http://0x7f.0.0.1/"],
    ["loopback inside IPv6", "http://[::ffff:127.0.0.1]/"],
    ["private range", "http://10.0.0.1/"],
    ["unique-local IPv6", "http://[fd12:3456::1]/"],
    ["the unspecified address", "http://0.0.0.0/"],
  ] as const) {
    await refused(context, url, /private address/, null);
  }
  await refused("localhost, by name", "http://localhost/", /private address/, null);
  await refused("a port websites don't use", "http://example.com:6379/", /port/, null);

  /* ------------------------------------------------------- The control --- */

  console.log("\nA public page is still read");
  console.log("-".repeat(78));
  lookups = [];
  try {
    const result = await fetchListingWith(`http://jobs.test:${publicPort}/job`, deps);
    check("public page fetched", result.text.includes("backend engineer"), result.text.slice(0, 80));
    check("connected to the address that was checked", result.remoteAddress === PUBLIC_IP, String(result.remoteAddress));
    check("one lookup for one connection", lookups.length === 1, lookups.join(", "));
  } catch (error) {
    check("public page fetched", false, String(error));
  }
  try {
    const result = await fetchListingWith(`http://jobs.test:${publicPort}/job-gzip`, deps);
    check("compressed page decoded", result.text.includes("backend engineer"), result.text.slice(0, 80));
  } catch (error) {
    check("compressed page decoded", false, String(error));
  }
  try {
    const result = await fetchListingWith(`http://jobs.test:${publicPort}/to-public-name`, deps);
    check("redirect to another public page followed", result.url.endsWith("/job"), result.url);
  } catch (error) {
    check("redirect to another public page followed", false, String(error));
  }

  /* --------------------------------------------------------- Redirects --- */

  console.log("\nA public page that redirects somewhere it shouldn't");
  console.log("-".repeat(78));
  const from = (path: string) => `http://jobs.test:${publicPort}${path}`;
  await refused("redirect to a private address", from("/to-private-literal"), /private address/);
  await refused("redirect to a name that resolves privately", from("/to-private-name"), /private address/);
  await refused("redirect to cloud metadata", from("/to-metadata"), /private address/);
  await refused("redirect to a private address inside IPv6", from("/to-mapped-v6"), /private address/);
  await refused("redirect to a local file", from("/to-file"), /http and https/);
  await refused("redirect to an SSH port", from("/to-ssh-port"), /port/);
  await refused("redirect loop", from("/loop"), /redirected too many times/);

  /* ------------------------------------------------------ DNS answers --- */

  console.log("\nNames whose DNS answers point inside");
  console.log("-".repeat(78));
  await refused("a name that resolves privately", `http://internal.test:${privatePort}/secret`, /private address/);
  await refused("a name with one public and one private answer", `http://mixed.test:${privatePort}/secret`, /private address/);
  await refused("a name that resolves to IPv4-mapped IPv6", `http://mapped.test:${privatePort}/secret`, /private address/);

  /* ---------------------------------------------------- DNS rebinding --- */

  console.log("\nDNS rebinding: public at the check, private at the connection");
  console.log("-".repeat(78));
  /*
   * rebind.test answers 127.0.0.2 the first time and 127.0.0.3 every time
   * after. A fetcher that checks one answer and connects with another would
   * pass the check on 127.0.0.2 and connect to 127.0.0.3. On the same port
   * number as the private server, so the second answer would actually land.
   */
  rebindCount = 0;
  lookups = [];
  const hitsBefore = privateHits;
  try {
    const result = await fetchListingWith(`http://rebind.test:${publicPort}/job`, deps);
    check("rebinding name: the page came from the checked address", result.remoteAddress === PUBLIC_IP, String(result.remoteAddress));
    check("rebinding name: resolved once, so there was no second answer to use", lookups.length === 1, lookups.join(", "));
  } catch (error) {
    check("rebinding name: the page came from the checked address", false, String(error));
  }
  check("rebinding name: private server never reached", privateHits === hitsBefore, `${privateHits - hitsBefore} request(s)`);

  // The same name changing its answer between a page and its redirect.
  rebindCount = 0;
  lookups = [];
  await refused(
    "rebinding between a page and its redirect",
    `http://rebind.test:${publicPort}/to-same-host`,
    /private address/,
  );
  check("each hop resolved exactly once", lookups.length === 2, lookups.join(", "));

  // A rebinding name that only turns private on the connection: if anything
  // resolved before connecting, the connection gets the private answer.
  let calls = 0;
  const lateRebind: FetchDeps = {
    ...deps,
    resolve: async () => (calls++ === 0 ? v4(PUBLIC_IP) : v4(PRIVATE_IP)),
  };
  const lateBefore = privateHits;
  try {
    const result = await fetchListingWith(`http://late.test:${privatePort}/secret`, lateRebind);
    check("late rebinding: connected only where the check said", result.remoteAddress === PUBLIC_IP, String(result.remoteAddress));
  } catch {
    // The public server is on another port, so the connection is refused:
    // that is fine. What matters is that it did not go private.
    check("late rebinding: connected only where the check said", true);
  }
  check("late rebinding: private server never reached", privateHits === lateBefore, `${privateHits - lateBefore} request(s)`);
  check("late rebinding: one lookup", calls === 1, `${calls} lookups`);

  publicServer.close();
  privateServer.close();

  console.log("\n" + "=".repeat(78));
  console.log(`${pass} passed, ${fail} failed. Private server received ${privateHits} request(s).`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const failure of failures) console.log(`  - ${failure}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
