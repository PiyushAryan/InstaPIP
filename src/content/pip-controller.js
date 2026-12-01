// InstaPIP: Picture-in-Picture lifecycle, PiP-window buttons (Media Session),
// and keep-alive for the reel in PiP.
// Classic content script: shares the InstaPIP namespace in the isolated world.
(() => {
  'use strict';

  const NS = (globalThis.InstaPIP ??= {});
  const log = (...args) => console.warn('[InstaPIP]', ...args);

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

    const isActive = () => doc.pictureInPictureElement != null;
    // null once Chrome has closed PiP, even if no leave event reached us
    // (e.g. Instagram removed the element from the DOM).
    const current = () => (isActive() && video?.isConnected ? video : null);

    function setPlaying(target, play) {
      userPaused = !play;
      if (play) target.play().catch(log);
      else target.pause();
      if (mediaSession && target === video) mediaSession.playbackState = play ? 'playing' : 'paused';
    }

    const MEDIA_ACTIONS = ['nexttrack', 'previoustrack', 'play', 'pause'];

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
      setMediaHandler('nexttrack', () => onNav(1));
      setMediaHandler('previoustrack', () => onNav(-1));
      setMediaHandler('play', () => video && setPlaying(video, true));
      setMediaHandler('pause', () => video && setPlaying(video, false));
      mediaSession.playbackState = 'playing'; // request() just started playback
    }

    // Once PiP closes, hand media keys back to the page's default behaviour.
    function unbindMediaSession() {
      if (!mediaSession) return;
      for (const action of MEDIA_ACTIONS) setMediaHandler(action, null);
      mediaSession.playbackState = 'none';
    }

    function bindVideo(target) {
      listeners?.abort();
      listeners = new AbortController();
      const { signal } = listeners;

      // Keep-alive: Instagram may pause the reel while its tab is hidden.
      // Only resume when hidden, so pausing from the page itself still works.
      target.addEventListener('pause', () => {
        if (doc.hidden && !userPaused && doc.pictureInPictureElement === target) {
          target.play().catch(log);
        }
      }, { signal });

      target.addEventListener('leavepictureinpicture', () => {
        if (doc.pictureInPictureElement) return; // another video took over PiP
        if (video === target) {
          listeners.abort();
          listeners = null;
          video = null;
        }
        unbindMediaSession();
        onState(false);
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
      if (target.paused) target.play().catch(() => {});
      pending = target;
      try {
        await req;
      } catch (err) {
        log('PiP request failed:', err?.name ?? err);
        return false;
      } finally {
        if (pending === target) pending = null;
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

    /** Moves an open PiP window to `target`; no user gesture needed. */
    function switchTo(target) {
      if (!target || !isActive() || target === video || target === pending) {
        return Promise.resolve(false);
      }
      return request(target);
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
      const target = video ?? findActiveVideo(doc, win.innerHeight);
      if (target) setPlaying(target, target.paused);
    }

    return { isActive, current, enter, exit, toggle, switchTo, togglePlay };
  };
})();
