# AI

Owner: **Fever** · Python

```
ai/
  diagnosis/        # the service the backend calls (Azure Functions)
  sound-model/      # engine sound classifier (Azure ML)
  knowledge-base/   # one page per MVP problem, indexed in Azure AI Search
  eval/             # test scenarios and results
```

## How a diagnosis is made (late fusion)

```
audio      → sound model          → class probabilities
photos     → GPT-4o-class vision  → visible issues + image quality
video      → ffmpeg → frames (to vision) + audio track (to sound model)
voice note → Azure AI Speech      → text
text       → as is
        ↓
evidence bundle + knowledge-base pages (Azure AI Search)
        ↓
LLM → causes, evidence, questions (structured JSON)
        ↓
confidence computed in code → confident / needs_more / inconclusive
```

Only the sound model is trained by us. Everything else is prompting + the knowledge base.

## Order of work

1. Text-only diagnosis (Dec 16)
2. Knowledge base + grounding, questions generator (Dec 23)
3. Photos, video, voice notes (Jan 6)
4. Sound model (Jan 20, go/no-go)
5. Sound added to diagnosis (Jan 24)
