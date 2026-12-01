// InstaPIP: auto-scroll. When enabled, moves to the next reel each time the
// reel being watched finishes a play-through.
// Classic content script: shares the InstaPIP namespace in the isolated world.
(() => {
  'use strict';

  const NS = (globalThis.InstaPIP ??= {});
  const log = (...args) => console.warn('[InstaPIP]', ...args);

  // A loop is "finished" when playback jumps back from within this many
  // seconds of the end (capped at a quarter of the reel for very short ones).
  const END_WINDOW_S = 1;
  const MIN_JUMP_BACK_S = 0.5;

  /**
   * @param {{ doc: Document,
   *           controller: ReturnType<typeof NS.createPipController>,
   *           navigator: ReturnType<typeof NS.createNavigator> }} deps
   */
  NS.createAutoScroll = function createAutoScroll({ doc, controller, navigator }) {
    const { findActiveVideo } = NS.picker;
    const win = doc.defaultView;
    const lastTime = new WeakMap(); // video -> currentTime at its previous timeupdate
    let enabled = false;

    // The reel in PiP, or the on-screen reel when PiP is closed.
    const watched = () => controller.current() ?? findActiveVideo(doc, win.innerHeight);

    function advance(video) {
      if (!enabled || video !== watched()) return;
      navigator.goToAdjacent(1).catch(log);
    }

    // Instagram reels loop (no 'ended'), so detect the jump back to the start.
    doc.addEventListener('timeupdate', (event) => {
      const video = event.target;
      if (video?.tagName !== 'VIDEO') return;
      const now = video.currentTime;
      const before = lastTime.get(video);
      lastTime.set(video, now);
      if (!enabled || before === undefined || !Number.isFinite(video.duration)) return;
      const endWindow = Math.min(END_WINDOW_S, video.duration / 4);
      const looped = before >= video.duration - endWindow && now < before - MIN_JUMP_BACK_S;
      if (looped) advance(video);
    }, true);

    doc.addEventListener('ended', (event) => {
      if (event.target?.tagName === 'VIDEO') advance(event.target);
    }, true);

    return {
      setEnabled(value) {
        enabled = Boolean(value);
      },
    };
  };
})();
