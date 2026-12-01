# Inner world: functions for the screens

Every function below is pure: it takes the entries from `useEntries()` (plus habits where noted) and a day range, and returns plain data. Each claim carries `entryIds` (or `entryId`) so a screen can show the receipts. Each one has a minimum-evidence rule, so expect `null`, `ready: false` or an empty list for a new user, and show a "still learning" state.

Days are `YYYY-MM-DD` strings. Moods and energies are -2..2.

## On feat/inner-world (merge first)

| Function | File | Returns |
| --- | --- | --- |
| `mindMap(entries, from, to, habits?)` | `explore/mindMap.ts` | Nodes (people, emotions, triggers, habits) and links seen on 2+ days, with mood and entryIds |
| `energyMap(entries, from, to, habits?)` | `explore/energyMap.ts` | `{ energising, draining }` links |
| `recovery(entries, from, to)` | `explore/recovery.ts` | How long each hard feeling typically lasts (`typicalDays`), plus `anyHard` |
| `smallWins(entries, from, to)` | `explore/smallWins.ts` | Proud, relieved, confident and grateful entries, newest first |
| `repeatingChains(...)` | `explore/chains.ts` | Sequences across consecutive days that repeat 3+ times |

## On feat/inner-world-2 (this branch, built on the one above)

| Feature | Function | Returns | Wording note |
| --- | --- | --- | --- |
| Relationship timeline | `relationshipTimeline(entries, from, to)` | Per person with 3+ entries: `points` (day, mood, entryId), `trend` warmer/cooler/steady, top `feelings` | Describe the entries, not the person: "entries mentioning Riya were lower lately" |
| Emotional contradictions | `mixedFeelings(entries, from, to)` | `recurring`: good + hard pairs with what they were about (2+ entries) | "Hopeful and anxious about placements, 3 times" |
| Life balance | `lifeBalance(entries, from, to)` | Share of written days per area (study & work, relationships, health & rest, everyday life), with mood; `quiet` areas. `null` under 7 days | Show where attention went, never where it "should" go |
| Repeated thoughts | `repeatedThemes(entries, from, to)` | Words and phrases on 3+ days, with `recent` flag | |
| Gratitude discovery | `gratitude(entries, from, to)` | Thankful entries, plus `sources` (people and situations, 2+ times) | |
| Unfinished chapters | `unfinishedChapters(entries, from, to)` | `intentions` never followed up (14+ days), and `lowNotes`: worries last written about on a hard day | Offer as a question ("still on your mind?"), never as a failure |
| Intention vs action | `intentionVsAction(entries, from, to, habits?)` | `said` (done, mentioned, open, recent) and habit follow-through rates | No judging |
| Emotional DNA | `emotionalProfile(entries, from, to, habits?)` | `ready: false` under 10 days; otherwise `feelings`, `lifts`, `weighs` (never people), `energisers`, `recoveryDays`, `mixed` | Same bar as the pattern finder |
| Evolution of self | `evolution(entries, from, to)` | Needs 2 months with 6+ written days: mood then vs now, feelings and situations that grew or faded, `newThemes` | |
| Personal experiments | `saveExperiment(store, exp)`, `reportExperiment(store, id, felt, note)`, `loadExperiments(store)`, `deleteExperiment(store, id)`, `experimentOutcome(entries, exp, today, checks)` | Outcome compares the experiment days with the same number of days before: `better`, `worse`, `no clear change` or `too little writing` | Say it is a hint from a small sample |
| Future-self letters | Save with `kind: 'letter', revealOn: 'YYYY-MM-DD'`; `letters(entries, today)` | Letters with `sealed` and `opensToday` | `useEntries()` already blanks sealed letters |
| Decision journal | Save with `kind: 'decision'`; save an outcome with `kind: 'decision', followsUp: <decision id>`; `decisions(entries, today)` | Each decision with its `outcomes`, `reviewOn` (30 days) and `dueForReview` | |
| Dream journal | Save with `kind: 'dream'`; `dreamJournal(entries, from, to)` | `themes`, `feelings` and `people` that recur across dreams | Never offer meanings |

## Rules the screens can rely on

- **Dreams and sealed letters never feed patterns.** `dailyRows` and `writtenDays` skip them. Decisions count as real days.
- **Letters stay sealed.** `useEntries()` returns a sealed letter with empty `title`, `body` and `tags` until its `revealOn` day.
- **The store validates kinds.** `addEntry` rejects a letter without a future `revealOn`, and a `followsUp` on anything but a decision.
- **One database migration.** Migration 3 adds the `entry_kinds` table. `feat/correction-memory` also has a migration 3, so whichever merges second must renumber.

## Not built

- **Voice journaling.** Needs a native speech-to-text module and a new app build on the phone. The phone's own on-device recogniser keeps it private.
- **Unspoken needs and values discovery.** Left out on purpose: telling someone what they need or value is therapist territory, and Cicada promises patterns, never diagnoses.
