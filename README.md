# ReelKill

Your own clone of *ScrollGuard: Block Reels* — a native iOS/iPadOS app whose Safari
web extension hides Reels, Shorts, Stories, Explore, the home feed, suggested posts
and comments on Instagram, TikTok, YouTube, X, Facebook, Reddit and Snapchat web.

Built with no Mac and no Apple Developer account.

## Read this first (the honest limits)

| | |
|---|---|
| Works in | **Safari only**. Open `instagram.com` etc. in Safari, not in the Instagram/TikTok apps. |
| Cannot do | Remove Reels inside the native Instagram/TikTok apps. Apple ships no API for that — ScrollGuard has the identical limit. |
| Free Apple ID | Build expires after **7 days**, you re-sign with Sideloudly. |
| Paid account (\$99/yr) | Build lasts 1 year, install via TestFlight. |

Display targeting is best-effort. **The blocker is covered by automated fixture tests,
not by a live-Instagram test** — see "Tested, and not tested" below.

## Tested, and not tested

```bat
npm test            :: 20 shape/path checks + 7 browser fixture cases
node test/live-probe.mjs https://www.tiktok.com/foryou   :: run against a real site
node test/dom-probe.mjs <url>    :: dump what a site really contains
```

What is actually verified green (`test/fixture-probe.mjs`, 7 cases):

- Instagram home — Reels and Explore nav items hidden, **posts survive**
- Instagram `/reels/` and `/explore/` — whole page replaced by a block page
- TikTok feed — full-screen portrait cards **and their scroll container** hidden
- `m.youtube.com` — the Shorts tab hidden by **visible text** (its real markup has
  no `href` and no `aria-label`), while Home and You survive
- YouTube watch page — the player **survives**, "up next" is hidden
- An article with an embedded portrait clip — **does not collapse**

Two of those exist because the sniffer genuinely got them wrong first: it fell
back to hiding the `<video>` itself (nuking normal video watching), and it ate a
whole article that merely embedded a vertical clip.

A third, worse one: `document.documentElement` is null at `document_start`, so a
throw escaped the whole IIFE and left **no observer, no interval and no load
listener** — the extension silently did nothing at all. Every fixture now asserts
the IIFE completed, and that guard was verified by re-introducing the bug and
watching the suite go red.

What is measured but **not** guaranteed: real-site markup. `m.youtube.com` was
measured live (its Shorts tab is `ytm-pivot-bar-item-renderer` with no `href` and
no `aria-label`, which is why the blocker matches on visible text too). Instagram,
X, Facebook and Reddit markup is **unmeasured** — headless Chromium walls off
YouTube-desktop with a login page and blocks autoplay, so `<video>` rects read
`0x0` and the measurement is worthless. Expect to tune `SELECTORS` in
`ReelKill Extension/Resources/content.js`; when a group stops matching, rewrite it
from what `dom-probe.mjs` reports.

The `.ipa` produced by these builds has been verified locally: it contains
`Payload/ReelKill.app` plus `PlugIns/ReelKill Extension.appex` with `content.js`,
`manifest.json`, the popup and the compiled extension binary inside. The one
local copy lives at `dist/ReelKill.ipa` (gitignored — re-download it from Actions
any time).

## Build it from Windows

You need: `git`, a GitHub account, the iPad, a USB cable.

1. **Create a public GitHub repo.** Public repos get free macOS runners.
   (Private repos burn minutes 10x — ~2 builds before you run dry.)

2. Push this folder:

   ```bat
   cd C:\Users\mwmwa\Music\ReelKill
   git remote add origin https://github.com/YOURNAME/reelkill.git
   git push -u origin main
   ```

3. GitHub builds it on a Mac for you. Repo → **Actions** tab → `build-ipa` run →
   **Artifacts** → download `ReelKill-ipa` → unzip it.

   Rebuild anytime with **Actions → build-ipa → Run workflow**.

### Why the build may sit "queued" for a long time

Free macOS arm64 runners for public repos are heavily contended. Real
observations from this repo: two builds died after 15 minutes with
*"The job was not acquired by Runner of type hosted even after multiple
attempts"* — they never ran the compiler at all. So the workflow also retries
itself every 30 minutes. That is free on a public repo and stops costing anything
once you delete the workflow or make the repo private. Expect a build between
10 minutes and a few hours depending on the queue.

## Install it on the iPad

1. On the Windows PC install **Sideloudly** (sideloadly.io). Unzip, run the exe.
2. Plug the iPad in via USB. Trust the PC on the iPad.
3. Sideloudly: drag `ReelKill.ipa` in, enter your Apple ID, click Start.
   - Use a **throwaway Apple ID**, not your main one. Sideloudly needs your
     password to get a signing certificate.
   - Normal ID = 10 apps max, 7-day expiry.
4. iPad → **Settings → General → VPN & Device Management** → trust your Apple ID.
5. Enable it: **Settings → General → Extensions → ReelKill → Allow All Websites**.
   (iPad: **Settings → Apps → Safari → Extensions**.)

Then open `instagram.com` in Safari and the feed is already trimmed.

## Toggling what is hidden

Tap the ReelKill puzzle-piece icon in Safari's address bar → popup with six
switches: Reels/Shorts, Stories, Explore/Discover, Home feed, Suggested &
up-next, Comments. Defaults: everything on except Home feed and Comments.

## The paid route (no 7-day death)

Pay the \$99/yr Apple Developer fee, then the same GitHub Actions build can be
signed for real: add `APPLE_TEAM_ID`, a distribution certificate and a
provisioning profile to the workflow, or upload to TestFlight. Out of scope here.

## Files

```
project.yml                              XcodeGen spec — generates the .xcodeproj on the Mac
ReelKill/                                SwiftUI shell app (the container users install) + app icon
ReelKill Extension/                      the Safari web extension
  Resources/manifest.json                match rules + permissions
  Resources/content.js                   the blocker: SELECTORS, label matching, video sniffer
  Resources/popup.html|css|js            the toggle popup
  Resources/background.js                installs default prefs
.github/workflows/build-ipa.yml          cloud Mac build → unsigned .ipa
test/                                    selfcheck.js, fixture-probe.mjs, and the site probes
preview/                                 static mock of the UI (not the app)
```