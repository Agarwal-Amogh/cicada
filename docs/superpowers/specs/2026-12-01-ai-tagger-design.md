# AI tagger — design

Owner: Shashwat. Date: 2026-12-01. Branch: `feat/ai-tagger`. Time box: under 24 hours.

## Goal

Every entry the user writes gets `Tags` (mood, energy, emotions, triggers, people) on the phone, so the pattern finder can learn from real writing, not only the sample month. Today nothing tags user entries.

Success means:
1. Saving an entry tags it within a few seconds, with no network call.
2. A scoring run prints per-field accuracy against a hand-checked gold set, so we can say "the tagger matches human labels X% of the time".
3. The rule tagger works alone; Gemma improves fields where it scores higher, and the app still works if the model is missing.

Out of scope today: changing the pattern finder, the weekly letter's wording by the model, Devanagari Hindi, cloud anything.

## Decisions already made

- Approach: **rules always run, the model adds, scores decide** (per field).
- Languages: **English and Hinglish** (Roman-script Hindi).
- Gold set: Claude drafts ~150 entries with proposed tags; Shashwat corrects them. ~100 in `gold.dev.json` (rules may be tuned on these), ~50 in `gold.test.json` (held out; never used for tuning; scored once at the end).
- Built in parallel: a second session owns `src/insights/tagger/model/` and the `llama.rn` install only.

## 1. Structure

```
src/insights/tagger/
  vocabulary.ts   fixed emotion + trigger lists, synonyms (English + Hinglish)
  types.ts        Tagger interface, TagResult
  rules/          rule tagger
  model/          Gemma 3 1B via llama.rn (parallel session)
  combine.ts      per-field pick + validation
  runTagger.ts    tag a saved entry; backfill untagged entries on start
eval/
  gold.dev.json, gold.test.json
  score.ts        scoring maths (pure, unit-tested)
  score.test.ts   prints the rules tagger's scores in `npm test`
```

Contract:

```ts
interface Tagger {
  name: string; // 'rules' | 'gemma-3-1b'
  tag(text: string, knownPeople: string[]): Promise<Partial<Tags> | null>;
}
```

Shared files touched: `src/app/write.tsx` (call `runTagger` after `addEntry`), `src/data/DataProvider.tsx` (backfill on start). `llama.rn` changes `package.json`/`app.json` and needs a native rebuild — announce it to Amogh in the PR.

## 2. Vocabulary and the rule tagger

**Emotions (24):** happy, calm, relieved, proud, grateful, hopeful, excited, energetic, motivated, focused, loved, anxious, stressed, overwhelmed, sad, lonely, disappointed, frustrated, irritated, angry, guilty, tired, exhausted, bored. Every emotion used by the sample month is in the list.

**Triggers (15):** deadline, exam, late night, family, placements, noise, disagreement, money, health, social media, relationship, work, commute, comparison, travel. (Keeps `exam` and `deadline` separate, as the sample month does; the pattern finder already aliases them.)

Each word has synonyms in English and Hinglish, e.g. anxious ← nervous, worried, "tension", "ghabrahat"; tired ← sleepy, "thak gaya/gayi", "neend".

**Rules:**
- **Emotions/triggers:** match synonyms on word boundaries, lower-cased, after light normalising of Hinglish spellings (`bahut/bohot/bht`, `nahi/nahin/nhi`).
- **Negation:** "not", "never", "no", "nahi", "mat", "na" within 3 words before a match cancels it (and flips its mood contribution).
- **Mood and energy:** each vocabulary word carries a mood and energy weight; sum, scale by intensifiers ("very", "so", "really", "bahut", "itna", "ekdum" ×1.5), clamp to −2…2, round.
- **Mood the user tapped wins:** if the entry has a one-tap mood, `tags.mood = entry.mood − 3` (matches the sample data's convention).
- **People:** (a) names already known from earlier tags, (b) relations (Mum, Mom, Dad, Papa, Didi, Bhaiya, roommate, boss, …), (c) a capitalised word right after a cue ("with X", "X ne", "X se", "X ko", "X and I", "told X"). Never sentence-start words, weekdays, months or the vocabulary itself. Names never leave the phone.

## 3. Model, combiner, security

**Model (parallel session):** Gemma 3 1B instruction-tuned, 4-bit GGUF, run by `llama.rn` on the phone. Temperature 0, ~150 output tokens, JSON output constrained by a grammar or JSON schema (check the current `llama.rn` docs for the supported option before building). The prompt lists the vocabulary and a few examples written by us from `gold.dev.json` only. 20-second timeout → `null`.

**Getting the model onto the phone:** for the hackathon, copied with `adb push` into the app's private files folder. Not bundled in the APK. A later one-time download must be opt-in and hash-checked. Gemma has its own terms of use; read them before shipping.

**Validation (every tagger's output, before saving):** parse JSON strictly; drop words not in the vocabulary (after synonym mapping); clamp mood/energy to −2…2 integers; keep a person only if the name actually appears in the entry text (stops invented names); cap list lengths (5 emotions, 5 triggers, 5 people).

**Combiner:** a small table `FIELD_SOURCE` says, per field, whether rules or the model wins. It is set from the dev-set scores. If the chosen source returned nothing for a field, use the other. `tags.tagger` records the mix, e.g. `rules+gemma-3-1b`.

**Security rules (tested where possible):**
- No network code anywhere in `src/insights/tagger/` (a test fails if the folder mentions `fetch`, `XMLHttpRequest` or `http`).
- Entry text is never logged (`console.*` calls in the tagger folder fail a test).
- The model file's SHA-256 is checked against a pinned value before loading; a mismatch means "no model" and falls back to rules.
- Model output is untrusted input: only validated tags are saved, through the existing encrypted store.
- The gold set is made-up text written for testing, contains no real user writing, and is not bundled into the app.

## 4. Scoring and testing

**Metrics:** mood and energy — exact match and within-1 accuracy; emotions, triggers, people — precision, recall and F1 over all entries.

**Rules scores:** computed in Jest (`eval/score.test.ts`) and printed as a table on every `npm test`. The test also fails if dev-set scores drop below a floor we set after the first run (stops regressions).

**Model scores:** `llama.rn` doesn't run in Jest, so a dev-only screen (hidden unless `__DEV__`) runs the gold set through the model on the phone and shows the same table. Its numbers set `FIELD_SOURCE`.

**Held-out test:** run once at the end for rules and for the combined tagger; those are the numbers we quote.

**Unit tests:** negation, Hinglish intensifiers, people extraction (including false positives like "Today", "Monday"), validator (unknown words, out-of-range numbers, invented names), combiner fallbacks.

**Done when:** `npm test`, `npm run typecheck`, `npm run lint` pass; writing an entry on the phone tags it and it appears in patterns; dev and test scores are printed; the model either works on the phone behind the combiner or is cleanly absent.
