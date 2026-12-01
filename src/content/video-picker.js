// InstaPIP: finds the reel <video> on screen and its neighbours.
// Classic content script: shares the InstaPIP namespace in the isolated world.
(() => {
  'use strict';

  const hasSize = (rect) => rect.width > 0 && rect.height > 0;

  /**
   * The <video> with the largest visible height inside [0, viewportHeight].
   * Ties go to a playing video. Videos with no data (readyState 0) are skipped
   * unless opts.includeUnloaded is set.
   * @returns {HTMLVideoElement | null}
   */
  function findActiveVideo(doc, viewportHeight, opts = {}) {
    let best = null;
    let bestVisible = 0;
    for (const video of doc.querySelectorAll('video')) {
      if (video.readyState === 0 && !opts.includeUnloaded) continue;
      const rect = video.getBoundingClientRect();
      if (!hasSize(rect)) continue;
      const visible = Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0);
      if (visible <= 0) continue;
      const winsTie = visible === bestVisible && !video.paused && best?.paused;
      if (visible > bestVisible || winsTie) {
        best = video;
        bestVisible = visible;
      }
    }
    return best;
  }

  /**
   * The next (dir = 1) or previous (dir = -1) sized <video> in document order.
   * @returns {HTMLVideoElement | null} null at either end or if `current` left the DOM
   */
  function findAdjacentVideo(doc, current, dir) {
    const videos = [...doc.querySelectorAll('video')];
    const index = videos.indexOf(current);
    if (index === -1) return null;
    for (let i = index + dir; i >= 0 && i < videos.length; i += dir) {
      if (hasSize(videos[i].getBoundingClientRect())) return videos[i];
    }
    return null;
  }

  (globalThis.InstaPIP ??= {}).picker = { findActiveVideo, findAdjacentVideo };
})();
