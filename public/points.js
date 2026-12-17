// Punktesystem der Challenge – reine Funktionen, ohne DOM/Firebase.

// Die allererste Challenge gab es vor den einstellbaren Zeiträumen.
// Workouts ohne `challenge`-Feld gehören zu ihr.
export const FIRST_CHALLENGE = {
  id: 'first', start: '2026-10-22', end: '2026-12-16', cancelled: false, createdAt: 0,
};

export const TYPES = {
  gym: { label: 'Gym', emoji: '🏋️', question: 'Wie lange?' },
  run: { label: 'Joggen', emoji: '🏃', question: 'Wie weit?' },
  football: { label: 'Fußballtraining', emoji: '⚽', question: null },
  home: { label: 'Home-Workout', emoji: '🏠', question: 'Wie lange?' },
};

// Auswahlstufen laut Regelwerk. `value` ist ein Vertreter der Stufe
// (wird gespeichert), die Punkte kommen aus calcPoints.
const runTiers = [
  ['2–4,9 km', 2], ['5–7,4 km', 5], ['7,5–9,9 km', 7.5], ['10–14,9 km', 10],
  ['15–19,9 km', 15], ['20–24,9 km', 20], ['25–29,9 km', 25], ['30–34,9 km', 30],
  ['35–39,9 km', 35], ['40–44,9 km', 40],
];

export const TIERS = {
  gym: [['unter 45 min', 1], ['45–75 min', 45], ['über 75 min', 76]],
  run: runTiers,
  home: [['15 min', 15], ['30 min', 30], ['45 min oder mehr', 45]],
};

export function tierLabel(type, value) {
  return TIERS[type]?.find(([, v]) => v === value)?.[0] ?? null;
}

const RUN_STEPS = [
  [20, 6],
  [15, 5],
  [10, 4],
  [7.5, 3],
  [5, 2],
  [2, 1],
];

export function gymPoints(minutes) {
  if (!(minutes > 0)) return 0;
  if (minutes < 45) return 1;
  if (minutes <= 75) return 2;
  return 3;
}

export function runPoints(km) {
  if (!(km > 0)) return 0;
  // Rundungsfehler bei Kommazahlen wie 7.5 vermeiden
  const d = Math.round(km * 1000) / 1000;
  if (d > 20) return 6 + Math.floor((d - 20) / 5);
  for (const [min, pts] of RUN_STEPS) {
    if (d >= min) return pts;
  }
  return 0;
}

export function homePoints(minutes) {
  if (minutes >= 45) return 3;
  if (minutes >= 30) return 2;
  if (minutes >= 15) return 1;
  return 0;
}

export function calcPoints(type, value) {
  switch (type) {
    case 'gym': return gymPoints(value);
    case 'run': return runPoints(value);
    case 'football': return 2;
    case 'home': return homePoints(value);
    default: return 0;
  }
}

// Lokales Datum als YYYY-MM-DD
export function isoDate(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + n));
}

// Tage von a bis b (b - a)
export function dayDiff(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

const millis = (c) => (c == null ? Infinity : typeof c === 'number' ? c : c.toMillis());

// Aktuelle Challenge = die zuletzt angelegte. Ohne angelegte gilt die erste.
export function currentChallenge(challenges) {
  if (!challenges.length) return FIRST_CHALLENGE;
  return [...challenges].sort((a, b) => millis(b.createdAt) - millis(a.createdAt))[0];
}

// Alle Challenges außer der aktuellen, neueste zuerst
export function pastChallenges(challenges) {
  const cur = currentChallenge(challenges);
  const all = challenges.some((c) => c.id === FIRST_CHALLENGE.id) ? challenges : [FIRST_CHALLENGE, ...challenges];
  return all.filter((c) => c.id !== cur.id).sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
}

// 'upcoming' | 'running' | 'over' | 'cancelled'
export function challengeStatus(c, today = isoDate()) {
  if (c.cancelled) return 'cancelled';
  if (today < c.start) return 'upcoming';
  if (today > c.end) return 'over';
  return 'running';
}

// Verbleibende Tage inklusive heute (der letzte Tag selbst zählt als 1)
export function daysLeft(end, today = isoDate()) {
  return Math.max(0, dayDiff(today, end) + 1);
}

export function workoutsOf(workouts, challengeId) {
  return workouts.filter((w) => (w.challenge ?? FIRST_CHALLENGE.id) === challengeId);
}

// Gültiger Zeitraum für eine neue Challenge
export function validRange(start, end) {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  return re.test(start ?? '') && re.test(end ?? '') && start <= end;
}

export function totals(workouts, people) {
  const t = Object.fromEntries(people.map((p) => [p, 0]));
  for (const w of workouts) {
    if (w.person in t) t[w.person] += Number(w.points) || 0;
  }
  return t;
}
