# Sound model

Owner: **Fever** · Python · trained and hosted on Azure Machine Learning

## Classes (MVP)

| Label | Meaning | Maps to repairType |
| --- | --- | --- |
| `brake_noise` | Grinding or squealing when braking | `brake_grinding` |
| `belt_squeal` | Serpentine/drive belt squeal | `squealing_belt` |
| `starter_click` | Clicking on start (battery/starter) | `battery_starter_click` |
| `normal` | Healthy engine (idle or startup) | — |
| `unclear` | Returned at inference when top confidence < threshold; not a training class | — |

Check-engine light and oil leak have no sound: they're handled by the vision step.

## Approach

1. Resample to 16 kHz mono, cut into 3 s windows (1.5 s hop), skip silent windows
2. One embedding per window: `mfcc` (fast baseline, no download) or `ast` (pretrained AudioSet transformer, stronger)
3. StandardScaler + class-balanced logistic regression
4. Average window probabilities per clip; below `--unclear-below` → `unclear`
5. Split train/test **by recording** (`group` column) with every class in the test set
6. Final honest test: `--test-source own` (our own phone recordings only)

## Files

```
sound-model/
  soundlib.py                  # shared: loading, windows, embedders, predict_clip()
  requirements.txt
  data/
    labels.csv                 # committed: file,label,source,car,recorded_by,licence,notes,group
    clips/                     # NOT committed: lives in Azure Blob / Azure ML data asset
  train/
    prepare.py                 # dataset folder -> data/clips + labels.csv rows
    label_map.example.json     # Kaggle class names -> our labels (check against the real folders!)
    train.py                   # embed, split, train, evaluate, save model + report
    make_synthetic.py          # fake clips to smoke-test the code (never train on these)
  score/
    score.py                   # Azure ML endpoint: init() / run()
  outputs/                     # NOT committed: model_<embedder>.joblib, report_<embedder>.json, caches
```

## Run it

```bash
cd ai/sound-model
pip install -r requirements.txt

# 0. Smoke test (1 minute): proves the code runs, says nothing about real accuracy
python train/make_synthetic.py --out /tmp/synth --n 15
python train/prepare.py --src /tmp/synth --source synthetic --map identity --licence "synthetic" --data-dir /tmp/sdata
python train/train.py --data-dir /tmp/sdata --out-dir /tmp/sout

# 1. Real data: download the Kaggle "Car Diagnostics Dataset" (browser, or `kaggle datasets download ...`),
#    unzip, then CHECK: licence on the Kaggle page, folder names, clips per class.
#    The clips are 1.5 s slices of longer recordings, so group consecutive files (--group-block 10)
#    or the test score will be inflated by leakage.
python train/prepare.py --src ~/Downloads/"car diagnostics dataset" --source kaggle_car_diag \
    --map train/label_map.cardiag.json --group-block 10 --licence "<licence from Kaggle page>"

# 2. Baseline (first result: 81-89% accuracy, see ../eval/results.md)
python train/train.py --embedder mfcc --C 0.1

# 3. Stronger embedder (pip install torch transformers first)
python train/train.py --embedder ast

# 4. Later: add own recordings (folders named brake_noise/ belt_squeal/ starter_click/ normal/)
python train/prepare.py --src ~/recordings --source own --map identity --recorded-by Fever
python train/train.py --embedder ast --test-source own   # the number that goes in the pitch
```

Write each run's numbers in [`../eval/results.md`](../eval/results.md).

## What "good enough" looks like (Jan 20 go/no-go)

Judge on `--test-source own`, not the Kaggle split (Kaggle clips are cleaner than real phone audio).

- **Accuracy when confident** is the key number: when the model doesn't say `unclear`, how often is it right? Aim for 80%+.
- An `unclear` rate of 20–40% is acceptable: honest mode asks for another input.
- Look at the confusion matrix. `brake_noise` vs `belt_squeal` is the pair most likely to mix up.
- If a class is consistently wrong, drop it from the demo and let photos and text carry it.

## Deploy to Azure ML

1. Upload `data/` to Blob Storage and register it as a data asset; run `train/train.py` as a command job on a CPU compute cluster (same script, different machine).
2. Register `outputs/model_<embedder>.joblib` as a model.
3. Create a managed online endpoint with code directory = this folder, scoring script = `score/score.py`, environment from `requirements.txt`.
4. Request: `{"audio_base64": "..."}` → response: `{"label", "topLabel", "confidence", "scores", "windows"}`. On bad input it returns `{"label": "unclear", "error": ...}` instead of crashing.
5. Give the endpoint URL to Goldherald (due Jan 20).

## Data sources

| Source | Notes | Status |
| --- | --- | --- |
| Kaggle "Car Diagnostics Dataset" | Braking / idle / startup classes incl. worn brakes, serpentine belt, dead battery. **Check licence + counts** | To check |
| Hugging Face phone-recorded engine sounds | Smaller, phone audio, includes belt issues. **Check licence** | To check |
| Own recordings (friends' cars) | Phone ~30 cm from engine, hood open, 10 s, no talking | — |
| Repair-shop recordings | Collected by Dakutsuki, mechanic's diagnosis = label | Due Jan 4 |

`prepare.py` refuses external data without a `--licence` value, so every clip's licence is recorded.
