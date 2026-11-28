# Sound model

Python · trained and hosted on Azure Machine Learning

## Classes (MVP)

| Label | Meaning |
| --- | --- |
| `brake_noise` | Grinding or squealing when braking |
| `belt_squeal` | Serpentine/drive belt squeal |
| `starter_click` | Clicking on start (battery/starter) |
| `normal` | Healthy engine (idle or startup) |
| `unclear` | Returned at inference when confidence is low; not a training class |

Check-engine light and oil leak have no sound: they're handled by the vision step.

## Approach

1. Resample to 16 kHz mono, cut into 2–5 s windows
2. Log-mel spectrograms
3. **Baseline:** frozen pretrained audio model (e.g. YAMNet / PANNs / AST) for embeddings + logistic regression or small MLP
4. Fine-tune only if the baseline plateaus and there's more data
5. Augment: background noise, gain, time shift
6. Average window predictions per clip; below threshold → `unclear`
7. Split train/test **by recording**, not by window. Final test set = our own phone recordings only

## Structure

```
sound-model/
  data/
    labels.csv          # committed: file, label, source, car, recorded_by, licence
    clips/              # NOT committed: lives in Azure Blob / Azure ML data asset
  notebooks/            # exploration
  train/
    prepare.py          # resample, window, spectrograms
    train.py            # runs locally or as an Azure ML job
    evaluate.py         # accuracy, confusion matrix
  score/
    score.py            # init() loads model, run() returns probabilities
    environment.yml
  outputs/              # NOT committed
```

## Data sources

| Source | Notes | Status |
| --- | --- | --- |
| Kaggle "Car Diagnostics Dataset" | Braking / idle / startup classes incl. worn brakes, serpentine belt, dead battery. **Check licence + counts** | To check |
| Hugging Face phone-recorded engine sounds | Smaller, phone audio, includes belt issues. **Check licence** | To check |
| Own recordings (friends' cars) | Phone ~30 cm from engine, hood open, 10 s, no talking | — |
| Repair-shop recordings | Collected by Dakutsuki, mechanic's diagnosis = label | Due Jan 4 |

Record the licence of every external source in `labels.csv`.

## Go/no-go: Jan 20

If held-out accuracy on our own recordings is poor, ship only the classes that work and let photos + text carry the rest.
