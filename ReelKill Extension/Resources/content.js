/* ReelKill — hides feeds/reels/stories/explore in Safari. No network, no data leaves the device. */
(function () {
  "use strict";

  var STYLE_ID = "reelkill-style";
  var FLAG = "data-rk-hidden";
  var DEFAULTS = (typeof RK_DEFAULTS !== "undefined") ? RK_DEFAULTS : { reels: true, stories: true, explore: true, feed: false, suggested: true, comments: false };

  var SELECTORS = {
    reels: [
      "a[href='/reels/']", "a[href*='/reels/']", "a[href*='/reel/']",
      "a[href^='/shorts/']", "a[href*='/shorts/']", "a[href*='/shorts?']",
      "a[href='/foryou']", "a[href*='/foryou']",
      "[aria-label='Reels']", "[aria-label='Reels tab']",
      "[aria-label='Shorts']", "[aria-label='Shorts tab']",
      "ytd-reel-shelf-renderer", "ytd-rich-shelf-renderer[is-shorts]",
      "ytm-reel-shelf-renderer", "ytm-shorts-lockup-view-model",
      "[data-e2e='feed-video']", "[data-e2e='recommendListCard']"
    ],
    stories: [
      "a[href^='/stories/']", "a[href*='/stories/']",
      "[aria-label='Stories']", "[aria-label='Story']",
      "[aria-label*='story tray']", "[aria-label*='Story tray']"
    ],
    explore: [
      "a[href='/explore/']", "a[href*='/explore/']",
      "a[href='/discover/']", "a[href*='/discover/']",
      "[aria-label='Explore']", "[aria-label='Explore Search']",
      "[aria-label='Discover']", "[aria-label='Search and explore']"
    ],
    suggested: [
      "ytd-watch-next-secondary-results-renderer",
      "[aria-label*='Who to follow']", "[aria-label*='Suggested for you']",
      "[aria-label*='Suggested']", "[aria-label='Recommended']",
      "[aria-label*='Trending']", "tpd-watch-next-secondary-results-renderer"
    ],
    comments: [
      "#comments", "ytd-comments", "[aria-label='Comments']",
      "[data-e2e='comment-list']", "shreddit-comment-tree"
    ]
  };

  /* ---------- storage ---------- */

  function api() {
    if (typeof browser !== "undefined" && browser.storage && browser.storage.local) return browser.storage.local;
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) return chrome.storage.local;
    return null;
  }

  function getCfg(cb) {
    var s = api();
    if (!s) { cb(DEFAULTS); return; }
    var p;
    try { p = s.get(null); } catch (e) { cb(DEFAULTS); return; }
    Promise.resolve(p).then(function (got) {
      var merged = {};
      for (var k in DEFAULTS) merged[k] = DEFAULTS[k];
      if (got && got.cfg) for (var j in got.cfg) merged[j] = got.cfg[j];
      cb(merged);
    }).catch(function () { cb(DEFAULTS); });
  }

  /* ---------- dom helpers ---------- */

  function root() { return document.head || document.documentElement; }

  function setCss(text) {
    if (!root()) return;
    var el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement("style");
      el.id = STYLE_ID;
      root().appendChild(el);
    }
    el.textContent = text;
  }

  function hide(el) {
    if (!el || el === document.body || el === document.documentElement || el === document) return;
    el.setAttribute(FLAG, "");
    el.style.setProperty("display", "none", "important");
  }

  /* The real workhorse. Measured live: tiktok.com/foryou serves ONE <video> whose
     own rect is 0x0 (autoplay is blocked before a user gesture) inside a
     920x1334 portrait card, which sits inside a scrolling feed. So the video's
     own box tells us nothing — climb to the nearest ancestor that is itself
     tall, roughly portrait and viewport-sized, then hide that plus its scroller.

     Landscape video (real films, YouTube watch pages) survives the ratio gate.
     The <= 3vh cap stops it eating a long article that merely embeds a clip. */
  function killImmersiveVideo() {
    var vh = window.innerHeight, vw = window.innerWidth;
    if (!vh || !vw) return;
    var vids = document.querySelectorAll("video");
    for (var i = 0; i < vids.length; i++) {
      var v = vids[i];

      /* cheap fast path: skip anything already inside a killed subtree, so a
         long feed does not cost 40 getBoundingClientRect calls per video every
         couple of seconds */
      if (v.closest("[data-rk-seen]")) continue;

      var t = v.parentElement, card = null, guard = 0;
      while (t && t !== document.body && guard++ < 40) {
        var r = t.getBoundingClientRect();
        if (r.height >= vh * 0.85 && r.height <= vh * 3 &&
            r.height / Math.max(r.width, 1) >= 1.2 && r.width >= vw * 0.5) { card = t; break; }
        t = t.parentElement;
      }

      /* No card means this is a bare player (a YouTube watch page, an embed).
         Hiding it would break normal video watching, so stop here. Verified by
         test/fixture-probe.mjs "youtube watch: player survives". */
      if (!card) continue;

      /* shortcut: a portrait clip inside prose is an article, not a feed card.
         Instagram/YouTube/TikTok feed cards live outside <article>. Upgrade path
         if a real feed starts nesting in <article>: drop this and key on the
         nearest scrollable feed instead. */
      if (card.closest("article")) continue;

      /* Mark the target, never the <video>: React tears down and rebuilds video
         nodes as you scroll, so a marker on the video is skipped forever by every
         fresh one. Verified live on tiktok.com/foryou. */
      if (card.getAttribute("data-rk-seen")) continue;
      card.setAttribute("data-rk-seen", "1");
      hide(card);

      /* starve whatever scrolls it, so the feed cannot re-fill the hole */
      var s = card.parentElement, g2 = 0;
      while (s && s !== document.body && g2++ < 40) {
        if (s.getAttribute("data-rk-seen")) break;
        var sr = s.getBoundingClientRect();
        if (sr.height >= vh * 0.9 && getComputedStyle(s).overflowY !== "visible") {
          s.setAttribute("data-rk-seen", "1");
          hide(s);
          break;
        }
        s = s.parentElement;
      }
    }
  }

  /* CSS selectors cannot match on text, and the live markup proves why they must:
     m.youtube.com renders its Shorts tab as <ytm-pivot-bar-item-renderer>Shorts
     with no href and no aria-label, and Instagram's reels band is a plain div.
     So kill by visible text on nav-shaped elements. */
  var LABELS = {
    reels: ["Reels", "Reel", "Shorts", "Short"],
    stories: ["Stories"],
    explore: ["Explore", "Discover"]
  };
  var LABEL_ELS = "nav a, [role='tab'], [role='menuitem'], [role='button'], ytm-pivot-bar-item-renderer";

  function killLabels(cfg) {
    if (!cfg.reels && !cfg.stories && !cfg.explore) return;
    var els = document.querySelectorAll(LABEL_ELS);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.getAttribute("data-rk-seen")) continue;
      var txt = (el.innerText || "").trim();
      if (!txt || txt.length > 12) continue;
      if (el.getBoundingClientRect().height > 140) continue;
      for (var k in LABELS) {
        if (!cfg[k]) continue;
        if (LABELS[k].indexOf(txt) !== -1) {
          el.setAttribute("data-rk-seen", "1");
          hide(el);
          break;
        }
      }
    }
  }

  /* Off by default. Deliberately has no "first child of body" fallback: that
     fallback blanks whole sites, which is worse than doing nothing. */
  function killFeed() {
    var el = document.querySelector("[data-testid='primaryColumn']") ||
             document.querySelector("main");
    if (el) hide(el);
  }

  /* Sets the "done" flag only AFTER it has actually replaced the body. Setting it
     first is a trap: at document_start document.body does not exist yet, so the
     first call flags, wipes nothing, and every later call bails out -- leaving the
     Reels page fully playable. Caught by test/fixture-probe.mjs's block-page cases. */
  /* Null-safe: at document_start there may be no documentElement or body yet.
     Returning without flagging lets a later run() retry -- flagging first would
     permanently suppress the block. */
  function blockPage(msg) {
    var root = document.documentElement;
    if (!root || !document.body) return;
    if (root.hasAttribute("rk-blocked")) return;
    root.setAttribute("rk-blocked", "");
    document.body.innerHTML = "<div id='rk-blocked' style='font:500 17px -apple-system,system-ui,sans-serif;" +
      "display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;" +
      "text-align:center;background:#111;color:#eee'>" +
      "<div><div style='font-size:40px'>⛔️</div><p style='margin:12px 0 0'>" + msg + "</p>" +
      "<p style='margin:8px 0 0;color:#888'>ReelKill</p></div></div>";
  }

  /* ---------- apply ---------- */

  function apply(cfg) {
    var rules = [];
    for (var k in SELECTORS) {
      if (cfg[k]) rules.push(SELECTORS[k].join(",") + "{display:none !important}");
    }

    var p = location.pathname;
    if (cfg.reels && /^\/(reels|shorts|reel)\//.test(p)) {
      blockPage("This page is a Reels/Shorts feed. Blocked.");
      return;
    }
    if (cfg.explore && /^\/(explore|discover)\//.test(p)) {
      blockPage("This page is the Explore grid. Blocked.");
      return;
    }

    rules.push("[" + FLAG + "]{display:none !important}");
    setCss(rules.join("\n"));

    if (cfg.feed) killFeed();
    if (cfg.reels) killImmersiveVideo();
    killLabels(cfg);
  }

  /* ---------- run ---------- */

  function run() { getCfg(apply); }

  /* Register recovery hooks BEFORE the first run(). If that first synchronous run
     throws -- documentElement/body can legitimately be null at document_start --
     the exception used to escape the IIFE and leave no observer, no interval and
     no load listener, so the extension did nothing at all on that page. */
  var queued = false;
  var obs = new MutationObserver(function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      getCfg(function (cfg) {
        if (cfg.reels) killImmersiveVideo();
      });
    });
  });

  function watch() {
    if (document.documentElement) obs.observe(document.documentElement, { childList: true, subtree: true });
  }

  document.addEventListener("DOMContentLoaded", run);
  document.addEventListener("DOMContentLoaded", watch);
  window.addEventListener("load", run);

  /* the observer carries the responsiveness; this is only a safety net for sites
     that rebuild without childList mutations, so it does not need to be tight */
  setInterval(run, 4000);

  watch();

  if (typeof browser !== "undefined" && browser.storage && browser.storage.onChanged) {
    browser.storage.onChanged.addListener(run);
  }

  run();

  /* exposed only so the live probe in test/live-probe.mjs can report which
     selectors matched; harmless in production */
  if (typeof window !== "undefined") {
    window.__RK_SELECTORS = SELECTORS;
    window.__RK_DEFAULTS = DEFAULTS;
  }
})();