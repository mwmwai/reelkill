/* Dumps text/href/class of candidate containers so selectors can be written from
   the real DOM instead of guessed.
   Usage: node test/structure-probe.mjs <url> */

import { chromium } from "playwright";

const url = process.argv[2];
const selectors = process.argv.slice(3);

const IPAD_UA =
  "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const DEFAULTS = [
  "ytm-pivot-bar-item-renderer", "ytm-rich-section-renderer", "ytm-rich-grid-renderer",
  "[aria-label]", "a[href]",
];

const browser = await chromium.launch();
const page = await (await browser.newContext({ userAgent: IPAD_UA, viewport: { width: 1024, height: 1366 } })).newPage();

await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(7000);

const out = await page.evaluate((sels) => {
  const seen = new Set();
  const rows = [];
  for (const sel of sels) {
    document.querySelectorAll(sel).forEach((el, i) => {
      if (el.closest("[aria-label]") && sel !== "[aria-label]") { /* still record */ }
      const key = el.tagName + ":" + i + ":" + (el.getAttribute("aria-label") || "");
      if (seen.has(key)) return;
      seen.add(key);
      const txt = (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60);
      const href = el.getAttribute("href") || "";
      const cls = (el.className || "").toString().slice(0, 60);
      const r = el.getBoundingClientRect();
      rows.push({
        sel, tag: el.tagName.toLowerCase(), i,
        aria: el.getAttribute("aria-label") || null,
        text: txt || null, href: href || null, class: cls || null,
        box: Math.round(r.width) + "x" + Math.round(r.height),
        kids: el.children.length,
      });
    });
  }
  return rows.slice(0, 120);
}, selectors.length ? selectors : DEFAULTS);

console.log(JSON.stringify(out, null, 2));
await browser.close();