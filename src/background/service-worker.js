// InstaPIP service worker (ES module).
// Turns toolbar clicks and macOS shortcuts into actions on the Instagram tab
// that owns the Picture-in-Picture window.

const IG = /^https:\/\/www\.instagram\.com\//;
const PIP_TAB_KEY = 'pipTabId';

// Injecting the content scripts again is harmless (main.js initialises once)
// and makes the toggle work on Instagram tabs opened before install/reload.
const TOGGLE_FILES = [
  'src/content/video-picker.js',
  'src/content/pip-controller.js',
  'src/content/reel-navigator.js',
  'src/content/auto-scroll.js',
  'src/content/main.js',
  'src/inject/toggle.js',
];

const log = (...args) => console.warn('[InstaPIP]', ...args);
const isInstagram = (tab) => tab?.id != null && IG.test(tab.url ?? '');

// Owner-record updates run one at a time, so an "inactive" report from one
// page can't interleave with an "active" report and erase it.
let stateChain = Promise.resolve();
function serial(fn) {
  const run = stateChain.then(fn);
  stateChain = run.catch(log);
  return run;
}

// Kept in storage.session so it survives the service worker being stopped.
async function getPipTabId() {
  const stored = await chrome.storage.session.get(PIP_TAB_KEY);
  return stored[PIP_TAB_KEY] ?? null;
}

const setPipTabId = (tabId) => serial(() => chrome.storage.session.set({ [PIP_TAB_KEY]: tabId }));

const clearPipTabId = (tabId) => serial(async () => {
  if ((await getPipTabId()) === tabId) await chrome.storage.session.remove(PIP_TAB_KEY);
});

/** @returns {Promise<boolean>} whether the tab's content script answered */
async function send(tabId, message) {
  try {
    const reply = await chrome.tabs.sendMessage(tabId, message);
    if (reply?.ok) return true;
    throw new Error('no InstaPIP reply');
  } catch (err) {
    // Tab closed, navigated away, or has no content script.
    log(`tab ${tabId} unreachable:`, err?.message ?? err);
    await clearPipTabId(tabId);
    return false;
  }
}

async function handleState(msg, sender) {
  const tabId = sender.tab?.id;
  if (tabId == null) return;
  if (msg.active) await setPipTabId(tabId);
  else await clearPipTabId(tabId);
}

// Must be called synchronously inside the click/shortcut listener, before
// any await: Chrome only forwards the user gesture to an extension API call
// made during the event itself. Without it, requestPictureInPicture() in the
// page fails with NotAllowedError.
function injectToggle(tab) {
  chrome.scripting
    .executeScript({ target: { tabId: tab.id }, files: TOGGLE_FILES, injectImmediately: true })
    .catch(log);
}

// Called synchronously from the action and command listeners.
function onToggle(tab) {
  if (isInstagram(tab)) {
    injectToggle(tab);
    return;
  }
  // Not on Instagram: close PiP in the tab that owns it (no gesture needed).
  getPipTabId()
    .then((pipTabId) => pipTabId != null && send(pipTabId, { type: 'INSTAPIP_EXIT' }))
    .catch(log);
}

async function handleCommand(command, tab) {
  tab ??= (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  const pipTabId = await getPipTabId();

  switch (command) {

    case 'next-reel':
    case 'prev-reel':
    case 'play-pause': {
      const message = command === 'play-pause'
        ? { type: 'INSTAPIP_PLAYPAUSE' }
        : { type: 'INSTAPIP_NAV', dir: command === 'next-reel' ? 1 : -1 };
      const fallback = isInstagram(tab) ? tab.id : null;
      // Prefer the PiP tab; if it's gone, retry on the active Instagram tab.
      if (pipTabId != null && (await send(pipTabId, message))) return;
      if (fallback != null && fallback !== pipTabId) await send(fallback, message);
      return;
    }

    default:
      return;
  }
}

// Listeners are registered synchronously at top level so events wake the worker.
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-pip' && tab) {
    onToggle(tab); // synchronous: keeps the shortcut's user gesture
    return;
  }
  if (command === 'toggle-pip') {
    // Chrome gave no tab; the gesture is lost after this lookup, so this
    // path can only close PiP or log a NotAllowedError on open.
    chrome.tabs.query({ active: true, lastFocusedWindow: true })
      .then(([active]) => onToggle(active))
      .catch(log);
    return;
  }
  handleCommand(command, tab).catch(log);
});

chrome.action.onClicked.addListener((tab) => {
  onToggle(tab); // synchronous: keeps the click's user gesture
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type === 'INSTAPIP_STATE') handleState(msg, sender).catch(log);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  clearPipTabId(tabId).catch(log);
});

// ---- Auto-scroll toggle (right-click the toolbar icon) --------------------
// The setting lives in storage.local; content scripts read it and watch for
// changes, so no messaging is needed.

const AUTO_SCROLL_KEY = 'autoScroll';
const AUTO_SCROLL_MENU_ID = 'auto-scroll';

// Menu items persist across service-worker restarts; (re)create them on
// install/update, with the checkbox matching the saved setting.
chrome.runtime.onInstalled.addListener(async () => {
  try {
    const stored = await chrome.storage.local.get(AUTO_SCROLL_KEY);
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({
      id: AUTO_SCROLL_MENU_ID,
      type: 'checkbox',
      title: 'Auto-scroll reels',
      contexts: ['action'],
      checked: stored[AUTO_SCROLL_KEY] === true,
    });
  } catch (err) {
    log(err);
  }
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== AUTO_SCROLL_MENU_ID) return;
  chrome.storage.local.set({ [AUTO_SCROLL_KEY]: info.checked === true }).catch(log);
});
