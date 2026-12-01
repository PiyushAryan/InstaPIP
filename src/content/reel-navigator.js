// InstaPIP: moves to the next/previous reel and carries PiP along.
// Classic content script: shares the InstaPIP namespace in the isolated world.
(() => {
  'use strict';

  const NS = (globalThis.InstaPIP ??= {});
  const log = (...args) => console.warn('[InstaPIP]', ...args);

  const NEW_REEL_TIMEOUT_MS = 1500;
  const METADATA_TIMEOUT_MS = 3000;
  const POLL_MS = 100;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Resolves once the video has metadata (requestPictureInPicture rejects
  // with InvalidStateError while readyState is 0), or after the timeout.
  function whenLoaded(video, timeout) {
    if (video.readyState > 0) return Promise.resolve(true);
    return new Promise((resolve) => {
      const done = (ok) => {
        clearTimeout(timer);
        video.removeEventListener('loadedmetadata', onLoaded);
        resolve(ok);
      };
      const onLoaded = () => done(true);
      const timer = setTimeout(() => done(false), timeout);
      video.addEventListener('loadedmetadata', onLoaded);
    });
  }

  function scrollParent(el) {
    for (let node = el?.parentElement; node; node = node.parentElement) {
      const { overflowY } = getComputedStyle(node);
      if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) {
        return node;
      }
    }
    return null;
  }

  /** @param {{ doc: Document, controller: ReturnType<typeof NS.createPipController> }} deps */
  NS.createNavigator = function createNavigator({ doc, controller }) {
    const { findActiveVideo, findAdjacentVideo } = NS.picker;
    const win = doc.defaultView;
    let busy = false;

    // Instagram's own autoplay doesn't run reliably in a hidden tab, so play explicitly.
    // If PiP can't follow, pause the new reel so it doesn't play over the PiP
    // reel; PiP stays where it was and pressing again retries the same reel.
    async function settleOn(target) {
      target.play().catch(log);
      if (!controller.isActive()) return true;
      const loaded = await whenLoaded(target, METADATA_TIMEOUT_MS);
      const switched = loaded && (await controller.switchTo(target));
      if (!switched && controller.current() !== target) {
        target.pause();
        log(loaded ? 'PiP could not move to this reel.' : 'Reel did not load in time.', 'Press again to retry.');
        return false;
      }
      return true;
    }

    async function waitForNewReel(from) {
      const deadline = Date.now() + NEW_REEL_TIMEOUT_MS;
      while (Date.now() < deadline) {
        await sleep(POLL_MS);
        const candidate = findActiveVideo(doc, win.innerHeight, { includeUnloaded: true });
        if (candidate && candidate !== from) return candidate;
      }
      return null;
    }

    /** @param {1 | -1} dir  @returns {Promise<boolean>} whether it moved */
    async function goToAdjacent(dir) {
      if (busy) return false;
      busy = true;
      try {
        const from = controller.current() ?? findActiveVideo(doc, win.innerHeight);
        if (!from) return false;

        const to = findAdjacentVideo(doc, from, dir);
        if (to) {
          to.scrollIntoView({ block: 'center', behavior: 'instant' });
          return await settleOn(to);
        }

        // Instagram may not have rendered the next <video> yet: scroll one
        // screen in the reel list and wait for a new reel to appear.
        const scroller = scrollParent(from);
        const top = dir * (scroller ? scroller.clientHeight : win.innerHeight);
        (scroller ?? win).scrollBy({ top, behavior: 'instant' });
        const next = await waitForNewReel(from);
        if (!next) return false;
        return await settleOn(next);
      } finally {
        busy = false;
      }
    }

    return { goToAdjacent };
  };
})();
