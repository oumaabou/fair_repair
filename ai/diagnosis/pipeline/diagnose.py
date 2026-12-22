"""The diagnosis pipeline (late fusion).

  report -> media to evidence (photos, video frames, voice notes, engine sound)
         -> knowledge-base retrieval
         -> LLM: candidate causes + which evidence supports / contradicts each (structured JSON)
         -> confidence computed in code -> confident / needs_more / inconclusive
         -> follow-up question (if not confident), mechanic questions, fair price, safety warning

Input (from the backend):
  {"reportId", "text", "audioUrl", "imageUrls", "videoUrl",
   "followUps": [{"prompt", "answerText", "audioUrl", "imageUrls", "videoUrl"}, ...]}
  `followUps[].prompt` is the follow-up we asked last time, so it isn't asked again.

Output: the DiagnosisResponse shape in mobile/src/types/api.ts (plus `_meta` for debugging).
"""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass, field
from pathlib import Path

from . import media
from .config import DIAG_DIR, DISCLAIMER, thresholds
from .confidence import decide_status, score_candidates
from .followup import choose
from .kb import get_retriever
from .llm import get_llm
from .questions import build_questions, fair_price_hint
from .safety import safety_warning

SYSTEM_PROMPT = (DIAG_DIR / "prompts" / "system.md").read_text(encoding="utf-8")
SOURCE_LABEL = {"text": "You said", "followup": "Your answer", "photo": "Photo", "video": "Video"}
SOUND_NAMES = {"brake_noise": "brake noise", "belt_squeal": "belt squeal",
               "starter_click": "starter click", "normal": "healthy engine"}


@dataclass
class Deps:
    llm: object = None
    retriever: object = None
    speech: object = None
    sound: object = None
    fetch: object = media.fetch

    @classmethod
    def from_env(cls) -> "Deps":
        llm = get_llm()
        if llm is None:
            raise RuntimeError("Azure OpenAI is not configured (AZURE_OPENAI_ENDPOINT / _KEY / _DEPLOYMENT).")
        return cls(llm=llm, retriever=get_retriever(), speech=media.get_speech(), sound=media.get_sound())


@dataclass
class Evidence:
    lines: list[str] = field(default_factory=list)
    texts: list[str] = field(default_factory=list)  # everything said or seen, for the safety rules
    images: list[str] = field(default_factory=list)  # data URLs
    image_sources: list[str] = field(default_factory=list)
    sound: dict | None = None
    have: dict = field(default_factory=lambda: {"audio": False, "photo": False, "video": False, "text": False})
    photo_usable: bool = False
    notes: list[str] = field(default_factory=list)


def _handle_audio(raw: bytes, ev: Evidence, deps: Deps, origin: str):
    try:
        wav = media.to_wav16k(raw)
    except Exception as e:
        ev.notes.append(f"{origin}: couldn't read audio ({e.__class__.__name__})")
        return
    transcript = ""
    if deps.speech:
        try:
            transcript = deps.speech.transcribe(wav)
        except Exception as e:
            ev.notes.append(f"{origin}: speech-to-text failed ({e.__class__.__name__})")
    if transcript and media.is_voice_note(transcript):
        ev.lines.append(f"Voice note: {transcript}")
        ev.texts.append(transcript)
        ev.have["text"] = True
        return
    ev.have["audio"] = True
    if deps.sound:
        try:
            ev.sound = deps.sound.classify(wav)
        except Exception as e:
            ev.notes.append(f"{origin}: sound model unavailable ({e.__class__.__name__})")
    else:
        ev.notes.append("sound model not connected yet")


def gather(report: dict, deps: Deps) -> Evidence:
    ev = Evidence()
    if report.get("text"):
        ev.lines.append(f"Driver's description: {report['text']}")
        ev.texts.append(report["text"])
        ev.have["text"] = True

    inputs = [("report", report)] + [(f"follow-up {i + 1}", f) for i, f in enumerate(report.get("followUps") or [])]
    for origin, item in inputs:
        if origin != "report" and item.get("answerText"):
            asked = item.get("prompt") or "follow-up question"
            ev.lines.append(f"Follow-up answer: asked '{asked}' -> '{item['answerText']}'")
            ev.texts.append(item["answerText"])
        for url in item.get("imageUrls") or []:
            try:
                ev.images.append(media.to_data_url(deps.fetch(url), url))
                ev.image_sources.append("photo")
                ev.have["photo"] = True
            except Exception as e:
                ev.notes.append(f"{origin}: couldn't load a photo ({e.__class__.__name__})")
        if item.get("videoUrl"):
            try:
                frames, audio = media.video_to_frames_and_audio(deps.fetch(item["videoUrl"]))
                for f in frames:
                    ev.images.append(media.to_data_url(f, "frame.jpg"))
                    ev.image_sources.append("video")
                ev.have["video"] = bool(frames)
                if audio:
                    _handle_audio(audio, ev, deps, f"{origin} video")
            except Exception as e:
                ev.notes.append(f"{origin}: couldn't process the video ({e.__class__.__name__})")
        if item.get("audioUrl"):
            try:
                _handle_audio(deps.fetch(item["audioUrl"]), ev, deps, origin)
            except Exception as e:
                ev.notes.append(f"{origin}: couldn't load audio ({e.__class__.__name__})")

    if ev.images:
        try:
            v = deps.llm.describe_images(ev.images[:8])
            good = 0
            for i, img in enumerate(v.get("images", [])):
                src = ev.image_sources[i] if i < len(ev.image_sources) else "photo"
                ignored = img["quality"] == thresholds()["image"]["ignore_if_quality"]
                good += not ignored
                ev.lines.append(f"{'Photo' if src == 'photo' else 'Video frame'} {i + 1} "
                                f"({'poor quality, ignore' if ignored else 'good quality'}): {img['shows']}")
            ev.photo_usable = good > 0
            if ev.photo_usable:
                for w in v.get("warning_lights", []):
                    ev.lines.append(f"Photo: warning light visible: {w}")
                for f in v.get("findings", []):
                    ev.lines.append(f"Photo: {f}")
                ev.texts += v.get("warning_lights", []) + v.get("findings", [])
        except Exception as e:
            ev.notes.append(f"photo analysis failed ({e.__class__.__name__})")

    if ev.sound:
        if ev.sound.get("label") == "unclear" or "scores" not in ev.sound:
            ev.lines.append("Sound model: unclear (no confident match)")
        else:
            top = ev.sound["topLabel"]
            ev.lines.append(f"Sound model: {SOUND_NAMES.get(top, top)} ({ev.sound['confidence']:.0%}); "
                            f"all scores {ev.sound['scores']}")
    return ev


def _evidence_strings(top: dict, ev: Evidence) -> list[str]:
    out = []
    for s in top.get("support", []):
        if s["source"] in ("photo", "video") and not ev.photo_usable:
            continue
        out.append(f"{SOURCE_LABEL.get(s['source'], s['source'])}: {s['detail']}")
    if ev.sound and ev.sound.get("label") not in (None, "unclear") and "scores" in ev.sound:
        lab = ev.sound["topLabel"]
        out.append(f"Sound: {SOUND_NAMES.get(lab, lab)} ({ev.sound['confidence']:.0%})")
    for c in top.get("contradicts", []):
        out.append(f"Doesn't fit: {c['detail']}")
    return out[:6]


def diagnose(report: dict, deps: Deps) -> dict:
    ev = gather(report, deps)
    follow_ups = report.get("followUps") or []
    rounds = len(follow_ups)
    asked = {f.get("prompt") for f in follow_ups if f.get("prompt")}

    if not ev.lines:
        ev.lines.append("No usable input was provided.")
    query = " ".join(ev.texts) or "car problem"
    knowledge = deps.retriever.retrieve(query)
    user = "EVIDENCE\n" + "\n".join(f"- {l}" for l in ev.lines) + "\n\nKNOWLEDGE BASE\n" + knowledge
    out = deps.llm.reason(SYSTEM_PROMPT, user)

    scored = score_candidates(out["candidates"], ev.sound, ev.photo_usable)
    follow = choose(scored, ev.have, out.get("missing"), asked)
    status = decide_status(scored, rounds, can_ask_more=follow is not None)
    top = scored[0]
    repair_type = top["repairType"]
    confident = status == "confident"

    resp = {
        "reportId": report.get("reportId", ""),
        "status": "completed",
        "repairType": repair_type,
        "causes": [{"name": c["name"], "confidence": c["confidence"], "severity": c["severity"],
                    "safeToDrive": c["safeToDrive"], "summary": c["summary"]} for c in scored[:3]],
        "questions": build_questions(repair_type, out.get("questions", []), confident),
        "confidenceStatus": status,
        "evidence": _evidence_strings(top, ev),
        "disclaimer": DISCLAIMER,
        "createdAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "_meta": {"llm": getattr(deps.llm, "name", "?"), "retriever": getattr(deps.retriever, "name", "?"),
                  "sound": getattr(deps.sound, "name", None), "speech": getattr(deps.speech, "name", None),
                  "rounds": rounds, "notes": ev.notes,
                  "scores": [(c["repairType"], c["confidence"], c["sources"]) for c in scored]},
    }
    warning = safety_warning(ev.texts, top)
    if warning:
        resp["safetyWarning"] = warning
    hint = fair_price_hint(repair_type) if repair_type != "other" else None
    if hint:
        resp["fairPriceHint"] = hint
    if status == "needs_more" and follow:
        resp["followUp"] = follow
    return resp
