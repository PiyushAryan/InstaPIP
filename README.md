# InstaPIP

A Chrome extension that pops the Instagram reel you're watching into a
Picture-in-Picture (PiP) window. It also lets you move to the next or previous
reel with macOS keyboard shortcuts, and the PiP window stays open the whole time.

Google's Picture-in-Picture extension stops working on Reels. It pins one
`<video>`, and Instagram swaps in a new `<video>` for every reel. InstaPIP
follows the active reel and moves the PiP window onto it.

## Install (developer mode)

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and choose this folder.
3. Pin InstaPIP from the puzzle-piece menu so its icon is in the toolbar.
4. Refresh any Instagram tabs that were already open.

## Use it

Open a reel on `https://www.instagram.com/reels/`, then click the InstaPIP icon
or press ⌃⇧P.

| Shortcut | Action |
|---|---|
| ⌃⇧P (Control+Shift+P) | Open or close Picture-in-Picture |
| ⌘↓ (Command+Down) | Next reel |
| ⌘↑ (Command+Up) | Previous reel |
| ⌃⇧Space (Control+Shift+Space) | Play / pause |

The shortcuts work from any Chrome tab. They always act on the Instagram tab
that has the PiP window.

The PiP window also has ⏮ ⏯ ⏭ buttons. Your Mac's F7, F8 and F9 media keys
control it too, even when Chrome isn't the app in front.

### Auto-scroll

Right-click the InstaPIP toolbar icon and tick **Auto-scroll reels**. When a
reel finishes playing, InstaPIP moves to the next one, and the PiP window
moves with it. Untick it to stop. The setting is remembered and is off by
default. With PiP closed, it auto-scrolls the reel on screen.

### Change the shortcuts, or make them work outside Chrome

Open `chrome://extensions/shortcuts` and find InstaPIP. There you can:

- set different keys for any command.
- switch a command from **In Chrome** to **Global**, so it works while another
  app is focused.

Chrome only lets an extension *suggest* global shortcuts on Ctrl+Shift+0–9, so
you have to switch them to Global yourself.

## Limits

- While InstaPIP is installed, ⌘↓ and ⌘↑ move reels on **every** Chrome tab
  instead of doing Chrome's usual "jump to bottom/top of page" or "jump to
  end/start of text field". To get those back, change the keys at
  `chrome://extensions/shortcuts`.

- The shortcuts are macOS-only by design. They're declared only for `mac`.
- Plain arrow keys can't control the PiP window. Chrome doesn't send key
  presses from a PiP window to the page, and extension shortcuts must include
  Ctrl or Alt (⌃ or ⌥ on Mac).
- InstaPIP depends on Instagram's page structure. If Instagram changes how it
  renders reels, reel picking may need updating.

## How it's built

Plain JavaScript, Manifest V3, with no build step and no dependencies.

| File | Role |
|---|---|
| `manifest.json` | Permissions, shortcuts, and content-script load order |
| `src/background/service-worker.js` | **ES module.** Routes clicks and shortcuts to the right Instagram tab |
| `src/content/video-picker.js` | Finds the reel on screen and its neighbours |
| `src/content/pip-controller.js` | Opens, closes and switches PiP; handles the PiP-window buttons; keeps the reel playing in a background tab |
| `src/content/reel-navigator.js` | Scrolls to the next or previous reel and moves PiP onto it |
| `src/content/auto-scroll.js` | Moves to the next reel when the current one finishes (if enabled) |
| `src/content/main.js` | Wires everything to the page and the service worker |
| `src/inject/toggle.js` | Injected on click or ⌃⇧P to open or close PiP |
| `src/page/visibility-shim.js` | Runs in Instagram's own JS world. While a reel is in PiP, it tells Instagram the tab is still visible and focused, so Instagram doesn't pause the reel when you switch tabs or apps |
| `scripts/make-icons.mjs` | Regenerates `icons/*.png` (`node scripts/make-icons.mjs`) |

### Why the module format is mixed

- **The service worker is an ES module.** Chrome supports this natively.
- **The content scripts are classic scripts.** Chrome can't load a content
  script as a module. Opening PiP also needs the click or keypress to still
  count when `requestPictureInPicture()` runs. Classic scripts injected with
  `chrome.scripting.executeScript` run straight away, which keeps that
  gesture. They share one `InstaPIP` object in the extension's isolated world,
  which Instagram's own code can't see.
- **CommonJS isn't used.** Chrome has no `require`.

### After editing code

Reload InstaPIP on `chrome://extensions`, then refresh the Instagram tab.
Content-script logs appear in the Instagram tab's DevTools console with the
prefix `[InstaPIP]`. Service-worker logs appear under the extension's
"service worker" link.
