# Self Lab: engine and work split

The Self Lab turns one evening entry a day into a personal model: fitted numbers,
uncertainty, held-out checks and plans. The engine is in `src/selflab/`. It is plain
TypeScript with no React Native code apart from `useSelfLab.ts`, so the same
code can run on the phone or in a server function.

## Who does what

| Shashwat (engine, backend, security) | Amogh (screens, Supabase) |
| --- | --- |
| `src/selflab/*`: extraction, models, solver, tests | Self Lab section and its screens |
| Synthetic 60-day generator and dev loader | "Why am I seeing this?" sheets, empty and loading states |
| Evaluation numbers for the pitch | Supabase project, auth, tables |
| Security review of anything that touches Supabase | Calling the engine from the screens |

## Try it

- Phone, dev build: open `cicada://dev-lab` and tap **Load 60 synthetic days**. It replaces the journal with 60 made-up entries, tags them, and prints the engine's report.
- Tests: `npx jest src/selflab` prints planted vs fitted coefficients and held-out errors.

## Screens (built, in `src/app/self-lab/`)

The way in is the **Self Lab** card on the You tab, or the link `cicada://self-lab`. Screens:
- `index`: the brain home
- `area/[id]`: one of the three systems
- `design`: Design tomorrow
- `navigator`
- `loops`
- `search`
- `simulate`
- `versions`
- `manual`
- `decide`
- `model`

Shared pieces are in `src/components/lab/ui.tsx`. Amogh can restyle freely; the data contract below stays the same.

## One call for everything

```ts
import { useSelfLab } from '@/selflab';
const lab = useSelfLab(); // null while loading
```

Every result carries `status` (`insufficient_data` | `exploratory` | `validated`),
`n`, `modelVersion` and `limitations`. **Screens must show the status and the
limitations, and must show an empty state for `insufficient_data` instead of numbers.**

| Screen | Data | Notes |
| --- | --- | --- |
| Self Lab home (brain) | `lab.brain`: 3 subsystems, each with `coverage`, `links`, `passages`, `status`. Also `lab.model.modelVersion` and `lab.lastUpdate` | Three tappable areas: Cognition, Emotion, Rhythm. These are functional areas, not anatomy, so no live "neural activity". |
| Cognitive navigator | `lab.rhythm[]`: per task, `windows` (n, mean, low, high), `best`, `peak` (hour with interval), `suitability`, `evidence` (quotes) | Show `n` on every window. If `best` is null, say no window stands out yet. |
| Mental search | `search(lab.days, text)`: `conditions` (show "understood as"), `matches` (day, passages, entryIds), `nearMisses`, `unknown`, `common` | Tap a match to open `/entry/[id]`. |
| Break the loop | `lab.loops`: `loops[]` (tokens, links, strength, suggestion, check), `links[]` (support, confidence, lift, counterexamples, holdsAcrossWorkload), `moodTransitions.matrix` | Draw the loop as a cycle graph. Always show counterexamples and "not a cause". |
| Design tomorrow (flagship) | `design({ wake, bed, tasks, fixed, exercise, social }, lab.rhythm, lab.model, lab.latest)`: `mode`, `feasible`, `problems`, `candidates[]` (blocks, fit, longestBreak, freeEvening, reasons), `forecast` | Inputs come from a simple form. Show 2-3 options side by side. If `mode` is `constraints-only`, label it. |
| Simulation | `compare(lab.model, lab.latest, baselinePlan[], altPlan[])`, with `typicalPlan(lab.model)` as the baseline | Sliders for sleep, workload, exercise and late phone use, over 3-5 days. Show the band (low to high), not only the mean. If `ok` is false, show `refused`. |
| Time machine | `lab.versions[]`: cutoff, modelVersion, changes (link, before, after, flipped) | Neutral wording: "changed", never "better". |
| Personal manual | `lab.manual[]`: id, text, evidence (entry ids), status | Editing and hiding can be stored locally, keyed by `id`. |
| Decision lab | `decide(options, weights)`: ranking, dominated, fragile | The user types the options and scores; nothing is inferred from the journal. |
| Model card ("how it works") | `lab.model.coefficients`, `lab.model.evaluation` (MAE of model vs mean vs yesterday) | This is the "we really fit a model" proof for judges. |

## The maths (implemented)

- **Extraction:** sentence-level ordinal anchors (-2..2) with exact quote and character positions. Handles negation. Times come only from words in the entry ("at 7am", "in the morning"), never from when it was saved. Missing stays missing.
- **M9 state model:** `x_d = c + A x_(d-1) + B u_d`, fitted with ridge regression (λ = 2), uncertainty from 200 bootstrap fits, and rolling-origin evaluation against the person's average and "same as yesterday".
- **M3 navigator:** per-window means with bootstrap intervals, plus the harmonic fit `b0 + b1 cos(2πt/24) + b2 sin(2πt/24)`. The fit is reported only when it beats a no-time baseline under leave-one-out.
- **M10/M14 loops:** support, confidence and lift; cycles that pass through something you can change; a check against a busy-day explanation; and a smoothed mood transition matrix `(N + 1) / (row + 3)`.
- **M8 search:** query to conditions; a day matches only if it mentioned every condition.
- **M16:** forward Monte Carlo simulation (400 runs, bounded, refuses to extrapolate) and an inverse planner (enumerates placements, keeps the Pareto front, enforces at least 7 h sleep, explains infeasible days).
- **M15:** weighted utility, Pareto dominance, and sensitivity to each weight.

**Deferred:** M5 attention build-up, M11 second-order recovery, M12 equation discovery, and HMMs. All of these need more data than one entry a day gives.

## Results on the synthetic 60 days (seed 7)

- Planted effects are recovered with the right sign. Examples: sleep to energy, planted 0.55, fitted 0.57; workload to stress, planted 0.8, fitted 0.67.
- Held-out error beats both baselines for mood, energy, stress and focus.
- The planted vicious circle is found: late phone, then short sleep, then drained, then low mood.
- A planted change at day 30 (exercise stops helping mood) shows up in the time machine.

These numbers are synthetic and prove the engine is wired correctly. They do not prove anything about real people.

## Supabase: rules before any journal data goes up

The app's pitch so far is that the journal never leaves the phone. Before Supabase stores anything:

1. **Row-level security on every table:** `user_id = auth.uid()`. No table without a policy.
2. **Only the anon key goes in the app.** The service-role key never goes into the client or the repo.
3. **Decide what goes up.** Safest to most exposed: (a) auth and settings only; (b) derived numbers and model snapshots; (c) raw entries, which need explicit opt-in and should be encrypted on the phone before upload.
4. **Excluded and deleted entries must never be sent,** and erase must also delete server rows.
