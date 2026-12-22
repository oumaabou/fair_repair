# Diagnosis service

Owner: **Fever** · Python · Azure Functions · called only by the backend

Turns a report (text, photos, video, engine sound or voice note, follow-up answers) into the diagnosis the app shows: likely causes, an honest confidence status, the evidence behind it, a follow-up request when it isn't sure, questions to ask the mechanic, a fair price hint and a safety warning.

## How it works

```
report ──► media ──► evidence lines ──► knowledge base ──► LLM (structured JSON) ──► confidence in code ──► response
            │                              │                  candidates +             confident /
            ├ photos ─► GPT-4o-class vision│                  support/contradicts      needs_more /
            ├ video ──► ffmpeg frames + audio track          per piece of evidence     inconclusive
            ├ audio ──► Azure AI Speech: words? ─► voice note (description)
            │                          no words ─► sound model (Azure ML endpoint)
            └ follow-up answers                                       ▼
                                                   follow-up · mechanic questions · fair price · safety rules
```

- **Confidence is computed in code** (`pipeline/confidence.py`), never taken from the LLM. The LLM only lists which evidence supports or contradicts each cause and marks it strong or weak; the weights live in `config/thresholds.yaml`.
- **Honest mode:** `confident` (top cause ≥ 0.70 and clearly ahead), otherwise `needs_more` with **one** follow-up (a tap-to-answer question, or a request for a sound/photo), at most 2 rounds, then `inconclusive` with general questions for the mechanic.
- **Safety rules** (`pipeline/safety.py`) run on everything said or seen, whatever the confidence.
- **Every input fails soft:** a broken photo or a missing sound model is skipped and noted in `_meta.notes`; the diagnosis still runs.

## API (for Goldherald)

`POST /api/diagnose` with header `x-functions-key: <function key>`

```json
{
  "reportId": "rep_01...",
  "text": "Squealing noise",
  "audioUrl": "https://...blob.../audio.m4a?sas",
  "imageUrls": ["https://...?sas"],
  "videoUrl": null,
  "followUps": [
    { "prompt": "When does the noise happen?", "answerText": "When I start the engine" }
  ]
}
```

- Send the URLs exactly as the app gave them (SAS URLs must still be valid for a minute or two).
- **`followUps`**: every follow-up the driver has answered so far, in order. Include `prompt` = the `followUp.prompt` we returned last time, so we don't ask the same thing twice. When the app calls `POST /reports/{id}/follow-up`, append its body to this list and call `/api/diagnose` again.

Response = `DiagnosisResponse` as in `mobile/src/types/api.ts`:

| Field | Notes |
| --- | --- |
| `status` | always `completed` (backend sets `processing` / `failed` itself) |
| `repairType`, `causes` (1–3), `questions`, `disclaimer`, `createdAt` | as in the contract |
| `confidenceStatus` | `confident` / `needs_more` / `inconclusive` |
| `evidence` | e.g. `"You said: squeals on cold mornings"`, `"Sound: belt squeal (81%)"` |
| `followUp` | only when `needs_more`: `{prompt, question, requestedMedia: question\|photo\|audio\|video, options[]}` |
| `safetyWarning` | only when there is one |
| `fairPriceHint` | knowledge-base default range, `quoteCount: 0`. **Replace it with your real quote range** when you have quotes for that `repairType` |
| `_meta` | debugging only (which services ran, scores, notes). Strip it before sending to the app |

`GET /api/health` → `{"status": "ok"}` (no key needed).

> The OpenAPI file (`docs/openapi.yaml`) doesn't list `confidenceStatus`, `evidence`, `followUp`, `safetyWarning` or `POST /reports/{id}/follow-up` yet, though the app already uses them. Goldherald owns that file.

## Files

```
diagnosis/
  function_app.py              # Azure Functions: /api/diagnose, /api/health
  pipeline/
    diagnose.py                # the pipeline (start reading here)
    media.py                   # download, video -> frames + audio, speech-to-text, sound model client
    llm.py                     # Azure OpenAI structured output (+ FakeLLM stub for tests)
    kb.py                      # knowledge base + retrieval (local, or Azure AI Search)
    confidence.py              # scores + confident / needs_more / inconclusive
    followup.py                # picks the one follow-up that helps most
    questions.py               # mechanic questions + fair price line
    safety.py                  # safety rules
    config.py
  prompts/system.md            # the reasoning prompt
  config/thresholds.yaml       # honest-mode weights and cut-offs (tune with the eval)
  scripts/
    run_eval.py                # runs ai/eval/scenarios.csv and scores it
    build_search_index.py      # loads the knowledge base into Azure AI Search
  tests/test_pipeline.py       # offline tests (no Azure needed)
```

## Run it

```bash
cd ai/diagnosis
pip install -r requirements.txt

# 1. Offline tests (no Azure): checks the logic
python -m pytest -q

# 2. Real run: fill in local.settings.json from local.settings.example.json (or export the same names), then
python scripts/run_eval.py                 # see the scores
python scripts/run_eval.py --append --note "v1 text-only"   # log them in ai/eval/results.md

# 3. Azure AI Search grounding (once): needs AZURE_SEARCH_ENDPOINT + admin AZURE_SEARCH_KEY
python scripts/build_search_index.py
#    With AZURE_SEARCH_* set, the pipeline retrieves from the index; without, it uses the local pages.

# 4. Run as a function locally / deploy (Azure Functions Core Tools)
func start
func azure functionapp publish <function-app-name>
```

**Environment variables** (Key Vault in production, `local.settings.json` locally, never committed):
`AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`, `AZURE_OPENAI_API_VERSION` (structured outputs need `2024-08-01-preview` or later), `AZURE_OPENAI_DEPLOYMENT` (a GPT-4o-class model), optional `AZURE_OPENAI_VISION_DEPLOYMENT`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `AZURE_SEARCH_ENDPOINT`, `AZURE_SEARCH_KEY`, `AZURE_SEARCH_INDEX`, `SOUND_MODEL_ENDPOINT`, `SOUND_MODEL_KEY`. Speech, Search and the sound model are optional: each is skipped if not set.

## Tuning honest mode

Run the eval, then look at **confident-and-correct**: when it says `confident`, how often is it right? It should be at least `confident_min` (70%). If it's lower, raise `confident_min` or lower the `text` strengths in `config/thresholds.yaml`. If it almost never says `confident` on clear cases, do the opposite. Change one number at a time and log each run.
