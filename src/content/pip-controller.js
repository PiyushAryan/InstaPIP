// InstaPIP: Picture-in-Picture lifecycle, PiP-window buttons (Media Session),
// and keep-alive for the reel in PiP.
// Classic content script: shares the InstaPIP namespace in the isolated world.
(() => {
  'use strict';

  const NS = (globalThis.InstaPIP ??= {});
  const log = (...args) => console.warn('[InstaPIP]', ...args);

  const KEEP_ALIVE_MAX_RESUMES = 3; // automatic resumes allowed…
  const KEEP_ALIVE_WINDOW_MS = 5000; // …within this many milliseconds

  /**
   * @param {{ doc: Document, mediaSession?: MediaSession,
   *           onState: (active: boolean) => void,
   *           onNav: (dir: 1 | -1) => void }} deps
   */
  NS.createPipController = function createPipController({ doc, mediaSession, onState, onNav }) {
    const { findActiveVideo } = NS.picker;
    const win = doc.defaultView;

    let video = null; // the video InstaPIP put in PiP
    let pending = null; // a video whose PiP request is in flight
    let listeners = null; // AbortController for `video`'s listeners
    let userPaused = false; // last play/pause intent came from the user
    let switchChain = Promise.resolve(); // serialises switchTo() requests
    let latestSwitch = null; // newest switchTo() target; older queued ones are dropped

    const isActive = () => doc.pictureInPictureElement != null;
    // null once Chrome has closed PiP, even if no leave event reached us
    // (e.g. Instagram removed the element from the DOM).
    const current = () => (isActive() && video?.isConnected ? video : null);

    // ---- Media Session (PiP-window buttons and hardware media keys) -------

    function syncPlaybackState() {
      if (mediaSession && video) mediaSession.playbackState = video.paused ? 'paused' : 'playing';
    }

    function setPlaying(target, play) {
      userPaused = !play;
      if (play) target.play().catch(log);
      else target.pause();
    }

    // Runs a handler only while InstaPIP still owns PiP; otherwise releases
    // the handlers (covers PiP closing without a leave event reaching us).
    const whileOwned = (fn) => () => {
      if (!current()) {
        release();
        return;
      }
      fn();
    };

    const MEDIA_HANDLERS = {
      nexttrack: whileOwned(() => onNav(1)),
      previoustrack: whileOwned(() => onNav(-1)),
      play: whileOwned(() => setPlaying(video, true)),
      pause: whileOwned(() => setPlaying(video, false)),
    };

    function setMediaHandler(action, handler) {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // Action not supported by this browser; ignore.
      }
    }

    // Set on every enter/switch: Instagram may register its own handlers.
    function bindMediaSession() {
      if (!mediaSession) return;
      for (const [action, handler] of Object.entries(MEDIA_HANDLERS)) setMediaHandler(action, handler);
      syncPlaybackState();
    }

    // Clears InstaPIP's handlers when its PiP ends. Instagram's own handlers,
    // if it had any, are not restored: the API can't read them back.
    function unbindMediaSession() {
      if (!mediaSession) return;
      for (const action of Object.keys(MEDIA_HANDLERS)) setMediaHandler(action, null);
      mediaSession.playbackState = 'none';
    }

    // ---- Ownership --------------------------------------------------------

    function release() {
      if (!video && !listeners) return;
      listeners?.abort();
      listeners = null;
      video = null;
      unbindMediaSession();
      onState(false);
    }

    function bindVideo(target) {
      listeners?.abort();
      listeners = new AbortController();
      const { signal } = listeners;

      target.addEventListener('play', syncPlaybackState, { signal });

      // Keep-alive: backup for visibility-shim.js in case Instagram still
      // pauses the reel while its tab is hidden. Only resumes when hidden, so
      // pausing from the page itself still works. Capped so it can never get
      // into a play/pause loop with Instagram.
      const resumes = [];
      target.addEventListener('pause', () => {
        syncPlaybackState();
        if (!doc.hidden || userPaused || doc.pictureInPictureElement !== target) return;
        const now = Date.now();
        while (resumes.length && now - resumes[0] > KEEP_ALIVE_WINDOW_MS) resumes.shift();
        if (resumes.length >= KEEP_ALIVE_MAX_RESUMES) {
          log('Instagram keeps pausing this reel in the background; not resuming again.');
          return;
        }
        resumes.push(now);
        target.play().catch(log);
      }, { signal });

      // Fires when PiP closes or another element takes it. Only a switch
      // InstaPIP itself started keeps ownership.
      target.addEventListener('leavepictureinpicture', () => {
        const now = doc.pictureInPictureElement;
        if (now && now === pending) return;
        release();
      }, { signal });
    }

    // requestPictureInPicture() is called before any await so the user
    // gesture from toggle.js is still active.
    async function request(target) {
      target.removeAttribute('disablepictureinpicture');
      target.disablePictureInPicture = false;
      let req;
      try {
        req = target.requestPictureInPicture();
      } catch (err) {
        log('PiP request failed:', err?.name ?? err);
        return false;
      }
      pending = target;
      if (target.paused) target.play().catch(() => {});
      try {
        await req;
      } catch (err) {
        log('PiP request failed:', err?.name ?? err);
        return false;
      } finally {
        if (pending === target) pending = null;
      }
      if (doc.pictureInPictureElement !== target) {
        // Something else took PiP while this request was in flight.
        if (video && doc.pictureInPictureElement !== video) release();
        return false;
      }
      video = target;
      userPaused = false;
      bindVideo(target);
      bindMediaSession();
      onState(true);
      return true;
    }

    /** @returns {Promise<boolean>} */
    function enter(target) {
      if (!target) return Promise.resolve(false);
      return request(target);
    }

    /**
     * Moves an open PiP window to `target`; no user gesture needed.
     * Requests run one at a time; a queued request is dropped when a newer
     * target arrives (e.g. fast manual scrolling).
     * @returns {Promise<boolean>} whether PiP ended up on `target`
     */
    function switchTo(target) {
      if (!target || !isActive()) return Promise.resolve(false);
      if (target === video) return Promise.resolve(true);
      latestSwitch = target;
      const run = switchChain.then(() => {
        if (latestSwitch !== target) return false;
        if (target === video) return true;
        if (!isActive()) return false;
        return request(target);
      });
      switchChain = run.catch(() => false);
      return run;
    }

    async function exit() {
      if (!isActive()) return;
      try {
        await doc.exitPictureInPicture();
      } catch (err) {
        log('exit failed:', err?.name ?? err);
      }
    }

    /** @returns {Promise<boolean>} whether PiP is active afterwards */
    async function toggle() {
      if (isActive()) {
        await exit();
        return false;
      }
      return enter(findActiveVideo(doc, win.innerHeight));
    }

    /** Play/pause the PiP reel, or the on-screen reel when PiP is closed. */
    function togglePlay() {
      const target = current() ?? findActiveVideo(doc, win.innerHeight);
      if (target) setPlaying(target, target.paused);
    }

    return { isActive, current, enter, exit, toggle, switchTo, togglePlay };
  };
})();
