'use strict';

// Keeps the homepage boards current: one conditional request about every 30 seconds while
// the board is on screen in a visible tab. Carousel rotation makes no requests.
(function () {
  const INTERVAL_MS = 30000;
  const JITTER_MS = 5000;
  const MAX_BACKOFF_MS = 5 * 60 * 1000;
  const TIMEOUT_MS = 10000;

  // The scheduling rules, kept free of the DOM so they can be tested with fake timers.
  function createPoller({ request, apply, isActive, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout, random = Math.random }) {
    let timer = null;
    let inFlight = false;
    let failures = 0;
    let etag = '';
    let lastAttempt = now();

    const delay = () => (failures
      ? Math.min(MAX_BACKOFF_MS, INTERVAL_MS * 2 ** failures)
      : INTERVAL_MS + Math.round((random() * 2 - 1) * JITTER_MS));

    const schedule = (wait = delay()) => {
      clearTimer(timer);
      timer = isActive() ? setTimer(run, wait) : null;
    };

    async function run() {
      if (inFlight || !isActive()) return;
      inFlight = true;
      lastAttempt = now();
      try {
        const result = await request(etag);
        if (result.status === 200) {
          etag = result.etag || '';
          apply(result.data);
        } else if (result.status !== 304) {
          throw new Error(`status ${result.status}`);
        }
        failures = 0;
      } catch {
        failures += 1;
      } finally {
        inFlight = false;
        schedule();
      }
    }

    return {
      // Call when visibility changes: pause, or catch up at once if the data is stale.
      sync() {
        if (!isActive()) {
          clearTimer(timer);
          timer = null;
        } else if (now() - lastAttempt >= INTERVAL_MS && !failures) {
          clearTimer(timer);
          run();
        } else {
          schedule();
        }
      },
      start: () => schedule()
    };
  }

  function applyStandings(board, data) {
    const slides = Array.from(board.querySelectorAll('[data-leaderboard-slide][data-event-slug]'));
    slides.forEach((slide) => {
      const body = slide.querySelector('.home-leaderboard-table tbody');
      if (!body) return;
      const update = data.standings.find((item) => item.eventSlug === slide.dataset.eventSlug);
      const note = slide.querySelector('[data-my-standing-note]');
      if (!update) {
        // No longer public, or nothing verified any more: remove what was shown.
        body.replaceChildren();
        delete slide.dataset.ownStanding;
        if (note) note.hidden = true;
        const updated = slide.querySelector('.home-leaderboard-updated');
        if (updated) updated.textContent = 'Standings are not available right now.';
        return;
      }
      // A slide showing the runner's own standing is refreshed by that request instead.
      if (slide.dataset.ownStanding !== '1') {
        body.replaceChildren(...update.entries.map((entry) => buildStandingRow(entry, false)));
        slide.dataset.groupKey = update.categoryKey;
      }
      const time = slide.querySelector('.home-leaderboard-updated time');
      if (time && update.lastUpdatedAt) {
        time.dateTime = update.lastUpdatedAt;
        time.textContent = update.lastUpdatedLabel;
      }
    });
  }

  function initBoard(board) {
    let onScreen = true;
    let version = '';
    const poller = createPoller({
      isActive: () => !document.hidden && onScreen,
      request: async (etag) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
        try {
          const response = await fetch('/api/public/homepage-leaderboards', {
            headers: etag ? { Accept: 'application/json', 'If-None-Match': etag } : { Accept: 'application/json' },
            cache: 'no-store',
            signal: controller.signal
          });
          return {
            status: response.status,
            etag: response.headers.get('ETag'),
            data: response.status === 200 ? await response.json() : null
          };
        } finally {
          clearTimeout(timeout);
        }
      },
      apply: (data) => {
        const changed = version && version !== data.version;
        version = data.version;
        applyStandings(board, data);
        if (changed && board.hasAttribute('data-my-standings')) {
          loadMyStandings(board, () => {
            board.removeAttribute('data-my-standings');
            board.querySelectorAll('[data-my-standing-note]').forEach((note) => { note.hidden = true; });
            board.querySelectorAll('[data-own-standing]').forEach((slide) => { delete slide.dataset.ownStanding; });
            applyStandings(board, data);
          });
        }
      }
    });

    document.addEventListener('visibilitychange', () => poller.sync());
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        poller.sync();
      }).observe(board);
    }
    poller.start();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createPoller, INTERVAL_MS, MAX_BACKOFF_MS };
  } else {
    document.querySelectorAll('[data-live-refresh]').forEach(initBoard);
  }
})();
