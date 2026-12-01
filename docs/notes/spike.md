# Task 1 spike: checks to run on real Instagram

The automated build could not drive a logged-in Instagram session or press real
keyboard shortcuts, so these checks are done by hand. Fill in each answer after
loading the extension (see README → Install).

Open `https://www.instagram.com/reels/` and keep DevTools open on that tab.

| # | Question | Answer |
|---|---|---|
| 1 | Did PiP open from the toolbar icon click? From ⌃⇧P? (A `NotAllowedError` in the console means the click/shortcut gesture didn't reach `requestPictureInPicture()`.) | |
| 2 | With PiP open, does ⌃⇧↓ move the PiP window to the next reel **without closing it**? | |
| 3 | Switch to another tab for 30 s. Did Instagram pause the PiP reel? (InstaPIP's keep-alive should resume it.) | |
| 4 | On `/reels/`, is the scroll container `window` or an inner element? Does ⌃⇧↓ land exactly on one reel? | |
| 5 | After 3 reel switches, is the first reel's `<video>` still in the DOM? (`document.querySelectorAll('video').length` before/after.) | |

**If 1 or 2 fails, stop.** The design depends on both. Report the console output.
