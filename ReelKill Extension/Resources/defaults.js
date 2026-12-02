/* Single source of truth for the six toggles. Loaded by the background page, the
   popup and the content script (see manifest.json) so the three can never drift. */
var RK_DEFAULTS = {
  reels: true,
  stories: true,
  explore: true,
  feed: false,
  suggested: true,
  comments: false
};

/* Labels, shared by the popup and the content script's text-based matcher. */
var RK_LABELS = {
  reels: "Reels / Shorts",
  stories: "Stories",
  explore: "Explore / Discover",
  feed: "Home feed",
  suggested: "Suggested & up-next",
  comments: "Comments"
};