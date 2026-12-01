// InstaPIP: wires the controller and navigator to the page and to the
// service worker. Loaded last; see manifest content_scripts order.
(() => {
  'use strict';

  const NS = globalThis.InstaPIP;
  if (!NS?.picker || !NS.createPipController || !NS.createNavigator || !NS.createAutoScroll) return;
  if (NS.controller) return; // already initialised (scripts re-injected by toggle)

  const log = (...args) => console.warn('[InstaPIP]', ...args);
  const doc = document;

  function send(message) {
    try {
      chrome.runtime.sendMessage(message).catch(() => {});
    } catch {
      // Extension was reloaded; this content script is orphaned.
    }
  }

  const go = (dir) => NS.navigator.goToAdjacent(dir).catch(log);

  NS.controller = NS.createPipController({
    doc,
    mediaSession: navigator.mediaSession,
    onState: (active) => send({ type: 'INSTAPIP_STATE', active }),
    onNav: go,
  });
  NS.navigator = NS.createNavigator({ doc, controller: NS.controller });
  NS.autoScroll = NS.createAutoScroll({ doc, controller: NS.controller, navigator: NS.navigator });

  // Auto-scroll setting: toggled from the toolbar icon's right-click menu.
  const AUTO_SCROLL_KEY = 'autoScroll';
  chrome.storage.local.get(AUTO_SCROLL_KEY)
    .then((stored) => NS.autoScroll.setEnabled(stored[AUTO_SCROLL_KEY] === true))
    .catch(log);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && AUTO_SCROLL_KEY in changes) {
      NS.autoScroll.setEnabled(changes[AUTO_SCROLL_KEY].newValue === true);
    }
  });

  // A fresh page has no InstaPIP PiP. Clears a stale owner record left by
  // an earlier page in this tab (the service worker only clears a match).
  send({ type: 'INSTAPIP_STATE', active: false });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    try {
      switch (msg?.type) {
        case 'INSTAPIP_NAV':
          if (msg.dir === 1 || msg.dir === -1) go(msg.dir);
          break;
        case 'INSTAPIP_PLAYPAUSE':
          NS.controller.togglePlay();
          break;
        case 'INSTAPIP_EXIT':
          NS.controller.exit().catch(log);
          break;
        case 'INSTAPIP_TOGGLE':
          NS.controller.toggle().catch(log);
          break;
        default:
          return;
      }
    } catch (err) {
      log(err);
    }
    // Always answer so the service worker can tell "tab alive" from "tab gone".
    sendResponse({ ok: true });
  });

  // Follow manual scrolling: when a different reel starts playing on screen
  // while PiP is open, move PiP to it. 'playing' (not 'play') fires once the
  // video has data, so the PiP request won't hit readyState 0.
  // Capture phase: media events don't bubble.
  doc.addEventListener('playing', (event) => {
    try {
      const target = event.target;
      if (target?.tagName !== 'VIDEO') return;
      const { controller } = NS;
      if (!controller.isActive() || target === controller.current()) return;
      if (target !== NS.picker.findActiveVideo(doc, window.innerHeight)) return;
      controller.switchTo(target).catch(log);
    } catch (err) {
      log(err);
    }
  }, true);
})();
