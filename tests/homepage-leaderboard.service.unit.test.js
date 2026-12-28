const test = require('node:test');
const assert = require('node:assert/strict');

const { getHomepageLeaderboardSlides } = require('../src/services/leaderboard.service');

const NOW = new Date('2026-12-28T04:00:00Z');

function card(slug, overrides = {}) {
  return {
    slug,
    title: `Event ${slug}`,
    leaderboardVisibility: 'public',
    verifiedCount: 0,
    modeLabel: 'Virtual',
    distanceLabel: '10K',
    eventStartAt: '2026-12-01T00:00:00Z',
    eventEndAt: '2026-12-31T15:00:00Z',
    registrationOpenAt: '2026-11-01T00:00:00Z',
    registrationCloseAt: '2026-12-30T15:00:00Z',
    ...overrides
  };
}

function entry(rank, overrides = {}) {
  return {
    rank,
    runnerName: `Runner ${rank}`,
    timeLabel: `00:4${rank}:00`,
    paceLabel: `4:${rank}0/km`,
    status: 'verified',
    updatedAt: new Date('2026-12-20T08:00:00Z'),
    ...overrides
  };
}

function board(overrides = {}) {
  return {
    settings: { type: 'race_result', visibility: 'public' },
    rankingExplanation: 'Ranked by fastest verified time.',
    groups: [
      { key: '5K', label: '5K', stats: { verifiedEntries: 1 }, entries: [entry(1, { runnerName: 'Five K.' })] },
      {
        key: '10K',
        label: '10K',
        stats: { verifiedEntries: 7 },
        entries: [1, 2, 3, 4, 5, 6, 7].map((rank) => entry(rank))
          .concat({ rank: null, runnerName: 'Pending Runner', status: 'pending_review' })
      }
    ],
    ...overrides
  };
}

test('standings slides show the top five verified entries from the strongest group', async () => {
  const [slide] = await getHomepageLeaderboardSlides({
    now: NOW,
    candidates: [card('race', { verifiedCount: 8 })],
    loadLeaderboard: async () => board()
  });

  assert.equal(slide.type, 'standings');
  assert.equal(slide.categoryLabel, '10K');
  assert.deepEqual(slide.entries.map((item) => item.rank), [1, 2, 3, 4, 5]);
  assert.equal(slide.entries[0].primaryMetric, '00:41:00');
  assert.equal(slide.href, '/events/race/leaderboard?distance=10K');
  assert.equal(slide.isRegistrationOpen, true);
});

test('accumulated standings keep distance and activity counts', async () => {
  const [slide] = await getHomepageLeaderboardSlides({
    now: NOW,
    candidates: [card('distance', { verifiedCount: 2 })],
    loadLeaderboard: async () => board({
      settings: { type: 'accumulated_challenge', visibility: 'public' },
      groups: [{
        key: '100K',
        label: '100K',
        stats: { verifiedEntries: 2 },
        entries: [
          { rank: 1, runnerName: 'A', distanceLabel: '82.4 km', activityCount: 8, status: 'verified' },
          { rank: 2, runnerName: 'B', distanceLabel: '74 km', activityCount: 1, status: 'verified' }
        ]
      }]
    })
  });

  assert.equal(slide.entries[0].primaryMetric, '82.4 km');
  assert.equal(slide.entries[0].secondaryMetric, '8 activities');
  assert.equal(slide.entries[1].secondaryMetric, '1 activity');
});

test('events without verified results become event slides without loading standings', async () => {
  const slides = await getHomepageLeaderboardSlides({
    now: NOW,
    candidates: [
      card('open'),
      card('closed', { registrationCloseAt: '2026-12-10T00:00:00Z' })
    ],
    loadLeaderboard: async () => assert.fail('must not load standings')
  });

  const bySlug = Object.fromEntries(slides.map((slide) => [slide.eventSlug, slide]));
  assert.equal(bySlug.open.type, 'event');
  assert.equal(bySlug.open.isRegistrationOpen, true);
  assert.equal(bySlug.open.lifecycle, 'active');
  assert.match(bySlug.open.registrationHelper, /Registration closes/);
  assert.equal(bySlug.closed.isRegistrationOpen, false);
  assert.equal(bySlug.closed.isRegistrationClosed, true);
});

test('slides order active results, active events, then upcoming by start date, up to the limit', async () => {
  const candidates = [
    card('upcoming-late', { eventStartAt: '2027-02-01T00:00:00Z', eventEndAt: null }),
    card('upcoming-soon', { eventStartAt: '2027-01-01T00:00:00Z', eventEndAt: '2027-12-31T00:00:00Z' }),
    card('active-empty'),
    card('active-results', { verifiedCount: 3 })
  ];
  const load = { now: NOW, candidates, loadLeaderboard: async () => board() };

  const all = await getHomepageLeaderboardSlides(load);
  assert.deepEqual(all.map((slide) => slide.eventSlug), ['active-results', 'active-empty', 'upcoming-soon', 'upcoming-late']);
  assert.deepEqual(all.map((slide) => slide.lifecycleLabel), ['Active', 'Active', 'Upcoming', 'Upcoming']);

  const limited = await getHomepageLeaderboardSlides({ ...load, slideLimit: 2 });
  assert.deepEqual(limited.map((slide) => slide.eventSlug), ['active-results', 'active-empty']);
});

test('private and finished events are excluded, including visibility changed at load time', async () => {
  const slides = await getHomepageLeaderboardSlides({
    now: NOW,
    candidates: [
      card('registered', { leaderboardVisibility: 'registered_only', verifiedCount: 9 }),
      card('private', { leaderboardVisibility: 'private_until_published' }),
      card('finished', { eventEndAt: '2026-12-27T00:00:00Z', verifiedCount: 9 }),
      card('changed', { verifiedCount: 2 })
    ],
    loadLeaderboard: async (slug) => {
      assert.equal(slug, 'changed');
      return board({ settings: { type: 'race_result', visibility: 'registered_only' } });
    }
  });
  assert.deepEqual(slides, []);
});

test('one failed leaderboard drops only its own slide', async () => {
  const slides = await getHomepageLeaderboardSlides({
    now: NOW,
    candidates: [card('broken', { verifiedCount: 2 }), card('healthy', { verifiedCount: 2 })],
    loadLeaderboard: async (slug) => {
      if (slug === 'broken') throw new Error('database unavailable');
      return board();
    }
  });
  assert.deepEqual(slides.map((slide) => slide.eventSlug), ['healthy']);
});

test('verified results with no publishable standings do not claim there are no results', async () => {
  const [slide] = await getHomepageLeaderboardSlides({
    now: NOW,
    candidates: [card('withheld', { verifiedCount: 2 })],
    loadLeaderboard: async () => board({ groups: [] })
  });
  assert.equal(slide.type, 'event');
  assert.equal(slide.hasVerifiedResults, true);
});

test('no qualifying events returns an empty list', async () => {
  assert.deepEqual(await getHomepageLeaderboardSlides({ now: NOW, candidates: [] }), []);
});
