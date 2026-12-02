/* One-off: inject content.js then report, per <video>, the exact numbers the
   sniffer sees and whether it hid anything. Answers "why did it do nothing". */

import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const url = process.argv[2];
const HERE = path.dirname(fileURLToPath(import.meta.url));
const script = readFileSync(path.join(HERE, "..", "ReelKill Extension", "Resources", "content.js"), "utf8");

const browser = await chromium.launch();
const page = const IPAD_UA =
  "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const ctxOpts = { viewport: { width: 1024, height: 1366 } };
if (process.env.RK_UA === "ipad") ctxOpts.userAgent = IPAD_UA;
await (await browser.newContext(ctxOpts)).newPage();

if (process.env.RK_TRACE_CONSOLE) page.on("console", (m) => console.log("  [page] " + m.text()));

await page.addInitScript(script);
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(7000);

const out = await page.evaluate(() => {
  const vh = window.innerHeight;
  const rows = [...document.querySelectorAll("video")].map((v) => {
    const r = v.getBoundingClientRect();
    let card = v.parentElement, steps = 0, picked = null;
    while (card && card !== document.body) {
      const c = card.getBoundingClientRect();
      steps++;
      if (c.height >= vh * 0.7 && c.height / Math.max(c.width, 1) > 1.1) { picked = card; break; }
      card = card.parentElement;
    }
    return {
      box: Math.round(r.width) + "x" + Math.round(r.height),
      ratio: +(r.height / Math.max(r.width, 1)).toFixed(2),
      passes_h: r.height >= vh * 0.85,
      passes_r: r.height / Math.max(r.width, 1) >= 1.25,
      seen: !!v.getAttribute("data-rk-seen"),
      climbSteps: steps,
      cardFound: !!picked,
      cardBox: picked ? (() => { const c = picked.getBoundingClientRect(); return Math.round(c.width) + "x" + Math.round(c.height); })() : null,
      cardTag: picked ? picked.tagName.toLowerCase() : null,
      cardHidden: picked ? getComputedStyle(picked).display : null,
    };
  });
  return { vh, videos: rows, hiddenTotal: document.querySelectorAll("[data-rk-hidden]").length, bodyChildren: document.body ? document.body.children.length : 0 };
});

console.log(JSON.stringify(out, null, 2));
await browser.close();