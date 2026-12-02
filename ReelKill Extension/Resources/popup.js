/* RK_DEFAULTS and RK_LABELS come from defaults.js, loaded first by popup.html. */
var DEFAULTS = (typeof RK_DEFAULTS !== "undefined") ? RK_DEFAULTS : { reels: true, stories: true, explore: true, feed: false, suggested: true, comments: false };
var LABELS = (typeof RK_LABELS !== "undefined") ? RK_LABELS : {
  reels: "Reels / Shorts", stories: "Stories", explore: "Explore / Discover",
  feed: "Home feed", suggested: "Suggested & up-next", comments: "Comments"
};

function store() {
  if (typeof browser !== "undefined" && browser.storage) return browser.storage.local;
  return chrome.storage.local;
}

function render(cfg) {
  var box = document.getElementById("opts");
  box.textContent = "";
  Object.keys(LABELS).forEach(function (k) {
    var l = document.createElement("label");
    var s = document.createElement("span");
    s.textContent = LABELS[k];
    var c = document.createElement("input");
    c.type = "checkbox";
    c.checked = !!cfg[k];
    c.addEventListener("change", function () {
      cfg[k] = c.checked;
      store().set({ cfg: cfg });
    });
    l.appendChild(s);
    l.appendChild(c);
    box.appendChild(l);
  });
}

Promise.resolve(store().get(null)).then(function (got) {
  var cfg = {};
  for (var k in DEFAULTS) cfg[k] = DEFAULTS[k];
  if (got && got.cfg) for (var j in got.cfg) cfg[j] = got.cfg[j];
  render(cfg);
}).catch(function () { render(DEFAULTS); });