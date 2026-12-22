"""Offline tests: no Azure needed. They check the pipeline's logic, not the model's quality.

  cd ai/diagnosis && python -m pytest -q
"""
import io
import math
import struct
import sys
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pipeline.confidence import decide_status, score_candidates  # noqa: E402
from pipeline.diagnose import Deps, diagnose  # noqa: E402
from pipeline.kb import LocalRetriever, load_kb  # noqa: E402
from pipeline.llm import REASONING_SCHEMA, FakeLLM  # noqa: E402
from pipeline.safety import safety_warning  # noqa: E402

APP_FIELDS = {"reportId", "status", "repairType", "causes", "questions", "disclaimer", "createdAt",
              "confidenceStatus", "evidence"}


def deps(**kw):
    return Deps(llm=FakeLLM(), retriever=LocalRetriever(), **kw)


def cand(rt, *support, contradicts=()):
    return {"repairType": rt, "name": rt, "summary": "", "severity": "medium", "safeToDrive": True,
            "support": [{"source": s, "detail": "x", "strength": st} for s, st in support],
            "contradicts": [{"source": "text", "detail": "x"} for _ in contradicts]}


# --- knowledge base -------------------------------------------------------------

def test_kb_has_all_five_pages_with_prices():
    kb = load_kb()
    assert set(kb) == {"brake_grinding", "squealing_belt", "battery_starter_click", "check_engine_light", "oil_leak"}
    for p in kb.values():
        assert 0 < p.low < p.high
        assert p.questions(), p.repair_type


# --- confidence (honest mode) ---------------------------------------------------

def test_one_strong_text_clue_is_confident_but_capped():
    s = score_candidates([cand("brake_grinding", ("text", "strong"))], None, True)
    assert s[0]["confidence"] == 0.70
    assert decide_status(s, 0, True) == "confident"


def test_weak_text_needs_more():
    s = score_candidates([cand("squealing_belt", ("text", "weak"))], None, True)
    assert decide_status(s, 0, True) == "needs_more"


def test_llm_cannot_inflate_with_many_items_from_one_source():
    s = score_candidates([cand("oil_leak", ("text", "strong"), ("text", "strong"), ("text", "strong"))], None, True)
    assert s[0]["confidence"] <= 0.75


def test_two_sources_add_up():
    s = score_candidates([cand("squealing_belt", ("text", "weak"))],
                         {"label": "belt_squeal", "topLabel": "belt_squeal", "confidence": 0.8,
                          "scores": {"belt_squeal": 0.8, "normal": 0.1, "brake_noise": 0.05, "starter_click": 0.05}}, True)
    assert s[0]["confidence"] > 0.8 and s[0]["sources"] == ["sound", "text"]


def test_unclear_sound_adds_nothing():
    s = score_candidates([cand("squealing_belt", ("text", "weak"))],
                         {"label": "unclear", "topLabel": "belt_squeal", "confidence": 0.4,
                          "scores": {"belt_squeal": 0.4, "normal": 0.3}}, True)
    assert s[0]["confidence"] == 0.30


def test_poor_photo_is_ignored():
    s = score_candidates([cand("check_engine_light", ("photo", "strong"))], None, photo_usable=False)
    assert s[0]["confidence"] == 0.0


def test_close_runner_up_is_not_confident():
    s = score_candidates([cand("brake_grinding", ("text", "strong")), cand("squealing_belt", ("text", "strong"))], None, True)
    assert decide_status(s, 0, True) == "needs_more"


def test_contradiction_lowers_confidence():
    s = score_candidates([cand("oil_leak", ("text", "strong"), contradicts=[1])], None, True)
    assert s[0]["confidence"] < 0.5


def test_other_is_never_confident():
    s = score_candidates([cand("other", ("text", "strong"))], None, True)
    assert decide_status(s, 0, True) != "confident"


def test_inconclusive_after_max_rounds():
    s = score_candidates([cand("squealing_belt", ("text", "weak"))], None, True)
    assert decide_status(s, 2, True) == "inconclusive"


# --- full pipeline (offline stub) ------------------------------------------------

def test_response_matches_app_shape():
    r = diagnose({"reportId": "rep_1", "text": "Grinding metal noise when I press the brake pedal"}, deps())
    assert APP_FIELDS <= set(r)
    assert 1 <= len(r["causes"]) <= 3
    for c in r["causes"]:
        assert set(c) == {"name", "confidence", "severity", "safeToDrive", "summary"}
        assert 0 <= c["confidence"] <= 1
    assert r["confidenceStatus"] in {"confident", "needs_more", "inconclusive"}


def test_clear_brake_report_is_confident_with_price_and_safety():
    r = diagnose({"text": "Grinding metal noise when I press the brake pedal, worn brake pads"}, deps())
    assert r["repairType"] == "brake_grinding"
    assert r["confidenceStatus"] == "confident"
    assert "brake" in r["safetyWarning"].lower()
    assert r["fairPriceHint"]["low"] == 250
    assert "$250" in r["questions"][-1]
    assert "followUp" not in r


def test_vague_report_asks_a_follow_up():
    r = diagnose({"text": "Weird noise sometimes"}, deps())
    assert r["confidenceStatus"] == "needs_more"
    assert r["followUp"]["prompt"]
    assert r["followUp"]["requestedMedia"] in {"question", "photo", "audio", "video"}


def test_same_follow_up_is_not_asked_twice():
    first = diagnose({"text": "Weird noise sometimes"}, deps())
    second = diagnose({"text": "Weird noise sometimes",
                       "followUps": [{"prompt": first["followUp"]["prompt"], "answerText": "not sure"}]}, deps())
    if second["confidenceStatus"] == "needs_more":
        assert second["followUp"]["prompt"] != first["followUp"]["prompt"]


def test_gives_up_honestly_after_two_rounds():
    r = diagnose({"text": "Weird noise sometimes",
                  "followUps": [{"prompt": "a", "answerText": "not sure"}, {"prompt": "b", "answerText": "no idea"}]},
                 deps())
    assert r["confidenceStatus"] == "inconclusive"
    assert "followUp" not in r
    assert r["questions"]  # still gets general questions for the mechanic


def test_follow_up_answer_can_settle_it():
    r = diagnose({"text": "Squealing noise",
                  "followUps": [{"prompt": "When does the noise happen?",
                                 "answerText": "When I start the engine on cold mornings, it's the belt"}]}, deps())
    assert r["repairType"] == "squealing_belt"


def test_flashing_engine_light_always_warns():
    assert "misfir" in safety_warning(["the check engine light is flashing"], None).lower()


def test_no_warning_for_harmless_report():
    assert safety_warning(["engine light came on after filling up with gas"],
                          {"name": "x", "safeToDrive": True, "confidence": 0.7}) is None


# --- media -------------------------------------------------------------------

def _wav(seconds=1.0, freq=3000):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000)
        w.writeframes(b"".join(struct.pack("<h", int(8000 * math.sin(2 * math.pi * freq * i / 16000)))
                               for i in range(int(16000 * seconds))))
    return buf.getvalue()


class FakeSound:
    name = "fake_sound"

    def classify(self, wav):
        return {"label": "belt_squeal", "topLabel": "belt_squeal", "confidence": 0.85,
                "scores": {"belt_squeal": 0.85, "brake_noise": 0.05, "starter_click": 0.03, "normal": 0.07}}


class FakeSpeech:
    name = "fake_speech"

    def __init__(self, text):
        self.text = text

    def transcribe(self, wav):
        return self.text


def test_engine_sound_reaches_the_sound_model_and_counts():
    files = {"a.wav": _wav()}
    r = diagnose({"text": "squeal", "audioUrl": "a.wav"},
                 deps(sound=FakeSound(), speech=FakeSpeech(""), fetch=lambda u: files[u]))
    assert r["repairType"] == "squealing_belt"
    assert any(e.startswith("Sound: belt squeal") for e in r["evidence"])


def test_voice_note_is_treated_as_a_description_not_a_sound():
    files = {"v.wav": _wav()}
    r = diagnose({"audioUrl": "v.wav"},
                 deps(sound=FakeSound(),
                      speech=FakeSpeech("my car won't start it just makes a clicking noise and the battery seems dead"),
                      fetch=lambda u: files[u]))
    assert r["repairType"] == "battery_starter_click"
    assert not any(e.startswith("Sound:") for e in r["evidence"])


def test_missing_sound_model_does_not_break_anything():
    files = {"a.wav": _wav()}
    r = diagnose({"text": "squeal on cold mornings belt", "audioUrl": "a.wav"}, deps(fetch=lambda u: files[u]))
    assert r["status"] == "completed"
    assert "sound model not connected yet" in r["_meta"]["notes"]


def test_schema_is_strict_compatible():
    def walk(s):
        if s.get("type") == "object":
            assert s.get("additionalProperties") is False
            assert set(s["required"]) == set(s["properties"])
            for v in s["properties"].values():
                walk(v)
        if s.get("type") == "array":
            walk(s["items"])
    walk(REASONING_SCHEMA)


def test_video_gives_frames_and_audio_track(tmp_path):
    import subprocess
    import imageio_ffmpeg
    from pipeline import media
    v = tmp_path / "clip.mp4"
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=10",
                    "-f", "lavfi", "-i", "sine=frequency=3000", "-t", "4", "-shortest", "-pix_fmt", "yuv420p", str(v)], check=True)
    frames, audio = media.video_to_frames_and_audio(v.read_bytes())
    assert 3 <= len(frames) <= 4 and frames[0][:2] == b"\xff\xd8"
    assert audio and audio[:4] == b"RIFF"
    r = diagnose({"text": "squeal belt cold morning", "videoUrl": str(v)}, deps(sound=FakeSound(), speech=FakeSpeech("")))
    assert r["_meta"]["notes"] == [] and any(e.startswith("Sound:") for e in r["evidence"])
