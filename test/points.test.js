import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gymPoints, runPoints, homePoints, calcPoints, TIERS, tierLabel, daysLeft, isChallengeOver, totals,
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
  assert.equal(daysLeft('2026-12-16'), 1);
  assert.equal(daysLeft('2026-12-15'), 2);
  assert.equal(daysLeft('2026-12-17'), 0);
  assert.equal(isChallengeOver('2026-12-16'), false);
  assert.equal(isChallengeOver('2026-12-17'), true);
});

test('Summen', () => {
  const t = totals([
    { person: 'Alex', points: 2 }, { person: 'Sam', points: 3 }, { person: 'Alex', points: 1 },
  ], ['Alex', 'Sam']);
  assert.deepEqual(t, { Alex: 3, Sam: 3 });
});
