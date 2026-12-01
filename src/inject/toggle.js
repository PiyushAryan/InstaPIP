// InstaPIP: injected by the service worker on a toolbar click or ⌃⇧P.
// Runs synchronously in the content scripts' isolated world, so the user
// gesture is still active when the controller requests Picture-in-Picture.
(() => {
  'use strict';
  const controller = globalThis.InstaPIP?.controller;
  if (!controller) {
    console.warn('[InstaPIP] not ready on this page; refresh the tab.');
    return;
  }
  controller.toggle().catch((err) => console.warn('[InstaPIP]', err));
})();
