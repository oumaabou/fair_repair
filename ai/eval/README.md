# Evaluation

Two measures:

1. **Diagnosis:** 30+ written scenarios in `scenarios.csv`. Pass = the correct cause is in the top 3. Also check calibration: cases marked `confident` should be right at least 70% of the time.
2. **Sound model:** accuracy and confusion matrix on held-out recordings (our own phone clips only).

Log every run in `results.md` with the date, what changed and the score. These numbers go in the pitch.
