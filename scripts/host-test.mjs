/* Exercises tenantSlugFromHost against the hosts this app actually sees.
   Run with: node --experimental-strip-types scripts/host-test.mjs */
import { tenantSlugFromHost } from "../src/lib/tenant-host.ts";

const ROOT = "waybill.app";
const cases = [
  // the point of the feature
  ["alfalah.waybill.app",                 "alfalah"],
  ["bawa-transport.waybill.app",          "bawa-transport"],
  ["ALFALAH.WAYBILL.APP",                 "alfalah"],
  ["alfalah.waybill.app:443",             "alfalah"],
  // must keep working — these are how the app is reached today
  ["localhost:3200",                       null],
  ["127.0.0.1:3200",                       null],
  ["waybill-truck-fleet.vercel.app",       null],
  ["waybill-truck-fleet-k63t6.vercel.app", null],
  ["waybill.app",                          null],
  ["www.waybill.app",                      null],
  // reserved names are not companies
  ["admin.waybill.app",                    null],
  ["api.waybill.app",                      null],
  ["app.waybill.app",                      null],
  // malformed or hostile
  ["",                                     null],
  [null,                                   null],
  ["a.b.waybill.app",                      null],
  [".waybill.app",                         null],
  ["-bad.waybill.app",                     null],
  ["bad-.waybill.app",                     null],
  ["UPPER_SCORE.waybill.app",              null],
  ["evil.com",                             null],
  ["alfalah.waybill.app.evil.com",         null],
  ["alfalah.notwaybill.app",               null],
  // proxy quirks
  ["alfalah.waybill.app, 10.0.0.1",        "alfalah"],
  ["  alfalah.waybill.app  ",              "alfalah"],
];

let pass = 0, fail = 0;
for (const [input, expected] of cases) {
  const got = tenantSlugFromHost(input, ROOT);
  const ok = got === expected;
  if (ok) pass++; else fail++;
  if (!ok) console.log(`  FAIL  ${JSON.stringify(input)}  expected ${JSON.stringify(expected)}  got ${JSON.stringify(got)}`);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
