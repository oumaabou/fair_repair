# Evaluation results

| Date | What changed | Test set | Accuracy | Macro F1 | Accuracy when confident | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-04 | Sound baseline: MFCC + logistic regression (C=0.1), 4 classes | Kaggle Car Diagnostics, grouped split (blocks of 10 consecutive files), 3 seeds | 0.81–0.89 | 0.73–0.84 | 0.82–0.91 | Brake noise is the weakest class (often confused with normal). Small test set (~10 clips per fault class), so results swing with the seed |
| 2026-12-04 | Same model, NAIVE split (each file its own recording) | Kaggle, per-file split | 0.89 | 0.85 | 0.89 | Inflated: clips are 1.5 s slices of longer recordings, so neighbours leak across the split. Don't quote this number |

## Notes on the Kaggle data (checked 2026-12-04)

- 713 clips used (bad_ignition, low_oil, power_steering and the "combined" mixes skipped). All clips are 1.5–1.7 s, mostly 44.1 kHz mono, no exact duplicates.
- The dataset page lists **Pond5 and YouTube** as sources. Licence for commercial use is **not verified**. Use for prototyping only until confirmed; the model we ship should be trained on data we have rights to (own + shop recordings).
- "unclear" rate is only 2–5% at threshold 0.5: logistic regression is overconfident. Re-tune `--unclear-below` once we have our own phone recordings.

## Diagnosis (LLM) results

| Date | What changed | Scenarios | Correct repairType in top 3 | Confident-and-correct | Notes |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
