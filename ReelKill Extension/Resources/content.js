/* ReelKill — hides feeds/reels/stories/explore in Safari. No network, no data leaves the device. */
(function () {
  "use strict";

  var STYLE_ID = "reelkill-style";
  var FLAG = "data-rk-hidden";
  var DEFAULTS = { reels: true, stories: true, explore: true, feed: false, suggested: true, comments: false };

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
      if (v.getAttribute("data-rk-seen")) continue;
      v.setAttribute("data-rk-seen", "1");

      var t = v.parentElement, card = null, guard = 0;
      while (t && t !== document.body && guard++ < 40) {
        var r = t.getBoundingClientRect();
        if (r.height >= vh * 0.85 && r.height <= vh * 3 &&
            r.height / Math.max(r.width, 1) >= 1.2 && r.width >= vw * 0.5) { card = t; break; }
        t = t.parentElement;
      }

      var target = card || v;
      hide(target);

      /* starve whatever scrolls it, so the feed cannot re-fill the hole */
      var s = target.parentElement, g2 = 0;
      while (s && s !== document.body && g2++ < 40) {
        var sr = s.getBoundingClientRect();
        if (sr.height >= vh * 0.9 && getComputedStyle(s).overflowY !== "visible") { hide(s); break; }
        s = s.parentElement;
      }
    }
  }

  function killFeed() {
    var el = document.querySelector("[data-testid='primaryColumn']") ||
             document.querySelector("main") ||
             document.body.firstElementChild;
    hide(el);
  }

  function blockPage(msg) {
    if (document.documentElement.hasAttribute("rk-blocked")) return;
    document.documentElement.setAttribute("rk-blocked", "");
    if (document.body) {
      document.body.innerHTML = "<div id='rk-blocked' style='font:500 17px -apple-system,system-ui,sans-serif;" +
        "display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;" +
        "text-align:center;background:#111;color:#eee'>" +
        "<div><div style='font-size:40px'>⛔️</div><p style='margin:12px 0 0'>" + msg + "</p>" +
        "<p style='margin:8px 0 0;color:#888'>ReelKill</p></div></div>";
    }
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
  }

  /* ---------- run ---------- */

  function run() { getCfg(apply); }

  run();
  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("load", run);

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
  obs.observe(document.documentElement, { childList: true, subtree: true });

  setInterval(run, 2000);

  if (typeof browser !== "undefined" && browser.storage && browser.storage.onChanged) {
    browser.storage.onChanged.addListener(run);
  }

  /* exposed only so the live probe in test/live-probe.mjs can report which
     selectors matched; harmless in production */
  if (typeof window !== "undefined") {
    window.__RK_SELECTORS = SELECTORS;
    window.__RK_DEFAULTS = DEFAULTS;
  }
})();