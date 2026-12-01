// InstaPIP: runs in Instagram's own JS world (manifest "world": "MAIN") at
// document_start, before Instagram's scripts.
//
// Instagram pauses its video when the tab is hidden or the window loses
// focus. While a video is in Picture-in-Picture, this script makes the page
// believe it is still visible and focused, so the PiP reel keeps playing.
// When nothing is in PiP, everything behaves normally.
(() => {
  'use strict';

  const proto = Document.prototype;
  const descriptor = (name) => Object.getOwnPropertyDescriptor(proto, name);

  // Capture the real implementations before overriding anything.
  const realPipElement = descriptor('pictureInPictureElement')?.get;
  const realHidden = descriptor('hidden')?.get;
  const realHasFocus = proto.hasFocus;

  const inPip = (doc) => {
    try {
      return realPipElement ? realPipElement.call(doc) != null : false;
    } catch {
      return false;
    }
  };
  const reallyHidden = (doc) => (realHidden ? realHidden.call(doc) : false);

  // While PiP is open, report "visible"; otherwise defer to the real getter.
  function overrideGetter(name, valueInPip) {
    const original = descriptor(name);
    if (!original?.get) return;
    Object.defineProperty(proto, name, {
      configurable: true,
      enumerable: original.enumerable,
      get() {
        return inPip(this) ? valueInPip : original.get.call(this);
      },
    });
  }

  overrideGetter('hidden', false);
  overrideGetter('visibilityState', 'visible');
  overrideGetter('webkitHidden', false);
  overrideGetter('webkitVisibilityState', 'visible');

  proto.hasFocus = function hasFocus() {
    return inPip(this) || realHasFocus.call(this);
  };

  // Registered at document_start in the capture phase on window, so this runs
  // before any listener Instagram adds and can stop the event reaching it.
  function swallowWhileInPip(event) {
    if (!inPip(document)) return;
    // "Became visible again" is harmless; let it through.
    if (event.type.endsWith('visibilitychange') && !reallyHidden(document)) return;
    event.stopImmediatePropagation();
  }

  window.addEventListener('visibilitychange', swallowWhileInPip, true);
  window.addEventListener('webkitvisibilitychange', swallowWhileInPip, true);
  window.addEventListener('blur', swallowWhileInPip, true);
})();
