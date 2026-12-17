import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gymPoints, runPoints, homePoints, calcPoints, TIERS, tierLabel, daysLeft, totals,
  FIRST_CHALLENGE, currentChallenge, pastChallenges, challengeStatus, workoutsOf, addDays, dayDiff, validRange,
} from '../public/points.js';

test('Gym', () => {
  assert.equal(gymPoints(0), 0);
  assert.equal(gymPoints(30), 1);
  assert.equal(gymPoints(44), 1);
  assert.equal(gymPoints(45), 2);
  assert.equal(gymPoints(75), 2);
  assert.equal(gymPoints(76), 3);
  assert.equal(gymPoints(120), 3);
});

test('Joggen', () => {
  const cases = [
    [1.9, 0], [2, 1], [3, 1], [4.9, 1], [5, 2], [7.4, 2], [7.5, 3],
    [9.99, 3], [10, 4], [14.9, 4], [15, 5], [19.9, 5], [20, 6],
    [24.9, 6], [25, 7], [29.9, 7], [30, 8], [42.2, 10],
  ];
  for (const [km, pts] of cases) assert.equal(runPoints(km), pts, `${km} km`);
});

test('Home-Workout', () => {
  const cases = [[10, 0], [14, 0], [15, 1], [29, 1], [30, 2], [44, 2], [45, 3], [60, 3]];
  for (const [min, pts] of cases) assert.equal(homePoints(min), pts, `${min} min`);
});

test('Fußball', () => {
  assert.equal(calcPoints('football'), 2);
});

test('Auswahlstufen', () => {
  const pts = (type) => TIERS[type].map(([, v]) => calcPoints(type, v));
  assert.deepEqual(pts('gym'), [1, 2, 3]);
  assert.deepEqual(pts('home'), [1, 2, 3]);
  assert.deepEqual(pts('run'), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(tierLabel('run', 7.5), '7,5–9,9 km');
  assert.equal(tierLabel('gym', 99), null);
});

test('Challenge-Zeitraum', () => {
  const c = { start: '2026-10-22', end: '2026-12-16', cancelled: false };
  assert.equal(daysLeft(c.end, '2026-12-16'), 1);
  assert.equal(daysLeft(c.end, '2026-12-15'), 2);
  assert.equal(daysLeft(c.end, '2026-12-17'), 0);
  assert.equal(challengeStatus(c, '2026-10-21'), 'upcoming');
  assert.equal(challengeStatus(c, '2026-10-22'), 'running');
  assert.equal(challengeStatus(c, '2026-12-16'), 'running');
  assert.equal(challengeStatus(c, '2026-12-17'), 'over');
  assert.equal(challengeStatus({ ...c, cancelled: true }, '2026-11-01'), 'cancelled');
});

test('Datumshilfen', () => {
  assert.equal(addDays('2026-12-17', 27), '2027-01-13');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(dayDiff('2026-12-17', '2027-01-13'), 27);
  assert.equal(validRange('2026-12-17', '2026-12-17'), true);
  assert.equal(validRange('2026-12-18', '2026-12-17'), false);
  assert.equal(validRange('2026-12-17', ''), false);
});

test('Aktuelle und frühere Challenges', () => {
  assert.equal(currentChallenge([]), FIRST_CHALLENGE);
  assert.deepEqual(pastChallenges([]), []);
  const a = { id: 'a', start: '2026-12-17', end: '2027-01-31', createdAt: 100 };
  const b = { id: 'b', start: '2027-02-01', end: '2027-03-31', createdAt: null }; // gerade angelegt
  assert.equal(currentChallenge([a]).id, 'a');
  assert.equal(currentChallenge([a, b]).id, 'b');
  assert.deepEqual(pastChallenges([a, b]).map((c) => c.id), ['a', 'first']);
  const ws = [{ id: 1 }, { id: 2, challenge: 'a' }, { id: 3, challenge: 'first' }];
  assert.deepEqual(workoutsOf(ws, 'first').map((w) => w.id), [1, 3]);
  assert.deepEqual(workoutsOf(ws, 'a').map((w) => w.id), [2]);
});

test('Summen', () => {
  const t = totals([
    { person: 'Alex', points: 2 }, { person: 'Sam', points: 3 }, { person: 'Alex', points: 1 },
  ], ['Alex', 'Sam']);
  assert.deepEqual(t, { Alex: 3, Sam: 3 });
});
