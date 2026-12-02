/* Run: node test/selfcheck.js — dependency-free sanity checks for the extension resources.
   Not a browser test: no selectors are executed, only shape+path rules are asserted. */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const RES = path.join(__dirname, "..", "ReelKill Extension", "Resources");
let fail = 0;
const ok = (m) => console.log("  ok   " + m);
const bad = (m) => { fail++; console.log("  FAIL " + m); };

// 1. every JS file must parse
for (const f of ["defaults.js", "content.js", "popup.js", "background.js"]) {
  try {
    execFileSync(process.execPath, ["--check", path.join(RES, f)], { stdio: "pipe" });
    ok("parses: " + f);
  } catch (e) {
    bad("does not parse: " + f + "\n" + e.stderr);
  }
}

// 2. json files must parse
for (const f of ["manifest.json"]) {
  try { JSON.parse(fs.readFileSync(path.join(RES, f), "utf8")); ok("parses: " + f); }
  catch (e) { bad("bad json: " + f + " " + e.message); }
}

// 2b. A built .ipa was verified to have _locales/en/messages.json FLATTENED to the
//     bundle root, which breaks every __MSG_ lookup. Literal strings have no such
//     dependency, so assert we stay literal.
const manForMsg = JSON.parse(fs.readFileSync(path.join(RES, "manifest.json"), "utf8"));
const placeholders = JSON.stringify(manForMsg).match(/__MSG_[a-z_]+__/g) || [];
if (placeholders.length === 0) ok("no __MSG_ placeholders (locale-independent)");
else bad("manifest still uses __MSG_ placeholders: " + placeholders.join(", ") +
  " -- _locales gets flattened by the Copy Bundle Resources phase and the lookup fails");

// 3. every file the manifest points at must exist
const man = JSON.parse(fs.readFileSync(path.join(RES, "manifest.json"), "utf8"));
const refs = [
  ...man.content_scripts.flatMap((c) => [].concat(c.js, c.css || [])),
  ...man.background.scripts,
  man.browser_action.default_popup,
]
for (const f of refs) {
  if (fs.existsSync(path.join(RES, f))) ok("present: " + f);
  else bad("manifest references missing file: " + f);
}

// 4b. everything the popup loads must exist too (defaults.js is loaded manually)
const popupHtml = fs.readFileSync(path.join(RES, man.browser_action.default_popup), "utf8");
for (const m of popupHtml.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const f = m[1];
  if (fs.existsSync(path.join(RES, f))) ok("popup loads: " + f);
  else bad("popup references missing file: " + f);
}

// 4c. defaults.js must be shared, not duplicated: the three entry points read it
const readsDefaults = (file, re) =>
  new RegExp(re).test(fs.readFileSync(path.join(RES, file), "utf8"));
if (readsDefaults("content.js", "RK_DEFAULTS") && readsDefaults("popup.js", "RK_DEFAULTS") && readsDefaults("background.js", "RK_DEFAULTS")) {
  ok("defaults shared by content.js, popup.js, background.js");
} else {
  bad("one of content.js/popup.js/background.js no longer reads RK_DEFAULTS (duplicated defaults)");
}
if (fs.existsSync(path.join(RES, "defaults.js"))) ok("present: defaults.js");
else bad("missing defaults.js");

// 5. the app icon catalogue must reference a file that exists, or Xcode errors
const ICON_DIR = path.join(__dirname, "..", "ReelKill", "Assets.xcassets", "AppIcon.appiconset");
try {
  const cat = JSON.parse(fs.readFileSync(path.join(ICON_DIR, "Contents.json"), "utf8"));
  const files = cat.images.map((i) => i.filename).filter(Boolean);
  if (files.length === 0) bad("app icon catalogue declares no image");
  else files.forEach((f) => {
    if (fs.existsSync(path.join(ICON_DIR, f))) ok("app icon present: " + f);
    else bad("app icon catalogue references missing file: " + f);
  });
} catch (e) {
  bad("app icon Contents.json unreadable: " + e.message);
}

// 4. block-path rules: the pages that must be replaced wholesale
const BLOCK_REELS = /^\/(reels|shorts|reel)\//;
const BLOCK_EXPLORE = /^\/(explore|discover)\//;
const mustBlock = ["https://www.instagram.com/reels/", "https://m.youtube.com/shorts/abc", "https://www.instagram.com/explore/", "https://x.com/discover/x"];
const mustPass = ["https://www.instagram.com/", "https://m.youtube.com/watch?v=x", "https://www.instagram.com/p/abc/", "https://x.com/home"];
for (const u of mustBlock) {
  const p = new URL(u).pathname;
  if (BLOCK_REELS.test(p) || BLOCK_EXPLORE.test(p)) ok("blocks: " + u);
  else bad("should block but did not: " + u);
}
for (const u of mustPass) {
  const p = new URL(u).pathname;
  if (BLOCK_REELS.test(p) || BLOCK_EXPLORE.test(p)) bad("should NOT block: " + u);
  else ok("passes: " + u);
}

// 5. selector shape: pull the SELECTORS block, check quoting and bracket balance
const src = fs.readFileSync(path.join(RES, "content.js"), "utf8");
const block = src.slice(src.indexOf("var SELECTORS"), src.indexOf("/* ---------- storage"));
const sels = [...block.matchAll(/"([^"]|\\")*"/g)].map((m) => m[0].slice(1, -1));
const groupKeys = [...block.matchAll(/^\s+(\w+): \[/gm)].map((m) => m[1]);
const nonEmpty = sels.every((s) => s.trim().length > 0);
const balanced = sels.every((s) => (s.match(/\[/g) || []).length === (s.match(/\]/g) || []).length);
const expectedKeys = ["reels", "stories", "explore", "suggested", "comments"];
const keysOk = JSON.stringify(groupKeys) === JSON.stringify(expectedKeys);
if (sels.length > 40 && nonEmpty && balanced && keysOk) {
  ok("selector list sane (" + sels.length + " entries, groups " + groupKeys.join("/") + ")");
} else {
  bad("selector list problem: " + sels.length + " entries, balanced=" + balanced + ", keys=" + groupKeys.join("/"));
}

console.log(fail ? "\nFAILED: " + fail : "\nall checks passed");
process.exit(fail ? 1 : 0);