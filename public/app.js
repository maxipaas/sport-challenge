import {
  TYPES, TIERS, CHALLENGE_START, CHALLENGE_END,
  calcPoints, tierLabel, isoDate, isChallengeOver, daysLeft, totals,
} from './points.js';
import { createStore, isDemo } from './store.js';
import { PEOPLE } from './config.js';

const ME_KEY = 'challenge-me';
const app = document.getElementById('app');

const state = {
  me: loadMe(),
  view: 'home',
  workouts: [],
  loaded: false,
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

function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
}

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

function sortedWorkouts() {
  return [...state.workouts].sort((a, b) =>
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

function renderHome() {
  const t = totals(state.workouts, PEOPLE);
  const [a, b] = PEOPLE;
  const leader = t[a] === t[b] ? null : (t[a] > t[b] ? a : b);
  const over = isChallengeOver();
  const left = daysLeft();

  let status;
  if (over) {
    status = `<div class="status done">${leader ? `🏆 ${leader} gewinnt die Challenge!` : '🤝 Unentschieden!'}</div>`;
  } else {
    const diff = Math.abs(t[a] - t[b]);
    status = `
      <div class="status">
        <span>${leader ? `${esc(leader)} liegt <strong>${diff}</strong> vorne` : 'Gleichstand'}</span>
        <span><strong>${left}</strong> ${left === 1 ? 'Tag' : 'Tage'} übrig</span>
      </div>`;
  }

  const list = sortedWorkouts();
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
    : `<div class="empty">${state.loaded ? 'Noch keine Workouts. Los geht’s!' : 'Lade…'}</div>`;

  app.innerHTML = `
    <main class="screen">
      <span class="me-chip ${pc(state.me)}">${esc(state.me)}</span>
      <header class="hero">
        <div class="hero-img run">
          <img src="img/raccoon-run.png" alt="" width="384" height="480">
        </div>
        <h1>${esc(PEOPLE.join(' vs. '))}</h1>
        <p class="sub">Sport-Challenge bis ${esc(fmtDate(CHALLENGE_END))}</p>
      </header>

      <div class="score">
        ${PEOPLE.map((p) => `
          <div class="score-card ${pc(p)} ${leader === p ? 'lead' : ''}">
            <div class="name">${p}</div>
            <div class="pts">${t[p]}</div>
            <div class="label">${t[p] === 1 ? 'Punkt' : 'Punkte'}</div>
          </div>`).join('')}
      </div>
      ${status}
      ${state.error ? `<div class="status" style="color:var(--danger)">${esc(state.error)}</div>` : ''}

      <h2>Verlauf</h2>
      <div class="list">${items}</div>

      <p style="text-align:center;margin-top:28px">
        <button class="link" data-action="switch">Nicht ${esc(state.me)}? Person wechseln</button>
      </p>
    </main>
    ${over ? '' : `
    <div class="fab-wrap">
      <button class="primary" data-action="add">+ Workout eintragen</button>
    </div>`}`;
}

function renderAdd() {
  const f = state.form;
  const type = TYPES[f.type];
  const maxDate = isoDate() < CHALLENGE_END ? isoDate() : CHALLENGE_END;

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
          <input id="date" type="date" min="${CHALLENGE_START}" max="${maxDate}" value="${f.date}">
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
  if (!f.date || f.date < CHALLENGE_START || f.date > CHALLENGE_END || f.date > isoDate()) return null;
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
      const entry = { person: state.me, type: state.form.type, value: r.value, points: r.points, date: state.form.date };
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
