# Self Lab: the Computational Human Dynamics engine

Cicada turns one evening journal entry a day into a personal mathematical model of
what you report about yourself. It fits that model, tests it on days it has not
seen, and uses it to plan, simulate and explain. The diary is the observation
interface. The maths is the intelligence. The Self Lab is where you meet it.

- Validation results: [SELF_LAB_VALIDATION.md](SELF_LAB_VALIDATION.md), generated from real runs.
- Code: `src/selflab/` (engine), `src/app/self-lab/` (screens), `src/components/lab/ui.tsx` (shared UI).

## Architecture

```
Journal entry (free text, evening)                        phone data (sleep, late phone)
   │                                                                    │
   ▼                                                                    ▼
extract.ts      observations with exact quotes and positions; stated times,
                durations, goals, concerns; negation; times never taken from save time
   │
features.ts     user corrections applied first ─► daily features (missing stays missing)
                ─► state vector X = [cognition, emotion, rhythm, energy, motivation, recovery]
   │
   ├─ stateModel.ts   M9  coupled state model, ridge + bootstrap + rolling-origin evaluation
   ├─ rhythm.ts       M1  cosinor curves per task and for energy, vs bins and no-time baselines
   ├─ energy.ts       M2  energy budget G(t+1) = G(t) − D + Q
   ├─ inertia.ts      M3  focus spans (censored exponential), start-up, switching cost
   ├─ attention.ts    M4  Shannon entropy, mention- and duration-based
   ├─ persistence.ts  M5  concern decay I0·e^(−λt), silence ≠ recovery
   ├─ recovery.ts     M6  return to baseline, 1st vs 2nd order, censored episodes
   ├─ momentum.ts     M7  M(t+1) = αM + βP − γB, goals and habits
   ├─ equations.ts    M8  bounded symbolic regression, held-out + complexity
   ├─ phase.ts        M9/10 PCA + k-means (silhouette, stability) + Markov transitions
   ├─ graph.ts        M11 temporal knowledge graph with evidence and contradictions
   ├─ hypotheses.ts   M12 Welch + BH + Bayesian + confounders + time stability, experiments
   ├─ changepoint.ts  M13 optimal partitioning, regime models
   │
selfLab.ts      one call ─► one versioned result: regions (brain), registry, manual
   │
   ├─ simulate.ts     M14 Monte Carlo over bootstrap coefficients, sensitivity, novelty warnings
   ├─ decide.ts       M15 utility over user scores and simulated outcomes, Pareto, fragility
   └─ design.ts       M16 inverse planning: schedule search (3 plans) + condition search
   │
useSelfLab.ts   cache keyed by journal + phone data + habits + corrections; fits off the
                render; logs each new version (encrypted) for the time machine
```

All features read the same `SelfLab` object, so they share one versioned model.
LLMs are not used for any number. The on-device tagger (Gemma) still produces the
mood tags used elsewhere in Cicada. The Self Lab's extraction is deterministic
and quote-preserving, so every number can be traced back to the words behind it.

### Where it runs, and privacy

Everything runs on the phone, in TypeScript. A full fit on 60 days takes about 1 s
on a laptop and about 3–4 s on the phone; it starts in the background when You
opens. No journal text leaves the device. The spec allows cloud processing with
consent, but nothing here needs it, so there is no cloud path and nothing to
consent to. If one is added later (for example a hosted LLM for explanations), it
must be opt-in, send only the minimum text, never include deleted entries, and
honour erase.

## Module status

| # | Module | Status | Notes |
|---|---|---|---|
| M1 | Rhythm (cosinor) | Implemented | 1 and 2 harmonics, weighted by time precision, LOO vs bins and no-time; peak/trough windows, bootstrap band, consistency, coverage. Social curve needs timed social sentences. |
| M2 | Energy budget | Implemented | Demand/restore coefficients, capacity hours, sustainable mixes, held-out vs persistence. |
| M3 | Cognitive inertia | Implemented (disengagement continuous, activation discrete) | Start delays are rarely written in minutes, so kₐ is not fitted. |
| M4 | Attention entropy | Implemented | Mention vs duration entropy kept apart; relations with outcomes by bootstrap. |
| M5 | Emotional persistence | Implemented | Fitted only with 3+ mentions in one stretch; ordinal intensities flatten λ. |
| M6 | Recovery dynamics | Implemented | First vs second order by held-out error; Kaplan-Meier with censoring. |
| M7 | Motivation momentum | Implemented | Habit ticks count as progress; goals never marked "abandoned". |
| M8 | Equation discovery | Implemented (beam search, not PySR) | PySR needs a Python service; this is a bounded alternative that runs on the phone. |
| M9 | Phase space | Implemented | Clusters named by rule from their centres, not by an LLM. |
| M10 | State transitions | Implemented | Consecutive days only; gaps counted and skipped. |
| M11 | Knowledge graph | Implemented | Corrections (rename, ignore, drop) applied before all counting. |
| M12 | Hypotheses | Implemented | Personal experiments compare later entries; no extra logging. |
| M13 | Change points | Implemented | Optimal partitioning with a k·ln(n) penalty. |
| M14 | Simulation | Implemented | Bands, sample paths, sensitivity, refusals, novelty warnings. |
| M15 | Decisions | Implemented | Suggested weights from how each state goes with emotion; user can change them. |
| M16 | Inverse planning | Implemented | Focus / balanced / recovery plans; deadlines, no-work time, focus-span splits, switching cost, capacity warning, rest when run down; condition search for target states. |
| - | LLM provider abstraction | Not built | No LLM-generated numbers are used. Explanations are templates. |
| - | Embedding search | Partial | Word similarity is TF-IDF on the phone, not neural embeddings. |
| - | Server / Postgres / pgvector | Not needed | The engine runs on the phone; see Supabase notes below. |
| - | Real-user validation | Not done | Needs consented journals. |

## Data and storage

No new tables, so no migration. The journal stays in the existing SQLCipher
database. The Self Lab stores four keys in the encrypted `meta` table, and all of
them are erased with "Erase everything":

| Key | Holds |
|---|---|
| `selflab.corrections` | User corrections: drop a reading, rename or ignore a name |
| `selflab.experiments` | Hypotheses the user is watching, with start dates |
| `selflab.history` | The last 30 fitted versions: links, accepted equations, hypothesis verdicts |
| `selflab.synthetic` | Dev builds only: marks the synthetic demo journal so phone data is not mixed in |
| `selflab.mindmap` | The last Mind map shown, so the section opens on it at once instead of empty cards |

Edits and deletions change the cache key, so every model is refitted and the
version id changes. Deleted entries, dreams and letters never enter any
calculation.

## API (TypeScript, `@/selflab`)

| Call | Returns |
|---|---|
| `useSelfLab()` | The fitted `SelfLab` (or null while fitting). Cached; refits only when the journal, phone data, habits or corrections change. |
| `selfLab(entries, { signals, habits, corrections })` | Everything below, in one object with `version`, `regions`, `registry`, `manual`. |
| `timeMachine(lab)` | Versions at 30, 45 and now: link changes, equations, rhythm peaks, verdicts. |
| `design(request, modules)` | Three plans, each with blocks, reasons, contributing modules and a forecast. |
| `conditionsFor(model, today, targets)` | The mixes of sleep, workload, exercise, people and rest most likely to reach the targets. |
| `simulate(model, start, plan[])`, `compare(...)`, `sensitivity(...)` | Bands, sample paths, refusals, warnings. |
| `search(days, query, texts)` | Matches, near misses, unknown days, common circumstances. |
| `decide(options, weights, model, today)` | Ranking, simulated outcomes, dominated options, fragile weights. |
| `experimentResult(days, hypothesisId, start)` | Whether a watched hypothesis held after the start date. |
| `useCorrections()` | Add or undo a correction; every module refits. |

Every result carries `status` (`insufficient_data` / `exploratory` / `validated`),
`n`, `modelVersion` and `limitations`. Screens show all four.

## Screens

### Mind map (the app's UI, `feat/mind-map-engine`)

Amogh's Mind map section on You is the front end. It reads only
`src/mindMap/mindMap.ts`, which now runs on this engine:

| Mind map call | Engine behind it (adapter in `src/mindMap/fromLab.ts`) |
|---|---|
| `useMindMap()` | `useSelfLab()` → `toMindMap(lab, timeMachine(lab))`: regions → three systems, supported coefficients → links, evidence → quotes, `manual`, the strongest 3-step loop, mood transitions, versions and what moved, rolling-origin tests |
| `designTomorrow(ask)` | `design()` with the ask converted to hours; the chosen priority's plan first; forecast → outlook |
| `askDays(query)` | `search()` |
| `whatIf(sleep)` | `simulate()` three days, usual plan vs tonight's sleep changed |

The adapter keeps the UI rules: scores stay on -2..2, no decimals in any
text (`plain()` rewrites engine sentences), outcomes worded with their
direction, `early` the only badge. Stress is not one of the six states, so
the outlook and What if show energy, mood and focus.

### Older Self Lab screens (`feat/self-lab` only)

On the You tab, the Self Lab card opens `/self-lab`:

- **Home:** the functional brain. Three regions, six state dots coloured by your latest entry, and links between states (tap one for the evidence).
- **Region** (`area/[id]`): current and estimated states, history, links, and each region's modules with "Show the maths". Readings can be marked "Not right".
- **Design tomorrow:** target states give feasible conditions; tasks, deadlines and commitments give three plans.
- **The other screens:** Navigator, Break the loop (with experiments), Behavioural universe, The Mathematics of You, Mental search, What if, Time machine, Connections (with corrections), Personal manual, Decision lab, and the State model card.

Every statement is labelled as **From your entries**, **Model estimate**,
**Simulation** or **Demonstration data**.

## Demo (dev build)

1. Open `cicada://dev-lab` and tap **Load 60 synthetic days**. The journal is the same 60 days on every load: it always ends on a Tuesday, uses seed 7, and the planted equations are in `synthetic.ts`.
2. Open You, then the Mind map section (on `feat/self-lab`: the Self Lab card). The demo shows:
   - the brain
   - the Mathematics of You (equations and the coffee hypothesis explained away)
   - Navigator curves
   - Universe clusters
3. Design tomorrow: pick targets, then **Work backwards**; set tasks, then **Design my day**.
4. Back in dev-lab, tap **Load with contradicting days from day 45**. The Time machine and hypotheses now change.
5. Show the validation report: `docs/SELF_LAB_VALIDATION.md`.

Tests: `npx jest src/selflab` runs the engine tests on synthetic data, with recovery checks, abstention, constraints, missing data, deletion and timing.

## Supabase (Amogh)

The engine does not need a server. If Supabase is used for sign-in or sync:

- Turn on row-level security on every table.
- Put only the anon key in the app.
- Never upload raw journal text without explicit opt-in, and encrypt it on the phone first.
- Never send deleted entries.
- Erase must remove server rows too.
