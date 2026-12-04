"""Azure ML managed online endpoint scoring script.

Request JSON:  {"audio_base64": "<base64 of a wav/m4a/mp3 file>"}
Response JSON: {"label": "belt_squeal" | ... | "unclear", "topLabel": ..., "confidence": 0.81,
                "scores": {...}, "windows": 4}

Deploy with the whole ai/sound-model folder as the code directory so soundlib.py is importable,
and register outputs/model_<embedder>.joblib as the model.
"""
import base64
import io
import json
import os
import sys
from pathlib import Path

import joblib

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from soundlib import get_embedder, predict_clip  # noqa: E402

bundle = None
embedder = None


def init():
    global bundle, embedder
    model_dir = Path(os.environ.get("AZUREML_MODEL_DIR", Path(__file__).resolve().parents[1] / "outputs"))
    path = next(model_dir.rglob("model_*.joblib"))
    bundle = joblib.load(path)
    embedder = get_embedder(bundle["embedder"])


def run(raw_data):
    try:
        data = json.loads(raw_data)
        audio = base64.b64decode(data["audio_base64"])
        return predict_clip(bundle, io.BytesIO(audio), embedder)
    except Exception as e:  # never crash the endpoint; let the diagnosis treat sound as missing
        return {"label": "unclear", "error": str(e)}
