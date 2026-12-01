# Working on Cicada

For Amogh and Shashwat (and the Claude sessions each of us works with). Read this before your first change.

## How we work together

- **This repo is the source of truth.** Clone it; don't copy code in from anywhere else.
- **Never push straight to `main`, and never force-push `main`.**
- One branch per piece of work, named after it: `feat/habit-tracker`, `feat/ai-tagger`, `fix/mood-sheet-keyboard`.
- Small commits with clear messages. Push your branch often, so the other person can see progress.
- Open a pull request into `main` when a piece works on a phone. The other person reviews it (a quick look is fine during the hackathon), then merge with **Squash and merge**.
- Before starting each session: `git switch main && git pull`, then `git switch -c feat/<thing>` (or `git rebase main` on your existing branch).
- **Don't both edit the same files at once.** Say in the team chat which files you're about to touch. Shared files most likely to clash: `src/app/_layout.tsx`, `src/data/store.ts`, `src/data/sqliteStore.ts`, `src/domain/types.ts`, `src/insights/dailyRows.ts`, `app.json`, `package.json`. When you need one of these, keep the change small and merge it quickly.
- Adding a dependency or changing `app.json` means everyone has to rebuild the native app. Say so in the pull request.
- **Database changes are numbered migrations** in `src/data/sqliteStore.ts` (`MIGRATIONS`). Only ever append a new step; never edit a merged one. Step 1 is the base schema, step 2 adds habits, step 3 adds Recently Deleted (`entries.deleted_at`). If two branches both add a step, the second to merge renumbers theirs.

## Who's on what (24-hour build)

| Piece | Owner | Main files |
|---|---|---|
| On-device AI tagger (Gemma 3 1B via `llama.rn` + English/Hinglish rules), its gold set and scoring, app hardening | Shashwat | `src/insights/tagger/`, `eval/`, `plugins/with-release-hardening.js` |
| Habit tracker (pick daily habits, tick them, a monthly grid; habits become pattern signals) | Amogh | `src/habits/` or `src/components/habits/` (new), a habits table |
| Checking real phone data (Health Connect + screen time) on a phone | Amogh | `src/data/phone/`, `src/app/sources.tsx` |
| UI redesign (vault Decisions 0013, 0014): cream and Deep Ocean, home cards, calendar, reader and writing docks, You, patterns page | Amogh | `src/app/` screens, `src/components/`, `src/theme/`, `src/voice/`, `src/data/photos.ts` |
| Brand: logo, app icon, splash, tagline, Fraunces titles (vault Decision 0015) | Amogh | `docs/brand/`, `assets/images/`, `app.json` (icon and splash only), `src/theme/tokens.ts` |

This is the suggested split. Change this table in a pull request when plans change.

## Setup

Android only for now. You need Node 20+, JDK 17 and the Android SDK. Cicada uses native modules, so it runs as a **development build**, not in Expo Go.

```bash
npm install
npx expo run:android        # builds and installs on a connected phone
npm start                   # dev server on port 8083
```

Gotchas we already hit:
- **`npx expo install <pkg>` fails with `EALLOWSCRIPTS` on npm 11.** It still writes the right version into `package.json`, so run a plain `npm install` straight after.
- **Windows: the native build fails with `ninja: error: mkdir(...): No such file or directory`.** The Android SDK's CMake 3.22 ships ninja 1.10, which ignores Windows long paths. Put ninja 1.12 or newer (from github.com/ninja-build/ninja/releases) in place of `Android/Sdk/cmake/3.22.1/bin/ninja.exe` (keep a backup), and make sure Windows long paths are enabled.
- **After `npx expo prebuild --clean`, restart the dev server.** And never run two Gradle builds at once.
- On a physical phone over USB: `adb reverse tcp:8083 tcp:8083` and `adb reverse tcp:8081 tcp:8083`.

## Checks before every pull request

```bash
npm test            # Jest (179 tests today); add tests for any new logic
npm run typecheck
npm run lint
```

And look at the change on a real phone, in dark mode at least.

## Brand

The name, logo, tagline (**A journal that notices.**) and fonts are final. Everything is in [`docs/brand/BRAND.md`](docs/brand/BRAND.md), with ready icon files in `docs/brand/assets/`. Follow it for anything that shows the name or the mark. The logo is navy and cream only: the mood green never goes in it.

## Design rules (please keep these)

1. **Insights, not a therapist.** Cicada never chats and never asks questions on its own. The only thing it asks is the optional one-tap mood on save. Writing ideas appear only when the user taps ✦ Ideas.
2. **Calm by default.** The journal is the app. Insights are rare (at most one note on the Journal screen). Depth only on tap. New features must not add weight to the Journal screen; put them under You or behind a tap.
3. **Receipts for everything.** Every insight comes from the pattern finder (`src/insights/patterns.ts`) and carries the days behind it. A pattern only speaks with enough days on both sides, a clear mood gap, and holding most of the time. The AI never invents an insight: it only tags entries and words things.
4. **Patterns, never diagnoses. Never blame a person.** People only appear in good patterns.
5. **Private.** No network calls with user data. Everything stays on the phone, in the encrypted SQLite store. Cloud features (AWS backup, ElevenLabs voice) are opt-in only and off by default.
6. **Every chart answers something.** No charts just for show.
7. **Design tokens only.** Colours, type, spacing and radii come from `src/theme/tokens.ts`; never a raw colour or size in a screen. The base is Cream `#EEE8DF`, Beige and Deep Ocean `#2C365A` (navy ink, dock, +, ✓). **Mood is one green in five shades** (`useMoodColor`, darker = better), the same dot everywhere. Dark mode: near-black navy ground, lifted navy cards, a cream dock. Both modes always.
8. **One motion system.** Every animation takes its curve or spring from `src/theme/motionCurves.ts`, never raw numbers in a screen. The rules:
   - never ease in on UI; ease out to enter, ease in-out to move across the screen;
   - exits are about two-thirds the length of entrances, never under 200 ms;
   - springs settle with no bounce;
   - animate transform and opacity only;
   - every press uses `PressableScale`;
   - every animation has a reduce-motion path (`useReduceMotion`);
   - Android Back closes the top sheet or card first.
   - Journal, Habits and You are one swipeable pager in `AppTabs` (Habits moved to `src/app/(tabs)/habits.tsx` and has no back button): one `progress` (0 Journal, 1 Habits, 2 You) moves the pages, the knob, the labels and the +. The + lives in `AppTabs`, not in the Journal screen. Dock sizes are in `src/components/dock.ts`.
   - `write` and `entry/[id]` grow out of what was tapped (`MorphScreen`, routes use `transparentModal` with no stack animation). To open one from a new place, call `openFrom(ref, look, go)` from `components/morph/origin.ts` so it has a starting point; without it the page grows gently from the middle.
   - Pages build themselves as they arrive (`components/reveal/Reveal.tsx`): Journal and You replay their entrance each time they come into view, and each You section as it opens. Wrap a page's blocks in `RevealView`, or a list of them in `Stagger` (the You sections return `<Stagger>` instead of `<>`). Dots and bar segments use `RevealView variant="dot"` or `"bar"` instead of `entering={fillIn(...)}` or `growIn`, which only play on mount; You is now mounted out of sight at launch. `CountUp` replays with the page.
   - **One type scale for headings:** every page title is `type.largeTitle` (Fraunces 38), the one line under it is `type.subtitle` (13), and every card title is `type.title` / `look.bigTitle` (22). Don't override sizes on a screen.
   - Habits is the tracker only (the rhythm view). The dock's + adds a habit there (`habits/addHabitRequest.ts` → `HabitSheet`); holding a habit's slanted name opens the same sheet to rename it or stop tracking it. `habitLimit(width)` caps habits at what fits on the phone (3 to 8), names at 18 letters.
   - Any day up to today can be ticked. A tick before a habit's `createdDay` moves its start back (`store.updateHabit`), so the days between count as missed. The page opens scrolled to today.
   - On Habits the + turns into a ✕ (`plusTurn`, follows the pager). Ticks are drawn in (`tickDraw`) with a light haptic. **New dependency: expo-haptics, so rebuild the native app.**
   - You's sections are picked from a fan on the right edge (`components/you/SectionFan.tsx`, Board 6): swipe in from the slim tab, slide to a section, let go. A native module (`modules/cicada-edge`) keeps that short strip of the edge from Android's Back gesture while You is open.
   - Overview opens with your feelings orbiting your initial (`components/you/PortraitOrbits.tsx`); the other sections open with their own title and show only their own cards.
9. **Apple's own apps are the reference** for layout, type and motion (Apple Journal especially).

## Photos, voice and dictation

- **Photos** (images only, no video) are kept per entry in `Paths.document/photos/<entryId>/` (`src/data/photos.ts`). No database change. They are not encrypted like the SQLite store; the app sandbox protects them. When an entry is deleted for good, its folder should go too (`deletePhotos`).
- **Read aloud** (`src/voice/`): ElevenLabs is opt-in. The reader asks the first time and remembers the choice (`read-aloud-voice` in meta). Only the entry's text is sent. Without a key or network it falls back to the phone's own voice (`expo-speech`). The spoken audio file is deleted when reading stops.
  - Put the key in `app/.env.local` (git-ignored): `EXPO_PUBLIC_ELEVENLABS_API_KEY=...`. Optional: `EXPO_PUBLIC_ELEVENLABS_VOICE_ID`.
  - A key in the bundle can be extracted from the APK. Fine for the demo only.
  - Release builds have no INTERNET permission (`plugins/with-release-hardening.js`), so ElevenLabs only works in development builds unless we agree to change that.
- **Dictation** (`src/components/write/useDictation.ts`) runs on the phone only (`requiresOnDeviceRecognition`). If the phone has no offline model, it says so instead of going online.
- **Formatting** (the Aa panel) is kept as light marks in the entry text: `**bold**`, `*italic*`, `__underline__`, `~~strike~~`, and `• `, `1. `, `> ` at a line start (`src/domain/richText.ts`). The reader draws them (`RichBody`); home cards, read-aloud and `plainText()` drop them. The tagger still sees the raw text.
- **Editing an entry** uses `store.updateEntry(id, { title, body, mood })` (a small addition to `store.ts` / `sqliteStore.ts`), then re-tags.
- **Checking screens with adb screenshots:** the privacy screen (FLAG_SECURE) makes them black. Put `EXPO_PUBLIC_ALLOW_SCREEN_CAPTURE=1` in `app/.env.local` (git-ignored) and restart the dev server. Remove it when done.
- New native packages: `expo-audio`, `expo-speech`, `expo-image-picker`, `expo-speech-recognition`. Rebuild the native app after pulling (`npx expo run:android`).

## The AI tagger

- Every saved entry is tagged on the phone (`src/insights/tagger/runTagger.ts`); untagged entries are tagged on the next start.
- Two taggers: rules (`rules/`, English + Hinglish) and Gemma 3 1B (`model/`). `FIELD_SOURCE` in `combine.ts` says which wins each field; it is chosen from dev-set scores. Every answer goes through `validate.ts`.
- Emotions and triggers come only from `vocabulary.ts` (32 emotions, 15 triggers). Add a word there as a synonym before adding a new tag.
- **Accuracy:** `eval/` holds the gold set. Tune only on `gold.dev.json`; `gold.test.json` is held out and scored once. `npm test` fails if the rules drop below the floors in `eval/score.test.ts`. Results: `eval/RESULTS.md`.
- **Security rules (tested):** no network calls and no `console.*` anywhere in `src/insights/tagger/`.
- **Gemma on a debug build:** copy the GGUF to `files/models/gemma-3-1b.gguf` with `adb` + `run-as` (its SHA-256 is pinned in `model/config.ts`; any other file is refused and the app uses rules only). Score it on the phone at `cicada://dev-eval` (dev builds only).
- Run `npm install` from PowerShell, not Git Bash: `llama.rn`'s install script unpacks its native libraries with `tar`, which Git Bash's tar can't do on Windows paths.
- Screenshots are blocked app-wide (FLAG_SECURE). For a build you want to screen-record for a demo, start it with `EXPO_PUBLIC_ALLOW_SCREEN_CAPTURE=1`.

## Where things are

```
src/app/          screens (Expo Router): (tabs)/index = Journal, (tabs)/you, write, report, sources
src/components/   journal/, write/, you/, report/, plus PressableScale and AppTabs
src/data/         store interface, encrypted SQLite store, sample month, phone/ (Health Connect + usage stats)
src/domain/       types (Entry, Tags, DaySignals), dates, journal sections
src/insights/     daily rows, pattern finder, week note, weekly letter, writing ideas, chart data
src/theme/        tokens, motion curves, reduce motion
modules/cicada-usage/   our Kotlin module for screen time and the sleep estimate
```

New data (like habits) fits in as **a new column in the daily rows** (`src/insights/dailyRows.ts`). The pattern finder then compares mood on days with and without it, using the same rules as everything else.

## Sample data

On first launch, Cicada fills itself with a made-up 35-day month so the patterns have something to show. The "Your data" screen (You → Your data) switches between that and your own journal. To reset on a debug build: `adb shell run-as com.cicada.journal rm -f files/SQLite/cicada.db*`.

## Mind map (replaces Patterns on You)

The founder picked this on Board 7 (vault Decision 0020). The You fan is now Overview, Mind map, People, Growth. The screens are built on **sample data** from the Self Lab test build. Connecting the real model is the next job.

- **The one seam:** `src/mindMap/mindMap.ts`. `useMindMap()` returns the last fitted model at once (no empty cards when the section opens); call `setMindMap(m)` after a refit. Keep the last model while refitting rather than clearing it. `null` only before the very first fit (breathing placeholders). `designTomorrow(ask)`, `askDays(query)` and `whatIf(sleepHours)` answer the three questions. Today they return `src/mindMap/sample.ts`. Replace their insides; no screen needs to change.
- **The shapes:** `src/mindMap/types.ts`. Scores stay on the tag scale (-2..2). Links carry their outcome already worded with its direction ("more stress", "lower mood").
- **No decimals on screen.** `src/mindMap/words.ts` turns numbers into words: strength (strong, clear, small), likely ranges ("likely okay to good"), ratios ("1 in 4"). Only "How it's fitted" shows a number: how much closer the model gets than the best simple guess, in percent. Please keep it that way.
- **No badges without a reason.** "Early pattern" is the only one, for links still forming.
- **Screens:** `src/components/mindmap/` (the section on You, the map, and the pages) and one route, `src/app/mind/[page].tsx` (`system`, `tomorrow`, `whatif`, `decide`, `ask`, `manual`, `loop`, `time`, `fitted`). A page opened from one of the three circles grows out of it and shrinks back carrying the circle's words (`MorphScreen` with a `face`, like a Journal card). A page opened from a list row slides in from the right (`via: 'slide'`, `SlideScreen`, Motion `push`: Android's own slide can't be sped up). The circles' drift pauses while a page is open so the page shrinks back onto the right spot.
- **Not wired yet:** receipts in Your manual (`entryIds` are empty in the sample), "Not me" and "Try it for a week" only change the screen, "Use this plan" saves nothing. Cognitive navigator opens Your manual until it gets a page. Design tomorrow is now the first row in the list (the navy card is gone).
- **What if** runs the model forward three days with tonight's sleep changed (sample numbers for now, through `whatIf`). **Decision lab** is real already: `src/mindMap/decide.ts` (tested) weighs your options from what you enter, after the Self Lab build's `compareDecisions`. It doesn't save anything yet.
- The old `PatternsSection` is unused but kept. The sleep, steps and screen time graphs are still reachable from the Mind map list.
