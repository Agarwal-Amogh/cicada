# Handover: connect the Self Lab engine to the Mind map

For Shashwat (and his Claude). Written 2026-12-02 by Amogh's Claude.

## Where things are

- **`feat/mind-map`** (this branch) has the new UI: the Mind map section on You, which replaces Patterns. It runs on **sample data** copied from your Self Lab test video. It also contains everything from `feat/morph-and-swipe` (morph, swipe, edge fan, Habits tab, brand), which isn't on `main` yet.
- **`feat/self-lab`** (yours) has the engine: `src/selfLab/` (engine, planner, modules) and the raw `self-lab.tsx` screen.
- Design decisions: `CONTRIBUTING.md`, section "Mind map". Read it first.

## The job

Make the Mind map show your engine's real output. **Change only `src/mindMap/mindMap.ts`.** No screen should need editing.

| In `mindMap.ts` | Returns | Fill it from (your branch) |
|---|---|---|
| `useMindMap()` / `setMindMap(m)` | `MindMap`: the three systems, their links, quotes, manual lines, the loop, versions, fit test | `buildSnapshot`, `coverage`, `transitions`, `evaluation`, the manual module |
| `designTomorrow(ask)` | `TomorrowAnswer`: plans with time blocks, reasons, outlook ranges | `planner.designTomorrow` |
| `askDays(query)` | `DaysAnswer`: how it was read, matches, what they shared, the days | `engine.search` |
| `whatIf(sleepHours)` | `WhatIfAnswer`: three days, usual vs changed, with ranges | `engine.simulate(snapshot, { rest }, 3)` |

The shapes are in `src/mindMap/types.ts`. Write an adapter from your engine's types to these; keep the engine itself as it is.

**Decision lab doesn't need the engine.** `src/mindMap/decide.ts` already ports your `compareDecisions`, with tests.

## Rules the screens rely on

1. **Scores stay on the tag scale, -2 to 2.** The screens turn them into words (`src/mindMap/words.ts`). Never put decimals or ranges like `[0.6, 0.83]` in any text field. The founder decided this (vault Decision 0020).
2. **`Link.outcome` is worded with its direction**: "more stress", "lower mood", "less focus".
3. **No badges except `early`** for a pattern still forming. Don't add "checked on held-out days" or similar; it was on everything, so it said nothing.
4. **Keep the last model while refitting.** `useMindMap` starts from the last fitted model, so the section never flashes empty cards. Fit in the background, then call `setMindMap(newModel)`. Return `null` only before the very first fit.
5. **Everything stays on the phone** (vault Decision 0006). Your branch has an optional Groq cloud extraction. Don't call it from the Mind map without the founder's sign-off.
6. **Quotes and manual lines can carry `entryId` / `entryIds`.** Fill them in and the screens open the entry on tap (manual receipts show as "4 entries").

## Not wired yet (UI only)

- "Use this plan", "Not me", "Try it for a week" and Decision lab's inputs change the screen only; nothing is saved.
- Cognitive navigator has no page; its row opens Your manual. Founder said leave it for now.

## Before you build

- **Native rebuild needed** (from `feat/morph-and-swipe`: `expo-haptics` and the `modules/cicada-edge` module): `npx expo run:android`. The Mind map itself adds no native code.
- Checks: `npx tsc --noEmit`, `npx expo lint`, `npx jest` (341 pass on this branch).
- Motion: every animation takes its values from `src/theme/motionCurves.ts` (new this branch: `drift`, `breathe`, `push`). Don't put raw durations in a screen.
