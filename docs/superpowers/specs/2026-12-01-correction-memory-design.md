# Correction memory — design

Owner: Shashwat. Date: 2026-12-01. Branch: `feat/correction-memory` (built on `feat/tag-corrections`).

## Goal

The tagger learns from the user's own corrections, on the phone, without retraining anything. After a user
fixes a tag, later entries written the same way are tagged the user's way.

Success means:
1. A correction is remembered as *what changed* (before → after) and the words that caused the old tag.
2. Repeated identical corrections teach a **personal word meaning** ("in your journal, *tension* means
   *stressed*"), which the rules apply and can explain ("learned from 3 of your corrections").
3. An entry that is **nearly the same** as a corrected one gets the same correction.
4. Gemma sees the user's **most similar corrected entries** as its examples (retrieval-augmented prompt).
5. On the held-out gold set, tagging **with** memory scores at least as well as without on every field, and
   better on at least one. Otherwise nothing ships.

Out of scope: embedding models, search UI, long-term (multi-month) insights, the edit-tags screen (Amogh),
retention settings.

## Decisions already made

- Approach A (similar-entry memory for both taggers) + B (personal word list). Chosen by Shashwat.
- Similarity is keyword-based to start (no new model). An embedding model can replace it later behind the
  same function.
- Data flow is per entry, at save time: the new entry plus at most 3 retrieved past entries go to the model;
  the whole journal is never sent anywhere.

## 1. Data: the correction log

New table (database migration step 3, appended after habits; never edit a merged step):

```sql
CREATE TABLE corrections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  before TEXT NOT NULL,   -- JSON Tags the entry had (AI or earlier correction)
  after TEXT NOT NULL,    -- JSON Tags the user saved
  evidence TEXT NOT NULL  -- JSON { tag, words }[] from explain() on the entry text at correction time
);
```

- Encrypted with the rest of the database (SQLCipher). Wiped by `clearAll()` and by "erase everything".
- `JournalStore` gains `logCorrection(c)` and `listCorrections()`. `correctTags()` writes the log row in the
  same transaction as the new tags.
- `evidence` is stored so learning doesn't depend on re-running today's rules on old text.

## 2. B — personal word list

Derived on the fly from the log (no extra table), in `src/insights/tagger/memory/personalWords.ts`:

- For each correction and each **emotion or trigger the user removed**, take the evidence words that produced
  it (e.g. `tension` for `anxious`).
  - If the user **added** a tag of the same kind in that correction, each added tag is a vote
    `words → added` (e.g. `tension → stressed`).
  - If nothing of that kind was added, it is a vote `words → (ignore)`.
- A personal rule exists when a word phrase has **at least 3 votes** for the same target and that target has
  **at least two thirds** of that phrase's votes.
- The rules tagger applies personal rules **before** the shared vocabulary: a matched phrase with a personal
  rule maps to the user's tag, or is ignored. Negation, intensity and "whose feeling" still apply as usual.
- Each rule carries its vote count for the explanation: *"tension → stressed (learned from 3 of your
  corrections)"*.

## 3. A — similar-entry memory

`src/insights/tagger/memory/similarity.ts`:

- Tokens from `normalise()` minus a small stop list (English and Hinglish function words: *the, and, I, hai,
  ki, ko, se, aaj, …*) and minus the clause marker.
- TF-IDF vectors over the user's own entries (IDF from all their entries, recomputed per tagging; a few
  thousand entries is milliseconds). Cosine similarity.
- `similarCorrected(text, entries, corrections, k)` returns up to `k` corrected entries with similarity, best
  first.

Two uses:

1. **Carry-over (rules side)** — in `runTagger`, after combining: if the best corrected match has similarity
   **≥ 0.6**, apply that correction's diff (emotions/triggers added and removed) to the new tags.
2. **Gemma examples (retrieval-augmented prompt)** — `buildMessages(text, knownPeople, examples?)`: the up to
   3 corrected entries with similarity **≥ 0.15** replace the fixed examples (fixed ones fill any gap). Their
   text is cut to 300 characters so the prompt fits the 2,048-token context; their *corrected* tags are the
   example answers.

## 4. Who wins

1. The user's own correction on that entry (already enforced: `isCorrected` guard).
2. Personal word rules and carry-over from a near-identical corrected entry.
3. The AI (rules + Gemma via `FIELD_SOURCE`).

`tags.tagger` records memory use, e.g. `gemma-3-1b+memory+rules`, so the source of every tag stays traceable.

## 5. Interface changes

- `Tagger.tag(text, knownPeople, memory?)` — optional third argument `TagMemory`
  `{ personalWords: Map<string, PersonalRule>; examples: MemoryExample[] }`. Existing callers keep working.
- `runTagger` builds `TagMemory` once per tagging from `listEntries()` + `listCorrections()`.
- Rules use `personalWords`; Gemma uses `examples`. Validation is unchanged: memory can't bring in words
  outside the vocabulary or names not in the text.

## 6. Security

- Memory never leaves the phone; it lives in the encrypted database and is erased with everything else.
- Retrieved past entries are the user's own text, still treated as **data** in the prompt (inside the user
  turns, never the system instructions), and every answer still goes through `validateFields`.
- No logging and no network in `src/insights/tagger/memory/` (covered by the existing security test, which
  scans the whole tagger folder).

## 7. Measuring it

`eval/memory.test.ts` (laptop, rules side):
- Simulate corrections: for every dev entry, `before` = today's rules tags, `after` = gold labels, evidence =
  `explain()` of the text.
- Tag the 50 held-out entries **without** and **with** memory; print both tables.
- Also with only **20** simulated corrections, closer to a real user.
- Gemma side: the dev-only scoring screen gets a "with memory" run using the same simulated corrections
  (pushed with the gold set); run once on the phone.

**Ship rule:** with-memory ≥ without on every field of the held-out set, and > on at least one; otherwise
report the result and don't merge. Held-out numbers are reported once and never tuned on.

## 8. Files

| File | Change |
|---|---|
| `src/data/sqliteStore.ts` | migration 3, `logCorrection`, `listCorrections`, `clearAll` includes the table |
| `src/data/store.ts` | interface additions |
| `src/insights/tagger/corrections.ts` | `correctTags` writes the log row with evidence |
| `src/insights/tagger/memory/similarity.ts` | tokens, TF-IDF, cosine, `similarCorrected` |
| `src/insights/tagger/memory/personalWords.ts` | votes → personal rules |
| `src/insights/tagger/memory/index.ts` | `buildMemory(entries, corrections)` → `TagMemory`; `carryOver()` |
| `src/insights/tagger/types.ts` | `TagMemory`, optional `memory` argument |
| `src/insights/tagger/rules/feelings.ts`, `rules/index.ts` | apply personal rules |
| `src/insights/tagger/model/prompt.ts`, `model/index.ts` | examples from memory |
| `src/insights/tagger/runTagger.ts` | build memory, pass it on, apply carry-over |
| `src/dev/DevEvalScreen.tsx` | "with memory" run (dev only) |
| `eval/memory.test.ts` | the with/without measurement |

Shared files touched: `sqliteStore.ts`, `store.ts` (Amogh to be told: new migration step 3).
