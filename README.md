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

Display-panel targeting is best-effort CSS. Sites change their markup; when a
selector stops working, edit `SELECTORS` in
`ReelKill Extension/Resources/content.js` and push.

## Build it from Windows

You need: `git`, a GitHub account, the iPad, a USB cable.

1. **Create a public GitHub repo.** Public repos get free macOS runners.
   (Private repos burn minutes 10x — ~2 builds before you run dry.)

2. Push this folder:

   ```bat
   cd C:\Users\mwmwa\Music\ReelKill
   git init -b main
   git add .
   git commit -m "ReelKill v1"
   git remote add origin https://github.com/YOURNAME/reelkill.git
   git push -u origin main
   ```

3. GitHub builds it on a Mac for you. Repo → **Actions** tab → wait ~5-10 min →
   the `build-ipa` run → **Artifacts** → download `ReelKill-ipa` → unzip it.

   Rebuild anytime with **Actions → build-ipa → Run workflow**.

## Install it on the iPad

1. On the Windows PC install **Sideloudly** (sideloadly.io). Unzip, run the exe.
2. Plug the iPad in via USB. Trust the PC on the iPad.
3. Sideloudly: drag `ReelKill.ipa` in, enter your Apple ID, click Start.
   - Use a **throwaway Apple ID**, not your main one. Sideloudly needs your
     password to get a signing certificate; nothing is stored by them but it is
     your account.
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
ReelKill/                                SwiftUI shell app (the container users install)
ReelKill Extension/                      the Safari web extension
  Resources/manifest.json                match rules + permissions
  Resources/content.js                   the actual blocker (SELECTORS lives here)
  Resources/popup.html|css|js            the toggle popup
  Resources/background.js                installs default prefs
.github/workflows/build-ipa.yml          cloud Mac build → unsigned .ipa
```