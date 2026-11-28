# Diagnosis service

Python · Azure Functions · called only by the backend

## Input / output

- **Input:** report data (blob paths, description, car, follow-up answers)
- **Output:** the diagnosis JSON in [`docs/api-contract.md`](../../docs/api-contract.md)

## Suggested structure

```
diagnosis/
  function_app.py       # HTTP entry point
  pipeline/
    audio.py            # calls the sound model endpoint
    vision.py           # photos and video frames → GPT-4o-class model
    video.py            # ffmpeg: frames + audio track
    speech.py           # Azure AI Speech
    retrieve.py         # Azure AI Search over the knowledge base
    reason.py           # LLM call with structured output
    confidence.py       # computes confidence + status from the evidence
    followup.py         # picks the one input that would help most
    safety.py           # red-flag rules (always override)
  config/
    thresholds.yaml     # confident / needs_more cut-offs: tune with eval/
  prompts/
    system.md
  tests/
  requirements.txt
```

## Rules

- Confidence is computed in `confidence.py` from the evidence, never copied from the LLM.
- Safety rules run last and can't be overridden by low confidence.
- Max 2 follow-up rounds, then `inconclusive`.
- Thresholds live in `config/thresholds.yaml`, not in code.
