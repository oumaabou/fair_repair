"""Turning uploads into evidence: download, photos, video frames, voice notes, engine sound.

Every step fails soft: if one input can't be processed, it is skipped and noted, so the
diagnosis still runs on the rest (and honest mode can ask for that input again).
"""
from __future__ import annotations

import base64
import mimetypes
import subprocess
import tempfile
from pathlib import Path

import requests

from .config import env, thresholds

MAX_BYTES = 50 * 1024 * 1024  # matches UploadUrlRequest.sizeBytes maximum in the contract


def fetch(url: str) -> bytes:
    """Download an upload (a Blob Storage SAS URL) or read a local path (tests, eval)."""
    if not url.startswith(("http://", "https://")):
        return Path(url).read_bytes()
    with requests.get(url, timeout=30, stream=True) as r:
        r.raise_for_status()
        data = b""
        for chunk in r.iter_content(1 << 16):
            data += chunk
            if len(data) > MAX_BYTES:
                raise ValueError("file too large")
        return data


def _ffmpeg() -> str:
    import imageio_ffmpeg  # bundles an ffmpeg binary, so it works on Azure Functions too
    return imageio_ffmpeg.get_ffmpeg_exe()


def to_data_url(data: bytes, url_hint: str = "image.jpg") -> str:
    mime = mimetypes.guess_type(url_hint.split("?")[0])[0] or "image/jpeg"
    return f"data:{mime};base64,{base64.b64encode(data).decode()}"


def video_to_frames_and_audio(data: bytes, n_frames: int = 4) -> tuple[list[bytes], bytes | None]:
    """3-5 evenly spaced JPEG frames plus the audio track as 16 kHz mono WAV."""
    ff = _ffmpeg()
    with tempfile.TemporaryDirectory() as d:
        src = Path(d) / "in.mp4"
        src.write_bytes(data)
        subprocess.run([ff, "-loglevel", "error", "-i", str(src), "-vf", "fps=1,scale=768:-2",
                        "-frames:v", str(n_frames), str(Path(d) / "f%02d.jpg")], check=True, timeout=60)
        frames = [p.read_bytes() for p in sorted(Path(d).glob("f*.jpg"))]
        wav = Path(d) / "a.wav"
        r = subprocess.run([ff, "-loglevel", "error", "-i", str(src), "-vn", "-ac", "1", "-ar", "16000",
                            str(wav)], timeout=60)
        audio = wav.read_bytes() if r.returncode == 0 and wav.exists() and wav.stat().st_size > 1000 else None
    return frames, audio


def to_wav16k(data: bytes) -> bytes:
    ff = _ffmpeg()
    with tempfile.TemporaryDirectory() as d:
        src, out = Path(d) / "in", Path(d) / "out.wav"
        src.write_bytes(data)
        subprocess.run([ff, "-loglevel", "error", "-i", str(src), "-ac", "1", "-ar", "16000",
                        "-sample_fmt", "s16", str(out)], check=True, timeout=60)
        return out.read_bytes()


class AzureSpeech:
    """Azure AI Speech, short-audio REST API (clips up to 60 s)."""
    name = "azure_speech"

    def transcribe(self, wav16k: bytes) -> str:
        region, key = env("AZURE_SPEECH_REGION"), env("AZURE_SPEECH_KEY")
        url = (f"https://{region}.stt.speech.microsoft.com/speech/recognition/conversation/"
               f"cognitiveservices/v1?language=en-US&format=simple")
        r = requests.post(url, data=wav16k, timeout=30, headers={
            "Ocp-Apim-Subscription-Key": key,
            "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000"})
        r.raise_for_status()
        j = r.json()
        return j.get("DisplayText", "") if j.get("RecognitionStatus") == "Success" else ""


class SoundModelClient:
    """Our Azure ML endpoint (ai/sound-model/score/score.py)."""
    name = "azure_ml_sound"

    def classify(self, wav16k: bytes) -> dict:
        r = requests.post(env("SOUND_MODEL_ENDPOINT"), timeout=30,
                          headers={"Authorization": f"Bearer {env('SOUND_MODEL_KEY')}",
                                   "Content-Type": "application/json"},
                          json={"audio_base64": base64.b64encode(wav16k).decode()})
        r.raise_for_status()
        return r.json()


def get_speech():
    return AzureSpeech() if env("AZURE_SPEECH_KEY") and env("AZURE_SPEECH_REGION") else None


def get_sound():
    return SoundModelClient() if env("SOUND_MODEL_ENDPOINT") else None


def is_voice_note(transcript: str) -> bool:
    return len(transcript.split()) >= thresholds()["voice"]["min_words"]
