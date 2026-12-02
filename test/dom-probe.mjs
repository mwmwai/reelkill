/* Dumps what a page ACTUALLY contains so dead selectors can be rewritten.
   Usage: node test/dom-probe.mjs <url> */

import { chromium } from "playwright";

const url = process.argv[2];
if (!url) { console.error("usage: node test/dom-probe.mjs <url>"); process.exit(2); }

const IPAD_UA =
  "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const browser = await chromium.launch();
const page = await (await browser.newContext({ userAgent: IPAD_UA, viewport: { width: 1024, height: 1366 } })).newPage();

await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(7000);

const out = await page.evaluate(() => {
  const r = { title: document.title, url: location.href, tagCounts: {}, ariaLabels: [], shortsLinks: 0, reelsLinks: 0, videos: [], customEls: [] };
  r.tagCounts = [...document.querySelectorAll("*")].reduce((a, e) => {
    const t = e.tagName.toLowerCase();
    if (t.includes("-")) a[t] = (a[t] || 0) + 1;
    return a;
  }, {});
  r.ariaLabels = [...document.querySelectorAll("[aria-label]")]
    .map((e) => e.getAttribute("aria-label"))
    .filter((s) => /short|reel|explore|discover|for you|foryou|story|stories|trending|suggested/i.test(s))
    .slice(0, 40);
  r.shortsLinks = document.querySelectorAll('a[href*="/shorts"]').length;
  r.reelsLinks = document.querySelectorAll('a[href*="/reel"]').length;
  r.videos = [...document.querySelectorAll("video")].map((v) => {
    const b = v.getBoundingClientRect();
    return Math.round(b.width) + "x" + Math.round(b.height) + " ratio=" + (b.height / b.width).toFixed(2);
  });
  r.customEls = Object.keys(r.tagCounts).filter((t) => r.tagCounts[t] > 0).slice(0, 60);
  return r;
});

console.log(JSON.stringify(out, null, 2));
await browser.close();