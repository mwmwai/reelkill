/* Runs the REAL ReelKill Extension/Resources/content.js against live sites and reports
   which selectors actually matched. This is the only test that tells us if the blocker works.

   Usage: node test/live-probe.mjs [url ...]

   Sites change their markup. When a group reports 0 matches on every site, the
   selector for it in content.js is dead and needs a rewrite. */

import { chromium, devices } from "playwright";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_JS = path.join(HERE, "..", "ReelKill Extension", "Resources", "content.js");
const script = readFileSync(CONTENT_JS, "utf8");

const IPAD_UA =
  "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const DEFAULT_TARGETS = [
  "https://www.youtube.com/",
  "https://m.youtube.com/",
  "https://www.tiktok.com/foryou",
  "https://www.instagram.com/",
  "https://x.com/home",
  "https://www.reddit.com/",
  "https://www.facebook.com/",
];

const targets = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_TARGETS;

const browser = await chromium.launch();
const ctx = await browser.newContext({
  userAgent: IPAD_UA,
  viewport: { width: 1024, height: 1366 },
  locale: "en-US",
});

let failures = 0;

for (const url of targets) {
  const page = await ctx.newPage();
  let report;
  try {
    await page.addInitScript(script);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(Number(process.env.RK_WAIT || 9000));

    report = await page.evaluate(() => {
      const out = { groups: {}, hidden: 0, blocked: false, title: document.title || "" };
      out.blocked = document.documentElement.hasAttribute("rk-blocked");
      out.hidden = document.querySelectorAll("[data-rk-hidden]").length;
      const S = (window.__RK_SELECTORS || {});
      for (const k of Object.keys(S)) {
        out.groups[k] = S[k].map((sel) => ({
          sel,
          n: document.querySelectorAll(sel).length,
        })).filter((r) => r.n > 0);
      }
      out.sample = Array.from(document.querySelectorAll("[data-rk-hidden]")).slice(0, 5).map((el) => {
        const r = el.getBoundingClientRect();
        return (el.tagName.toLowerCase()) + " " + Math.round(r.width) + "x" + Math.round(r.height) + (el.id ? "#" + el.id : "");
      });
      return out;
    });
  } catch (e) {
    report = { error: String(e).split("\n")[0] };
  }

  console.log("\n=== " + url + " ===");
  if (report.error) {
    console.log("  LOAD FAILED: " + report.error);
    failures++;
  } else {
    console.log("  title: " + report.title.slice(0, 70));
    console.log("  page replaced by block page: " + report.blocked);
    console.log("  elements hidden: " + report.hidden);
    for (const k of Object.keys(report.groups)) {
      const hits = report.groups[k];
      const tag = hits.length ? "HIT " : "miss";
      console.log("  [" + tag + "] " + k);
      for (const h of hits) console.log("         " + h.n + "x  " + h.sel);
    }
    if (report.sample.length) console.log("  hidden samples: " + report.sample.join(" | "));
    if (report.hidden === 0 && !report.blocked) {
      console.log("  !! NOTHING HIDDEN on this page");
      failures++;
    }
  }
  await page.close();
}

await browser.close();
console.log("\n" + (failures ? failures + " target(s) need attention" : "every target hid something or was blocked"));
process.exit(failures ? 1 : 0);