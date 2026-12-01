# InstaPIP

Watch Instagram Reels in a Picture-in-Picture window, and move between reels from
your keyboard without the window closing.

Chrome's built-in Picture-in-Picture, and Google's Picture-in-Picture extension,
both attach to a single video. Instagram creates a new video for every reel, so
the PiP window freezes or closes as soon as you scroll. InstaPIP follows the reel
you're on and moves the PiP window with you.

## Features

- Open the current reel in PiP with one click or a shortcut
- Next and previous reel from the keyboard, while the PiP window stays open
- Previous, play/pause and next buttons inside the PiP window
- Works with your Mac's media keys (F7, F8, F9), even when Chrome isn't in front
- Shortcuts work from any Chrome tab, not just the Instagram one
- Optional auto-scroll: moves to the next reel when the current one ends
- Keeps the reel playing when you switch tabs or apps

## Requirements

- macOS. The keyboard shortcuts are only set up for Mac.
- Google Chrome (or another Chromium browser that supports Manifest V3 extensions)

## Install

InstaPIP isn't on the Chrome Web Store yet, so you load it from source:

1. Download this repo: click **Code → Download ZIP** and unzip it, or run
   `git clone https://github.com/PiyushAryan/InstaPIP.git`.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `InstaPIP` folder.
4. Pin InstaPIP from the puzzle-piece menu so its icon is in the toolbar.
5. Refresh any Instagram tabs you already had open.

## Usage

Open a reel on [instagram.com/reels](https://www.instagram.com/reels/), then click
the InstaPIP icon or press ⌃⇧P.

| Shortcut | Action |
|---|---|
| ⌃⇧P (Control+Shift+P) | Open or close Picture-in-Picture |
| ⌘↓ (Command+Down) | Next reel |
| ⌘↑ (Command+Up) | Previous reel |
| ⌃⇧Space (Control+Shift+Space) | Play / pause |

### Auto-scroll

Right-click the InstaPIP icon and tick **Auto-scroll reels**. When a reel
finishes, InstaPIP moves to the next one and the PiP window goes with it. It's
off by default, and Chrome remembers your choice.

### Changing the shortcuts

Go to `chrome://extensions/shortcuts` and find InstaPIP. You can set different
keys for any action there. You can also switch an action from **In Chrome** to
**Global**, so it works while you're in another app.

Note that ⌘↓ and ⌘↑ replace Chrome's "jump to bottom/top of page" on every tab
while InstaPIP is installed. If you use those a lot, pick different keys.

## Privacy

InstaPIP only runs on `www.instagram.com`. It doesn't collect, store or send any
data. The only thing it saves is your auto-scroll setting, in Chrome's local
extension storage.

Why each permission is needed:

| Permission | Used for |
|---|---|
| `scripting`, `activeTab` | Opening PiP on the Instagram tab when you click the icon or press the shortcut |
| `storage` | Remembering the auto-scroll setting and which tab has the PiP window |
| `contextMenus` | The **Auto-scroll reels** option in the icon's right-click menu |
| Access to `www.instagram.com` | Finding the reel video on the page |

## Known issues

- Instagram sometimes still pauses the reel when its tab is in the background.
- ⌘↓ and ⌘↑ don't work for everyone yet. If they don't work for you, set other
  keys at `chrome://extensions/shortcuts`.
- Auto-scroll doesn't advance reliably yet.
- InstaPIP depends on how Instagram builds its pages. If Instagram changes its
  layout, InstaPIP may stop finding reels until it's updated.

Found a bug? [Open an issue](https://github.com/PiyushAryan/InstaPIP/issues). It
helps to include your Chrome version and any lines starting with `[InstaPIP]` from
the Instagram tab's DevTools console.

## Contributing

Pull requests are welcome. For anything bigger than a small fix, open an issue
first so we can agree on the approach.

To try your changes, reload InstaPIP on `chrome://extensions` and refresh the
Instagram tab.

## License

[MIT](LICENSE)

InstaPIP isn't affiliated with, endorsed by, or sponsored by Instagram, Meta or
Google.
