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
  'src/content/main.js',
  'src/inject/toggle.js',
];

const log = (...args) => console.warn('[InstaPIP]', ...args);
const isInstagram = (tab) => tab?.id != null && IG.test(tab.url ?? '');

// Kept in storage.session so it survives the service worker being stopped.
async function getPipTabId() {
  const stored = await chrome.storage.session.get(PIP_TAB_KEY);
  return stored[PIP_TAB_KEY] ?? null;
}

const setPipTabId = (tabId) => chrome.storage.session.set({ [PIP_TAB_KEY]: tabId });

async function clearPipTabId(tabId) {
  if ((await getPipTabId()) === tabId) await chrome.storage.session.remove(PIP_TAB_KEY);
}

async function send(tabId, message) {
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch (err) {
    // Tab closed, navigated away, or has no content script.
    log(`tab ${tabId} unreachable:`, err?.message ?? err);
    await clearPipTabId(tabId);
  }
}

async function handleState(msg, sender) {
  const tabId = sender.tab?.id;
  if (tabId == null) return;
  if (msg.active) await setPipTabId(tabId);
  else await clearPipTabId(tabId);
}

async function handleCommand(command, tab) {
  tab ??= (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  const pipTabId = await getPipTabId();

  switch (command) {
    case 'toggle-pip':
      if (isInstagram(tab)) {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: TOGGLE_FILES });
      } else if (pipTabId != null) {
        await send(pipTabId, { type: 'INSTAPIP_EXIT' });
      }
      return;

    case 'next-reel':
    case 'prev-reel':
    case 'play-pause': {
      const target = pipTabId ?? (isInstagram(tab) ? tab.id : null);
      if (target == null) return;
      const message = command === 'play-pause'
        ? { type: 'INSTAPIP_PLAYPAUSE' }
        : { type: 'INSTAPIP_NAV', dir: command === 'next-reel' ? 1 : -1 };
      await send(target, message);
      return;
    }

    default:
      return;
  }
}

// Listeners are registered synchronously at top level so events wake the worker.
chrome.commands.onCommand.addListener((command, tab) => {
  handleCommand(command, tab).catch(log);
});

chrome.action.onClicked.addListener((tab) => {
  handleCommand('toggle-pip', tab).catch(log);
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type === 'INSTAPIP_STATE') handleState(msg, sender).catch(log);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  clearPipTabId(tabId).catch(log);
});
