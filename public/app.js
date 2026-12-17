import {
  TYPES, TIERS, calcPoints, tierLabel, isoDate, addDays, dayDiff, daysLeft, totals,
  currentChallenge, pastChallenges, challengeStatus, workoutsOf, validRange,
} from './points.js';
import { createStore, isDemo } from './store.js';
import { PEOPLE } from './config.js';

const ME_KEY = 'challenge-me';
const app = document.getElementById('app');

const state = {
  me: loadMe(),
  view: 'home',
  workouts: [],
  challenges: [],
  loaded: false,
  chLoaded: false,
  error: null,
  form: null,
};

let store;

function loadMe() {
  try {
    const v = localStorage.getItem(ME_KEY);
    return PEOPLE.includes(v) ? v : null;
  } catch { return null; }
}

function saveMe(name) {
  state.me = name;
  try {
    if (name) localStorage.setItem(ME_KEY, name);
    else localStorage.removeItem(ME_KEY);
  } catch {}
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

// CSS-Klasse je Person (Farbe): erste Person p0 = blau, zweite p1 = pink
const pc = (name) => `p${PEOPLE.indexOf(name)}`;

const fmtPts = (n) => `${n} ${n === 1 ? 'Punkt' : 'Punkte'}`;

const toDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

function fmtDate(iso) {
  return toDate(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
}

// "22. Okt. – 16. Dez. 2026"
function fmtRange(start, end) {
  const f = (iso, year) => toDate(iso).toLocaleDateString('de-DE',
    { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${f(start, !sameYear)} – ${f(end, true)}`;
}

const fmtDays = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;

const cur = () => currentChallenge(state.challenges);

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2300);
}

function createdMillis(w) {
  const c = w.createdAt;
  if (!c) return Infinity; // gerade erst gespeichert, Server-Zeit fehlt noch
  return typeof c === 'number' ? c : c.toMillis();
}

function sortedWorkouts(list) {
  return [...list].sort((a, b) =>
    b.date.localeCompare(a.date) || createdMillis(b) - createdMillis(a));
}

// ---------- Screens ----------

function renderWho() {
  app.innerHTML = `
    <main class="screen who">
      <h1>Sport-Challenge 💪</h1>
      <p class="sub">Wer bist du? Das wird auf diesem Gerät gespeichert.</p>
      <div class="who-buttons">
        ${PEOPLE.map((p) => `<button class="who-btn ${pc(p)}" data-me="${esc(p)}">Ich bin ${esc(p)}</button>`).join('')}
      </div>
    </main>`;
}

function resultLine(t) {
  const [a, b] = PEOPLE;
  return `${esc(a)} ${t[a]} : ${t[b]} ${esc(b)}`;
}

function renderHome() {
  const c = cur();
  const st = challengeStatus(c);
  const ws = workoutsOf(state.workouts, c.id);
  const t = totals(ws, PEOPLE);
  const [a, b] = PEOPLE;
  const leader = t[a] === t[b] ? null : (t[a] > t[b] ? a : b);
  const finished = st === 'over' || st === 'cancelled';

  let status;
  if (st === 'over') {
    status = `<div class="status done">${leader ? `🏆 ${esc(leader)} gewinnt die Challenge!` : '🤝 Unentschieden!'}</div>`;
  } else if (st === 'cancelled') {
    status = `<div class="status done muted">Challenge abgebrochen</div>`;
  } else if (st === 'upcoming') {
    const n = dayDiff(isoDate(), c.start);
    status = `
      <div class="status">
        <span>Startet ${n === 1 ? '<strong>morgen</strong>' : `in <strong>${n}</strong> Tagen`}</span>
        <span>${esc(fmtDate(c.start))}</span>
      </div>`;
  } else {
    const diff = Math.abs(t[a] - t[b]);
    const left = daysLeft(c.end);
    status = `
      <div class="status">
        <span>${leader ? `${esc(leader)} liegt <strong>${diff}</strong> vorne` : 'Gleichstand'}</span>
        <span>${left === 1 ? '<strong>Letzter</strong> Tag' : `<strong>${left}</strong> Tage übrig`}</span>
      </div>`;
  }

  const list = sortedWorkouts(ws);
  const items = list.length
    ? list.map((w) => {
        const type = TYPES[w.type] || { label: w.type, emoji: '•' };
        const tier = tierLabel(w.type, w.value);
        const val = tier ? ` · ${tier}` : '';
        const mine = w.person === state.me;
        return `
          <div class="item">
            <span class="emoji">${type.emoji}</span>
            <div class="main">
              <div class="title">${esc(type.label)}${esc(val)}</div>
              <div class="meta"><span class="who-tag ${pc(w.person)}">${esc(w.person)}</span> · ${esc(fmtDate(w.date))}</div>
            </div>
            <span class="p">+${Number(w.points) || 0}</span>
            ${mine ? `<button class="del" data-del="${esc(w.id)}" aria-label="Löschen">Löschen</button>` : ''}
          </div>`;
      }).join('')
    : `<div class="empty">${!state.loaded ? 'Lade…' : st === 'upcoming' ? 'Noch nicht gestartet.' : 'Noch keine Workouts. Los geht’s!'}</div>`;

  const past = state.chLoaded ? pastChallenges(state.challenges) : [];
  const pastHtml = past.length ? `
      <h2>Frühere Challenges</h2>
      <div class="list">
        ${past.map((pc_) => {
          const pt = totals(workoutsOf(state.workouts, pc_.id), PEOPLE);
          const win = pt[a] === pt[b] ? null : (pt[a] > pt[b] ? a : b);
          const badge = pc_.cancelled ? '✕' : win ? '🏆' : '🤝';
          const who = pc_.cancelled ? 'Abgebrochen' : win ? `${esc(win)} gewinnt` : 'Unentschieden';
          return `
            <div class="item">
              <span class="emoji">${badge}</span>
              <div class="main">
                <div class="title">${who}</div>
                <div class="meta">${esc(fmtRange(pc_.start, pc_.end))}</div>
              </div>
              <span class="p result">${resultLine(pt)}</span>
            </div>`;
        }).join('')}
      </div>` : '';

  let fab = '';
  if (st === 'running') fab = `<button class="primary" data-action="add">+ Workout eintragen</button>`;
  else if (finished && state.chLoaded) fab = `<button class="primary" data-action="new">Neue Challenge starten</button>`;

  app.innerHTML = `
    <main class="screen">
      ${finished ? '' : `<button class="edit-chip" data-action="edit" aria-label="Challenge bearbeiten">⚙︎ Challenge</button>`}
      <span class="me-chip ${pc(state.me)}">${esc(state.me)}</span>
      <header class="hero">
        <div class="hero-img run">
          <img src="img/raccoon-run.png" alt="" width="384" height="480">
        </div>
        <h1>${esc(PEOPLE.join(' vs. '))}</h1>
        <p class="sub">${esc(fmtRange(c.start, c.end))}</p>
      </header>

      <div class="score">
        ${PEOPLE.map((p) => `
          <div class="score-card ${pc(p)} ${leader === p && !finished ? 'lead' : ''}">
            <div class="name">${esc(p)}</div>
            <div class="pts">${t[p]}</div>
            <div class="label">${t[p] === 1 ? 'Punkt' : 'Punkte'}</div>
          </div>`).join('')}
      </div>
      ${status}
      ${state.error ? `<div class="status" style="color:var(--danger)">${esc(state.error)}</div>` : ''}

      <h2>Verlauf</h2>
      <div class="list">${items}</div>
      ${pastHtml}

      <p style="text-align:center;margin-top:28px">
        <button class="link" data-action="switch">Nicht ${esc(state.me)}? Person wechseln</button>
      </p>
    </main>
    ${fab ? `<div class="fab-wrap">${fab}</div>` : ''}`;
}

// ---------- Challenge anlegen / bearbeiten ----------

const LENGTHS = [['2 Wochen', 14], ['4 Wochen', 28], ['8 Wochen', 56], ['3 Monate', 91]];

// Grenzen für Start und Ende, damit eingetragene Workouts drin bleiben
function challengeBounds() {
  const f = state.cform;
  const today = isoDate();
  if (f.mode === 'new') return { startMax: null, endMin: today };
  const dates = workoutsOf(state.workouts, f.id).map((w) => w.date).sort();
  return {
    startMax: dates[0] ?? null,
    endMin: [today, dates[dates.length - 1] ?? today].sort().pop(),
  };
}

function challengeError() {
  const f = state.cform;
  if (!f.start || !f.end) return 'Bitte Start und Ende wählen.';
  if (!validRange(f.start, f.end)) return 'Das Ende muss nach dem Start liegen.';
  const { startMax, endMin } = challengeBounds();
  if (f.end < endMin) {
    return f.mode === 'new' || endMin === isoDate()
      ? 'Das Ende darf nicht in der Vergangenheit liegen.'
      : `Es gibt Workouts bis ${fmtDate(endMin)}, das Ende darf nicht früher sein.`;
  }
  if (startMax && f.start > startMax) return `Es gibt schon Workouts ab ${fmtDate(startMax)}, der Start darf nicht später sein.`;
  return null;
}

function renderChallenge() {
  const f = state.cform;
  const isNew = f.mode === 'new';
  const { startMax, endMin } = challengeBounds();
  const len = f.start && f.end && f.start <= f.end ? dayDiff(f.start, f.end) + 1 : null;

  app.innerHTML = `
    <main class="screen">
      <button class="back" data-action="home">‹ Zurück</button>
      <header class="hero">
        <div class="hero-img run">
          <img src="img/raccoon-run.png" alt="" width="384" height="480">
        </div>
        <h1>${isNew ? 'Neue Challenge' : 'Challenge bearbeiten'}</h1>
        <p class="sub">${isNew ? 'Ihr startet wieder bei 0 : 0' : 'Zeitraum anpassen oder abbrechen'}</p>
      </header>

      <h2>Zeitraum</h2>
      <div class="field">
        <label for="c-start">Start</label>
        <input id="c-start" type="date" value="${f.start}" ${startMax ? `max="${startMax}"` : ''}>
      </div>
      <div class="field">
        <label for="c-end">Ende</label>
        <input id="c-end" type="date" value="${f.end}" min="${endMin}">
      </div>
      <div class="chips">
        ${LENGTHS.map(([label, days]) => `
          <button class="chip" data-len="${days}" aria-pressed="${len === days}">${label}</button>`).join('')}
      </div>
      <p class="hint" id="c-hint"></p>

      ${isNew ? '' : `
        <h2>Challenge beenden</h2>
        <button class="danger" data-action="cancel">Challenge abbrechen</button>
        <p class="hint">Der Punktestand bleibt unter „Frühere Challenges“ sichtbar. Danach könnt ihr eine neue starten.</p>`}
    </main>
    <div class="fab-wrap">
      <button class="primary" id="c-save" data-action="save-challenge">${isNew ? 'Challenge starten' : 'Speichern'}</button>
    </div>`;
  updateChallengeForm();
}

function updateChallengeForm() {
  const f = state.cform;
  const err = challengeError();
  const hint = document.getElementById('c-hint');
  const save = document.getElementById('c-save');
  const len = !err ? dayDiff(f.start, f.end) + 1 : null;
  if (hint) {
    hint.textContent = err ?? `${fmtDays(len)} · ${fmtRange(f.start, f.end)}`;
    hint.classList.toggle('bad', !!err);
  }
  if (save) save.disabled = !!err;
  document.querySelectorAll('[data-len]').forEach((b) =>
    b.setAttribute('aria-pressed', String(len === Number(b.dataset.len))));
}

function renderAdd() {
  const f = state.form;
  const type = TYPES[f.type];
  const c = cur();
  const maxDate = isoDate() < c.end ? isoDate() : c.end;

  app.innerHTML = `
    <main class="screen">
      <button class="back" data-action="home">‹ Zurück</button>
      <header class="hero">
        <div class="hero-img gym">
          <img src="img/raccoon-gym.png" alt="" width="356" height="480">
        </div>
        <h1>Workout eintragen</h1>
        <p class="sub">für ${esc(state.me)}</p>
      </header>

      <div class="types">
        ${Object.entries(TYPES).map(([key, t]) => `
          <button class="type" data-type="${key}" aria-pressed="${f.type === key}">
            <span class="emoji">${t.emoji}</span>
            <span class="t">${t.label}</span>
          </button>`).join('')}
      </div>

      ${f.type ? `
        ${type.question ? `
          <h2>${type.question}</h2>
          <div class="tiers">
            ${TIERS[f.type].map(([label, value]) => `
              <button class="tier" data-tier="${value}" aria-pressed="${f.value === value}">
                <span>${label}</span>
                <span class="tp">+${calcPoints(f.type, value)}</span>
              </button>`).join('')}
          </div>` : ''}
        <h2>Wann?</h2>
        <div class="field">
          <label for="date">Datum</label>
          <input id="date" type="date" min="${c.start}" max="${maxDate}" value="${f.date}">
        </div>
        <div class="preview" id="preview"></div>
      ` : ''}
    </main>
    <div class="fab-wrap">
      <button class="primary" id="save" data-action="save" disabled>Speichern</button>
    </div>`;

  updatePreview();
}

// Wert + Punkte des aktuellen Formulars; null wenn ungültig
function formResult() {
  const f = state.form;
  if (!f?.type) return null;
  const c = cur();
  if (challengeStatus(c) !== 'running') return null;
  if (!f.date || f.date < c.start || f.date > c.end || f.date > isoDate()) return null;
  if (!TIERS[f.type]) return { value: null, points: calcPoints(f.type) };
  if (f.value == null) return null;
  return { value: f.value, points: calcPoints(f.type, f.value) };
}

function updatePreview() {
  const el = document.getElementById('preview');
  const save = document.getElementById('save');
  const r = formResult();
  if (save) save.disabled = !r || r.points === 0;
  if (el) el.innerHTML = r ? `= ${fmtPts(r.points)}` : '';
}

function render() {
  if (!state.me) return renderWho();
  if (state.view === 'add') return renderAdd();
  if (state.view === 'challenge') return renderChallenge();
  renderHome();
}

// ---------- Events ----------

app.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;

  if (btn.dataset.me) {
    saveMe(btn.dataset.me);
    state.view = 'home';
    return render();
  }
  if (btn.dataset.type) {
    if (state.form.type === btn.dataset.type) return;
    state.form.type = btn.dataset.type;
    state.form.value = null;
    return render();
  }
  if (btn.dataset.len) {
    const f = state.cform;
    if (!f.start) f.start = isoDate();
    f.end = addDays(f.start, Number(btn.dataset.len) - 1);
    document.getElementById('c-end').value = f.end;
    return updateChallengeForm();
  }
  if (btn.dataset.tier) {
    state.form.value = Number(btn.dataset.tier);
    document.querySelectorAll('[data-tier]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b === btn)));
    return updatePreview();
  }
  if (btn.dataset.del) {
    const w = state.workouts.find((x) => x.id === btn.dataset.del);
    if (!w || w.person !== state.me) return;
    if (!confirm(`${TYPES[w.type]?.label ?? 'Workout'} vom ${fmtDate(w.date)} löschen?`)) return;
    try {
      await store.remove(w.id);
      toast('Gelöscht');
    } catch (err) {
      console.error(err);
      alert('Löschen hat nicht geklappt. Bitte nochmal versuchen.');
    }
    return;
  }

  switch (btn.dataset.action) {
    case 'add':
      state.form = { type: null, value: null, date: isoDate() };
      state.view = 'add';
      window.scrollTo(0, 0);
      return render();
    case 'home':
      state.view = 'home';
      return render();
    case 'new':
      state.cform = { mode: 'new', start: isoDate(), end: '' };
      state.view = 'challenge';
      window.scrollTo(0, 0);
      return render();
    case 'edit': {
      const c = cur();
      state.cform = { mode: 'edit', id: c.id, start: c.start, end: c.end };
      state.view = 'challenge';
      window.scrollTo(0, 0);
      return render();
    }
    case 'save-challenge': {
      const f = state.cform;
      if (challengeError()) return;
      const done = f.mode === 'new'
        ? store.addChallenge({ start: f.start, end: f.end })
        : store.updateChallenge(f.id, { start: f.start, end: f.end });
      done.catch((err) => {
        console.error(err);
        alert('Speichern hat nicht geklappt. Bitte nochmal versuchen.');
      });
      toast(f.mode === 'new' ? 'Neue Challenge gestartet 🎉' : 'Gespeichert');
      state.view = 'home';
      window.scrollTo(0, 0);
      return render();
    }
    case 'cancel': {
      if (!confirm('Challenge wirklich abbrechen? Der Punktestand bleibt gespeichert, aber es kann nichts mehr eingetragen werden.')) return;
      store.updateChallenge(state.cform.id, { cancelled: true }).catch((err) => {
        console.error(err);
        alert('Abbrechen hat nicht geklappt. Bitte nochmal versuchen.');
      });
      toast('Challenge abgebrochen');
      state.view = 'home';
      window.scrollTo(0, 0);
      return render();
    }
    case 'switch':
      if (confirm('Person wechseln?')) {
        saveMe(null);
        render();
      }
      return;
    case 'save': {
      const r = formResult();
      if (!r || r.points === 0) return;
      btn.disabled = true;
      const entry = {
        person: state.me, type: state.form.type, value: r.value, points: r.points,
        date: state.form.date, challenge: cur().id,
      };
      // Firestore bestätigt erst nach Server-Antwort; offline wird lokal gepuffert.
      // Daher nicht auf das Promise warten, sondern direkt zur Übersicht.
      store.add(entry).catch((err) => {
        console.error(err);
        alert('Speichern hat nicht geklappt. Bitte nochmal versuchen.');
      });
      toast(`+${fmtPts(r.points)} 🎉`);
      state.view = 'home';
      window.scrollTo(0, 0);
      return render();
    }
  }
});

app.addEventListener('input', (e) => {
  if (state.view === 'challenge') {
    if (e.target.id === 'c-start') state.cform.start = e.target.value;
    if (e.target.id === 'c-end') state.cform.end = e.target.value;
    return updateChallengeForm();
  }
  if (!state.form) return;
  if (e.target.id === 'date') state.form.date = e.target.value;
  updatePreview();
});

// ---------- Start ----------

async function start() {
  if (isDemo) {
    document.getElementById('demo-banner').hidden = false;
    document.body.classList.add('demo');
  }
  render();
  try {
    store = await createStore();
    store.subscribe(
      (list) => {
        state.workouts = list;
        state.loaded = true;
        state.error = null;
        if (state.view === 'home') render();
      },
      (err) => {
        console.error(err);
        state.error = 'Verbindung zur Datenbank fehlgeschlagen.';
        if (state.view === 'home') render();
      },
    );
    store.subscribeChallenges(
      (list) => {
        state.challenges = list;
        state.chLoaded = true;
        if (state.view === 'home') render();
      },
      (err) => {
        console.error(err);
        state.error = 'Verbindung zur Datenbank fehlgeschlagen.';
        if (state.view === 'home') render();
      },
    );
  } catch (err) {
    console.error(err);
    state.error = 'Datenbank konnte nicht geladen werden. Internet an?';
    render();
  }
}

// Tageswechsel (verbleibende Tage, Challenge-Ende) beim Zurückkehren in die App
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.view === 'home') render();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

start();
