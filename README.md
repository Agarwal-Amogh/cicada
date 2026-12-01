# Cicada

**A private journal that notices the patterns behind how you feel.**

You write a normal journal. Cicada reads your entries next to your sleep, steps and screen time, all on your phone, and tells you what it finds: "After nights under six hours, your entries were rougher 9 of 10 times." No chatbot, no therapist act, nothing sent to a server.

Built for **wHACKiest 2026, Track 3: Know Thyself** (personal data, AI insights, privacy first).

---

## The problem

- People journal, close the app, and learn nothing. The entries pile up unread.
- Phones and watches record sleep, steps and screen time, but that data never meets the story of the day.
- AI journals turn writing into a chat with a pseudo-therapist. Many people just want to write.
- What you write in a journal is about the most sensitive data there is. Sending it to a cloud model is a real cost.

## What Cicada does

| | |
|---|---|
| **Write** | A plain journal: title, text, done. No prompts. If you're stuck, ✦ Ideas offers three things to write about, drawn from what Cicada has learned ("You haven't written about Meera since Friday"). |
| **One-tap mood** | Optional, on save. Skip is always there. |
| **Quiet tagging** | Each entry becomes structured tags on the phone: mood, energy, emotions, triggers, people. |
| **Signals** | Sleep, steps and heart rate from Health Connect; screen time from Android's usage stats. Works with just a phone; a watch adds more. |
| **Patterns** | Plain statistics link what you wrote to what your body and phone did. Only solid patterns speak. |
| **Journal note** | At most one quiet note on the journal screen: "You wrote angrier on the 3 days after sleeping under six hours." |
| **You** | Your month's mood at a glance, and one chart per pattern. Every chart answers something. |
| **Weekly letter** | A short letter about last week, one experiment to try, then every pattern as a flashcard with its receipts: the exact days and entries behind it. |
| **Learning period** | Until there's enough data, Cicada says it's still learning, and claims nothing. |

### Principles
- **Insights, not a therapist.** Cicada never chats and never asks on its own.
- **Patterns, never diagnoses.** It talks about days and habits, not disorders. It never blames a person: people only appear in good patterns.
- **Receipts for everything.** Every claim links to the days behind it, with how often it held.
- **On the device.** Entries live in an encrypted database on the phone.
- **Calm by default.** A journal first. Depth only when you tap for it.

---

## How it works

```mermaid
flowchart LR
  subgraph Phone["On the phone (nothing leaves it)"]
    E[Journal entries] --> T[Tagger<br/>mood, emotions,<br/>triggers, people]
    HC[Health Connect<br/>sleep, steps, heart rate] --> R
    US[Usage stats<br/>screen time, late-night use] --> R
    T --> R[Daily rows<br/>one row per day]
    R --> P[Pattern finder<br/>plain statistics + receipts]
    P --> N[Journal note]
    P --> Y[You: mood grid + charts]
    P --> L[Weekly letter + flashcards]
    DB[(Encrypted SQLite<br/>SQLCipher)] --- E
  end
```

**The model is small on purpose.** Raw data never goes into a language model. Code squashes each day into one row (hours slept, steps, minutes on the phone after midnight, the day's tags), and ordinary statistics find the patterns. A small on-device model only does two narrow jobs: tag each entry, and later rephrase the letter. So adding a data source adds a column, not load on the model, and every sentence in the letter is backed by numbers.

### When a pattern is allowed to speak
A pattern is shown only if all of these hold:
- at least 3 days on each side of the comparison,
- a clear gap in mood (0.8 or more on a −2 to +2 scale),
- it held on at least two thirds of its days,
- and it's strong enough overall (a 2-of-3 pattern is filtered out).

| Pattern | Compares | Example |
|---|---|---|
| Short nights | mood after nights under 6 h vs the rest | "After nights under six hours, your entries were rougher 9 of 10 times." |
| Late scrolling | sleep after over 1 h of phone use past midnight | "You slept 4 h 51 m, against 7 h 13 m otherwise." |
| Active days | mood on days over 9,000 steps | "Calmer and brighter 7 of 7 times." |
| People | mood in entries that mention someone (good only) | "Entries that mention Meera were among your best." |
| Triggers | mood in entries about a trigger | "When you wrote about deadlines and exams, the entry was tense 6 of 6 times." |

---

## Status

Honest about what runs today:

| Piece | Status |
|---|---|
| Journal, writing, ideas, one-tap mood | ✅ Built, running on an Android phone |
| Encrypted local database (SQLCipher, key in the phone's secure storage) | ✅ Built |
| Pattern finder with receipts | ✅ Built, unit-tested |
| You screen: mood grid, pattern charts | ✅ Built |
| Weekly letter and flashcards | ✅ Built |
| Sample month (35 days, clearly marked) so the demo shows real patterns | ✅ Built |
| Health Connect and screen-time readers, "Your data" screen, sample/own-journal switch | ✅ Built; being checked on a real phone |
| On-device tagger: Gemma 3 1B via `llama.rn` + English/Hinglish rules, 32 emotions, other people's feelings kept apart | ✅ Built, on a real phone at 1.8 s per entry. Held-out test: mood 92% within one point, people F1 95%, triggers 72%, emotions 42% (`eval/RESULTS.md`) |
| Privacy hardening: no screenshots or app-switcher previews; release build has no INTERNET permission | ✅ Built |
| Habit tracker: today's habits on the Journal, a monthly grid, habits as pattern signals | ✅ Built |
| "Not true for me" teaching the finder | Saved, not used yet |
| Timely nudges, app lock, export and delete | Planned |

---

## Run it

Android only for now (Health Connect is Android). Needs Node 20+, JDK 17 and the Android SDK. It uses native modules, so it runs as a development build, not in Expo Go.

```bash
npm install
npx expo run:android      # builds and installs the app
npm start                 # dev server on port 8083
```

On first launch Cicada fills itself with a sample month (a made-up student's journal and phone data) so the patterns have something to show.

**Checks**
```bash
npm test             # 193 tests: AI tagger, security rules, accuracy floors, sample data, phone data, habits, Recently Deleted, patterns, letter, charts
npm run typecheck
npm run lint
```

> Windows note: Reanimated and Gesture Handler build objects at very long paths. If the native build fails with `ninja: error: mkdir(...)`, use ninja 1.12 or newer in the Android SDK's CMake (the bundled 1.10 ignores Windows long paths).

## Observability dashboard (wHACKiest Brownie Challenge 3)

A live dashboard of what the app is doing: requests per minute, failed requests and error rate, average and P95 latency, and active devices. Every number is computed from events the app sends after a real operation finishes on the phone. Nothing is seeded, simulated or typed in; an idle server shows zeros.

**Open it**

```bash
npm run dashboard         # on the laptop that runs Metro
```

Then open **http://localhost:8090**. It updates every second over a live stream (SSE). The server also prints its LAN address (e.g. `http://192.168.137.1:8090`), which any device on the same network can open.

The app finds the server by itself in a dev build: it posts to port 8090 on the same host that serves the JS bundle. For another setup, set `EXPO_PUBLIC_TELEMETRY_URL=http://<host>:8090`. A release build without that variable sends nothing.

**What counts**

| On the dashboard | Comes from |
|---|---|
| Requests | Every encrypted-store call (`store.listEntries`, `store.addEntry`, `store.setHabitCheck`…), tagging (`tagger.tagAndSave`, `tagger.<model>`), the Self Lab fit (`selflab.fit`), the Mind map questions (`mindmap.designTomorrow`, `mindmap.askDays`, `mindmap.whatIf`), and each screen opened (`screen.write`, `screen.entry/[id]`…) |
| Failed | A store call that throws, a tagger that times out or gives an unusable answer, a Mind map question asked before the model is ready |
| Latency | Measured on the phone around each operation (screen opens have no latency and are left out). Average and P95 over the last 5 minutes |
| Active devices | Distinct anonymous device ids heard from in the last 60 s. An open app sends a heartbeat every 15 s |

Things to try (each shows up in the live log within a second or two): write and save an entry, open an entry, tick a habit, open the Mind map and ask "What if" or "Design tomorrow", open Recently Deleted.

**Privacy.** Each event has exactly six fields: operation name (fixed in code), ok, duration in ms, time, kind, and a random device id made on the phone. Never journal text, titles, tags, people or error messages. The server refuses any event with other fields or a free-text name. Events are kept in `observability/data/events.jsonl` on the laptop (git-ignored).

Code: `src/observability/` (in the app), `observability/` (server, metrics, dashboard page). Tests: `npm test` and `npm run test:dashboard`.

## Project layout

```
src/
  app/            screens (Expo Router): journal, you, write, report
  components/     journal/, write/, you/, report/ and shared pieces
  data/           store interface, encrypted SQLite store, sample month
  domain/         types (Entry, Tags, DaySignals), dates, journal sections
  insights/       daily rows, pattern finder, week note, letter, ideas, charts
  theme/          design tokens, motion curves, reduce-motion
```

## Stack
Expo SDK 58, React Native, TypeScript, Expo Router, Reanimated, react-native-svg, expo-sqlite with SQLCipher, expo-secure-store, Jest.

Working on Cicada? Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Code comments mention design decisions by number (e.g. "Decision 0009"); CONTRIBUTING sums up the ones that matter.
