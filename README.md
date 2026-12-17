<p align="center">
  <img src="public/icons/icon-512.png" width="112" alt="App icon" style="border-radius: 24px">
</p>

<h1 align="center">Sport Challenge</h1>

<p align="center">
  A mobile web app for a friendly two-person fitness competition: log workouts, collect points, see who's ahead in real time.
</p>

<p align="center">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-5b8cff">
  <img alt="Vanilla JS" src="https://img.shields.io/badge/JavaScript-vanilla-f7df1e?logo=javascript&logoColor=black">
  <img alt="Firebase" src="https://img.shields.io/badge/Firebase-Firestore%20%2B%20Hosting-ffca28?logo=firebase&logoColor=black">
  <img alt="Tests" src="https://img.shields.io/badge/tests-node%3Atest-3c873a?logo=nodedotjs&logoColor=white">
</p>

<p align="center">
  <img src="docs/screenshot-who.png" width="250" alt="Choose who you are">
  &nbsp;
  <img src="docs/screenshot-home.png" width="250" alt="Scoreboard and history">
  &nbsp;
  <img src="docs/screenshot-add.png" width="250" alt="Log a workout">
</p>

## The idea

My girlfriend and I made a bet: who does more sport until mid-December? We wrote down a points system for gym sessions, runs, football training and home workouts. Then we needed a place to track it. A shared spreadsheet felt clunky on the phone, so I built a small app instead.

The requirements were simple:

- **Feels like a real iPhone app.** Home-screen icon, full screen, works offline.
- **No accounts, no App Store.** Pick who you are once, and the device remembers it.
- **Logging takes seconds.** Tap the workout type, tap the duration or distance tier, done.
- **Both phones stay in sync.** Every entry shows up on the other phone right away.

> The UI is in German, because that's what we use day to day. Names in this repo are placeholders.

## Features

- 🏁 **Live scoreboard**: points per person, who is leading and by how much, days left in the challenge
- ➕ **Quick logging**: choose a workout type and a tier taken directly from the rulebook. The points are shown before you save.
- 🔄 **Real-time sync** between devices via Firestore snapshots
- 📜 **History** of all workouts. You can delete your own entries (for typos).
- 🏆 **End of challenge**: logging locks after the end date and the winner is announced
- 🗓️ **Flexible challenges**: start a new challenge with a custom date range when one ends, change the dates while it runs, or cancel it. Past challenges stay listed with their final score.
- 📱 **Installable PWA** with app icon, standalone mode, safe-area support and offline app shell
- 🌙 **Dark UI** with a raccoon mascot that jogs on the scoreboard and lifts weights on the logging screen

## Points system

| Workout | Tiers |
| --- | --- |
| 🏋️ Gym | < 45 min → 1 · 45–75 min → 2 · > 75 min → 3 |
| 🏃 Running | 2 km → 1 · 5 km → 2 · 7.5 km → 3 · 10 km → 4 · 15 km → 5 · 20 km → 6 · +1 for every further 5 km |
| ⚽ Football training | 2 |
| 🏠 Home workout | 15 min → 1 · 30 min → 2 · 45 min → 3 |

A distance between two tiers counts as the lower tier. The rules live in one pure module ([`public/points.js`](public/points.js)), and unit tests cover every boundary.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Vanilla JavaScript (ES modules), HTML, CSS | No build step and no framework for a few screens. Small enough to read in one sitting. |
| Data | Cloud Firestore | Real-time listeners keep both phones in sync, and offline persistence is built in |
| Security | Firestore Security Rules | Validates every write (schema, allowed workout types, point range) and only accepts workouts inside the date range of an existing, active challenge |
| Hosting | Firebase Hosting | Free, HTTPS, one-command deploys |
| App shell | Web App Manifest + Service Worker | Home-screen install on iOS and network-first caching, so updates arrive at once and the app still opens offline |
| Tests | `node:test` | Zero-dependency unit tests for the points logic |
| Assets | Swift script (AppKit) | Generates the app icons from the mascot artwork |

### Design decisions

- **PWA instead of a native app.** A native iOS app needs Xcode plus either a paid developer account or re-installing every 7 days. A PWA installs from Safari in 10 seconds and costs nothing.
- **Tiers instead of free input.** Typing "47 min" on a phone is slower than one tap, and the tiers match the rulebook exactly. No rounding arguments.
- **Points are stored with each entry.** If the rules change later, past results stay as they were.
- **Demo mode.** Without a Firebase config the app falls back to a `localStorage` store. You can try it locally without any setup, and the screenshots above were taken this way.

## Project structure

```
public/
  index.html            App shell and iOS meta tags
  app.js                Screens, rendering and events
  points.js             Points rules and date helpers (pure, tested)
  store.js              Firestore store, with localStorage fallback for demo mode
  config.example.js     Firebase config and player names (copy to config.js)
  style.css             Mobile-first dark theme
  sw.js                 Service worker (offline app shell)
  manifest.webmanifest  PWA manifest
test/points.test.js     Unit tests
scripts/make-icon.swift Icon generator
firestore.rules         Database validation rules
```

## Run it locally

```bash
cp public/config.example.js public/config.js
npm start          # http://localhost:5173, runs in demo mode
npm test
```

To use a real database, create a Firebase project with Firestore enabled. Then put the web app config into `public/config.js` and deploy:

```bash
npx firebase-tools login
npx firebase-tools use --add
npx firebase-tools deploy
```

Then open the hosting URL in Safari on the iPhone → Share → **Add to Home Screen**.
