/* One-off: inject content.js then report, per <video>, the exact numbers the
   sniffer sees and whether it hid anything. Answers "why did it do nothing".

   RK_UA=ipad to use an iPad Safari user agent (what the real app will see). */

import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const url = process.argv[2];
if (!url) { console.error("usage: node test/trace-probe.mjs <url>"); process.exit(2); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const script = readFileSync(path.join(HERE, "..", "ReelKill Extension", "Resources", "content.js"), "utf8");

const IPAD_UA =
  "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const browser = await chromium.launch();
const ctxOpts = { viewport: { width: 1024, height: 1366 } };
if (process.env.RK_UA === "ipad") ctxOpts.userAgent = IPAD_UA;
const page = await (await browser.newContext(ctxOpts)).newPage();

if (process.env.RK_TRACE_CONSOLE) page.on("console", (m) => console.log("  [page] " + m.text()));

await page.addInitScript(script);
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(Number(process.env.RK_WAIT || 7000));

const out = await page.evaluate(() => {
  const vh = window.innerHeight;
  const vw = window.innerWidth;

  /* replay the sniffer's own climb so we can print why it did or did not match */
  const climb = (v) => {
    let t = v.parentElement, steps = 0, picked = null, reason = "no ancestor matched";
    while (t && t !== document.body && steps++ < 40) {
      const r = t.getBoundingClientRect();
      const okH = r.height >= vh * 0.85 && r.height <= vh * 3;
      const okR = r.height / Math.max(r.width, 1) >= 1.2;
      const okW = r.width >= vw * 0.5;
      if (okH && okR && okW) { picked = t; break; }
      if (steps === 1) reason = "parent=" + Math.round(r.width) + "x" + Math.round(r.height) +
        " h:" + okH + " ratio:" + okR + " w:" + okW;
      t = t.parentElement;
    }
    return { steps, picked, reason };
  };

  const rows = [...document.querySelectorAll("video")].map((v) => {
    const r = v.getBoundingClientRect();
    const c = climb(v);
    return {
      videoBox: Math.round(r.width) + "x" + Math.round(r.height),
      seen: !!v.getAttribute("data-rk-seen"),
      climb: c.reason,
      pickedTag: c.picked ? c.picked.tagName.toLowerCase() : null,
      pickedBox: c.picked ? (() => { const b = c.picked.getBoundingClientRect(); return Math.round(b.width) + "x" + Math.round(b.height); })() : null,
      pickedHidden: c.picked ? getComputedStyle(c.picked).display : null,
    };
  });

  return {
    vh, vw,
    title: document.title.slice(0, 60),
    scriptPresent: typeof window.__RK_SELECTORS !== "undefined",
    alive: !!window.__RK_ALIVE,
    rkKeys: Object.keys(window).filter((k) => k.indexOf("__RK") === 0),
    runs: window.__RK_RUNS || 0,
    err: window.__RK_ERR || null,
    path: location.pathname,
    videos: rows,
    hiddenTotal: document.querySelectorAll("[data-rk-hidden]").length,
    hiddenSample: [...document.querySelectorAll("[data-rk-hidden]")].slice(0, 4).map((el) => {
      const b = el.getBoundingClientRect();
      return el.tagName.toLowerCase() + " " + Math.round(b.width) + "x" + Math.round(b.height);
    }),
  };
});

console.log(JSON.stringify(out, null, 2));
await browser.close();