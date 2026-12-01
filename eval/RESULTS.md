# Tagger results

Measured on a Samsung Galaxy S25 Ultra (Android 17), fully on-device and offline, with the dev-only
scoring screen (`cicada://dev-eval`). Gemma 3 1B instruction-tuned, 4-bit (`gemma-3-1b-it-q4_0.gguf`),
CPU only. Date: 2026-12-01.

## Method

- **Gold set:** 150 invented journal entries in English and Hinglish, written by an agent that never saw
  the rules, labels reviewed by a person. 100 dev entries (rules tuned on these; four are Gemma's prompt
  examples) and **50 held-out test entries, never used for tuning and scored once**.
- **Metrics:** mood and energy, exact and within one point (−2…2 scale). Emotions, triggers and people:
  micro precision / recall / F1.
- **Which tagger wins each field** (`FIELD_SOURCE` in `src/insights/tagger/combine.ts`) was chosen on the
  dev set **before** the held-out run.

## Held-out test (50 entries) — the numbers to quote

| Field | Rules | Gemma | **Combined** |
|---|---|---|---|
| Mood exact / within 1 | 44% / 92% | 68% / 92% | **68% / 92%** |
| Energy exact / within 1 | 50% / 88% | 48% / 92% | **48% / 92%** |
| Emotions P / R / F1 | 83% / 28% / 42% | 28% / 44% / 34% | **83% / 28% / 42%** |
| Triggers P / R / F1 | 83% / 63% / 72% | 27% / 48% / 34% | **83% / 63% / 72%** |
| People P / R / F1 | 100% / 90% / 95% | 78% / 72% / 75% | **100% / 90% / 95%** |

Speed: 1.77 s per entry, 0 entries without an answer; the model loads (with its SHA-256 check) in 1.9 s.

## Dev set (100 entries) — used for choosing, so flattered for the rules

| Field | Rules | Gemma | Combined |
|---|---|---|---|
| Mood exact / within 1 | 55% / 92% | 63% / 87% | 64% / 88% |
| Energy exact / within 1 | 55% / 92% | 58% / 95% | 58% / 95% |
| Emotions F1 (precision) | 61% (88%) | 44% (37%) | 61% (88%) |
| Triggers F1 | 82% | 33% | 82% |
| People F1 | 94% | 74% | 94% |

## After the final code review

The review fixes changed one rules score: people F1 is 95% on the held-out set (was 96%; precision still 100%), because a capitalised word at the start of a sentence now needs a strong cue ("Arjun ne", "Kavya told") before it counts as a name. A later fix stopped counting a trigger that is over or brushed aside ("exams finally done", "despite the exams"), so exam stress shows up as a pattern instead of being diluted by relieved days; held-out triggers F1 is 72% (was 73%) because the gold set labels finished exams as triggers. Every other rules score is unchanged (Jest, `eval/score.test.ts`). Gemma's numbers are unaffected.

## Reading the numbers

- Emotions are the hardest field: feelings are often implied ("presentation went well") and several labels
  can be right. Both taggers favour precision here on purpose — a wrong emotion tag feeds a false pattern.
- The rules score the same on the laptop (Jest, `eval/score.test.ts`) and on the phone, so the phone runs
  the same code.
- Not measured: battery use; writers other than the gold-set author; Devanagari Hindi.
