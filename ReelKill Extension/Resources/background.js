var DEFAULTS = (typeof RK_DEFAULTS !== "undefined") ? RK_DEFAULTS : { reels: true, stories: true, explore: true, feed: false, suggested: true, comments: false };

browser.runtime.onInstalled.addListener(function () {
  browser.storage.local.get("cfg").then(function (got) {
    if (!got || typeof got.cfg === "undefined") {
      browser.storage.local.set({ cfg: DEFAULTS });
    }
  });
});