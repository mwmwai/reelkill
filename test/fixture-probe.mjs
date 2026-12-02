/* Deterministic regression test for the blocker, built from fixtures that mirror
   the measured live DOM. Real sites are unusable in headless Chromium (autoplay
   blocked -> 0x0 videos, login walls, React node churn), so this is where the
   logic gets pinned.

   Run: node test/fixture-probe.mjs */

import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import http from "node:http";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const script = readFileSync(path.join(HERE, "..", "ReelKill Extension", "Resources", "content.js"), "utf8");

/* --- fixtures ---------------------------------------------------------- */

const VIDEO_CARD = (h) => `
  <div id="feed-scroller" style="height:100vh;overflow-y:auto">
    <div class="card" id="card-1" style="height:${h}px;width:90vw;position:relative;display:flex">
      <video playsinline style="position:absolute;inset:0;width:100%;height:100%"></video>
    </div>
    <div class="card" id="card-2" style="height:${h}px;width:90vw;position:relative;display:flex">
      <video playsinline style="position:absolute;inset:0;width:100%;height:100%"></video>
    </div>
  </div>`;

const PAGES = {
  /* instagram.com shape: stories tray by aria-label, reels band, posts, nav links */
  "instagram.com.html": `
    <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;font:14px system-ui;background:#000;color:#fff}
    #stories{display:flex;gap:10px;padding:12px}
    .ring{width:56px;height:56px;border-radius:50%;background:linear-gradient(45deg,#f9ce34,#ee2a7b)}
    nav{display:flex;justify-content:space-around;padding:10px;border-top:1px solid #333}
    </style></head><body>
    <div id="stories" aria-label="Stories"><div class="ring"></div><div class="ring"></div></div>
    <div id="posts"><b>Posts</b> normal content that must survive</div>
    <nav>
      <a href="/">Home</a><a href="/explore/">Explore</a>
      <a href="/reels/">Reels</a><a href="/profile/">Profile</a>
    </nav>
    </body></html>`,

  /* instagram.com/reels/ — replaced wholesale by the block page */
  "instagram.com-reels.html": `
    <!doctype html><html><head><title>Reels</title></head><body>
    <div id="reels-viewer"><video></video></div>
    </body></html>`,

  /* instagram.com/explore/ — replaced wholesale by the block page */
  "instagram.com-explore.html": `
    <!doctype html><html><head><title>Explore</title></head><body>
    <div id="explore-grid">grid of suggested posts</div>
    </body></html>`,

  /* tiktok.com/foryou shape: full-height portrait card in a vertical scroller */
  "tiktok.com-foryou.html": `
    <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;background:#000;color:#fff}
    .card{position:relative;display:flex;margin:0 auto;background:#111}
    .card video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    </style></head><body>${VIDEO_CARD(1200)}</body></html>`,

  /* m.youtube.com shape, measured live via test/dom-probe.mjs: the Shorts tab is
     <ytm-pivot-bar-item-renderer>Shorts</ytm-pivot-bar-item-renderer> with NO href
     and NO aria-label. CSS selectors cannot reach it; only text matching can. */
  "youtube-m-shorts.html": `
    <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;background:#000;color:#fff}
    .pivot{display:flex;justify-content:space-around}
    ytm-pivot-bar-item-renderer{height:56px;line-height:56px;text-align:center;flex:1}
    .feed{padding:16px;color:#aaa}
    </style></head><body>
    <div class="pivot">
      <ytm-pivot-bar-item-renderer id="tab-home">Home</ytm-pivot-bar-item-renderer>
      <ytm-pivot-bar-item-renderer id="tab-shorts">Shorts</ytm-pivot-bar-item-renderer>
      <ytm-pivot-bar-item-renderer id="tab-you">You</ytm-pivot-bar-item-renderer>
    </div>
    <div class="feed" id="feed">regular videos must survive</div>
    </body></html>`,

  /* youtube watch shape: a LANDSCAPE player. Must never be hidden. */
  "youtube-watch.html": `
    <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;background:#000;color:#fff}
    #player-wrap{width:100%;position:relative}
    #player-wrap video{width:100%;aspect-ratio:16/9;display:block}
    </style></head><body>
    <div id="player-wrap"><video controls></video></div>
    <ytd-watch-next-secondary-results-renderer id="up-next">Up next — suggested must be hidden, the player must survive</ytd-watch-next-secondary-results-renderer>
    </body></html>`,

  /* a long article with an embedded portrait clip: must NOT collapse the article */
  "article-embed.html": `
    <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;font:16px Georgia,serif;background:#fff;color:#111}
    article{max-width:640px;margin:0 auto;padding:24px}
    .clip{width:100%;position:relative}
    .clip video{width:100%;aspect-ratio:9/16;display:block;background:#333}
    </style></head><body><article><h1>Long read</h1>
    <p>Lorem ipsum paragraph one, plenty of text.</p>
    <div class="clip"><video></video></div>
    <p>${"More text. ".repeat(400)}</p>
    </article></body></html>`,
};

/* --- checks ------------------------------------------------------------ */

const CASES = [
  {
    file: "instagram.com.html", name: "instagram home: reels + explore nav hidden, posts survive",
    expectHidden: ["#stories", "a[href='/reels/']", "a[href='/explore/']"],
    expectVisible: ["#posts", "a[href='/']"],
  },
  {
    file: "/reels/", name: "instagram /reels/ page replaced by block page",
    expectHidden: [],
    expectVisible: [],
    expectBlocked: true,
    expectGone: ["#reels-viewer"],
  },
  {
    file: "/explore/", name: "instagram /explore/ page replaced by block page",
    expectHidden: [],
    expectVisible: [],
    expectBlocked: true,
    expectGone: ["#explore-grid"],
  },
  {
    file: "tiktok.com-foryou.html", name: "tiktok: portrait feed cards hidden",
    expectHidden: ["#card-1", "#card-2", "#feed-scroller"],
    expectVisible: [],
  },
  {
    file: "/mobile", name: "m.youtube.com: Shorts tab hidden by text, Home and videos survive",
    expectHidden: ["#tab-shorts"],
    expectVisible: ["#tab-home", "#tab-you", "#feed"],
  },
  {
    file: "youtube-watch.html", name: "youtube watch: player survives, up-next hidden",
    expectHidden: ["#up-next"],
    expectVisible: ["#player-wrap", "#player-wrap video"],
  },
  {
    file: "article-embed.html", name: "article with portrait clip must not collapse",
    expectHidden: [],
    expectVisible: ["article", ".clip", ".clip video"],
  },
];

/* --- run --------------------------------------------------------------- */

/* Serve at the real paths so location.pathname matches what the block-page rules test */
const ROUTES = {
  "/": "instagram.com.html",
  "/reels/": "instagram.com-reels.html",
  "/explore/": "instagram.com-explore.html",
  "/foryou": "tiktok.com-foryou.html",
  "/mobile": "youtube-m-shorts.html",
  "/watch": "youtube-watch.html",
  "/article": "article-embed.html",
};

const server = http.createServer((req, res) => {
  const file = ROUTES[req.url] || req.url.slice(1);
  if (!PAGES[file]) { res.writeHead(404); res.end("no fixture"); return; }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(PAGES[file]);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;

const browser = await chromium.launch();
let failed = 0;

for (const c of CASES) {
  const page = await browser.newPage({
    /* iPad portrait — the device this ships for. Landscape makes a real TikTok
       card measure ~1.04 ratio and hides nothing. */
    viewport: { width: 820, height: 1180 },
    userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  });
  await page.addInitScript(script);
  await page.goto(c.file.startsWith("/") ? base + c.file : base + "/" + c.file, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);

  const got = await page.evaluate((sel) => {
    /* an element counts as hidden if it or ANY ancestor is display:none */
    const hidden = (el) => {
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
        if (getComputedStyle(n).display === "none") return true;
      }
      return false;
    };
    const out = { blocked: document.documentElement.hasAttribute("rk-blocked") };
    for (const s of sel) {
      /* "@@ran" sentinel: content.js sets window.__RK_SELECTORS on the LAST line
         of its IIFE, so it only exists if the script ran to completion. A throw at
         document_start (null documentElement) aborted the IIFE and left this
         undefined on every page, including block pages -- which the stylesheet
         probe above cannot see. */
      if (s === "@@ran") { out[s] = typeof window.__RK_SELECTORS !== "undefined" ? "visible" : "missing"; continue; }
      /* presence only for the stylesheet probe: <head> is display:none by UA
         default, so the ancestor walk would always call it hidden */
      if (s === "style#reelkill-style") { out[s] = document.querySelector(s) ? "visible" : "missing"; continue; }
      const el = document.querySelector(s);
      out[s] = !el ? "missing" : hidden(el) ? "hidden" : "visible";
    }
    return out;
  }, [...(c.expectGone || []), ...c.expectHidden, ...c.expectVisible, "@@ran", "style#reelkill-style"]);

  const problems = [];
  if (c.expectBlocked && !got.blocked) problems.push("page was NOT replaced by the block page");
  if (!c.expectBlocked && got.blocked) problems.push("page was WRONGLY replaced by the block page");
  /* Regression guard for a fatal bug: a throw at document_start escaped the IIFE
     and left no style tag at all, so the extension silently did nothing. */
  /* Regression guard for a fatal bug: a throw at document_start escaped the IIFE
     and left no style tag at all, so the extension silently did nothing. */
  if (!c.expectBlocked && got["@@ran"] !== "visible") {
    problems.push("extension IIFE never completed (no __RK_SELECTORS)");
  }
  if (!c.expectBlocked && got["style#reelkill-style"] !== "visible") {
    problems.push("extension never ran (no injected stylesheet)");
  }
  if (c.expectBlocked && got["@@ran"] !== "visible") {
    problems.push("extension IIFE never completed on the blocked page");
  }
  for (const s of c.expectGone || []) if (got[s] !== "missing") problems.push("block page left content behind: " + s + " (" + got[s] + ")");
  for (const s of c.expectHidden) if (got[s] !== "hidden") problems.push("NOT hidden: " + s + " (" + got[s] + ")");
  for (const s of c.expectVisible) if (got[s] !== "visible") problems.push("WRONGLY hidden: " + s + " (" + got[s] + ")");

  if (problems.length) {
    failed++;
    console.log("FAIL  " + c.name);
    problems.forEach((p) => console.log("        " + p));
  } else {
    console.log("ok    " + c.name);
  }
  await page.close();
}

await browser.close();
server.close();
console.log(failed ? "\n" + failed + " case(s) failing" : "\nall fixture cases pass");
process.exit(failed ? 1 : 0);