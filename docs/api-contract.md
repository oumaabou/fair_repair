# API contract (DRAFT)

Owner: **Goldherald** · Final by **Dec 2, 2026** · After that, changes follow `CONTRIBUTING.md`.

This is how the app, backend and AI service talk to each other. Everyone builds against this. The mock server returns exactly these sample responses until the real pieces are ready.

Base URL: `EXPO_PUBLIC_API_BASE_URL` (mock first, real from Jan 10).

---

## 1. Get an upload link

`POST /uploads`

```json
// request
{ "files": [ { "kind": "audio", "contentType": "audio/m4a" }, { "kind": "photo", "contentType": "image/jpeg" } ] }

// response
{ "uploads": [
  { "kind": "audio", "blobPath": "uploads/abc123/audio.m4a", "uploadUrl": "https://...sas..." },
  { "kind": "photo", "blobPath": "uploads/abc123/photo1.jpg", "uploadUrl": "https://...sas..." }
] }
```

The app uploads each file straight to `uploadUrl` (HTTP PUT), then creates the report.

## 2. Create a report

`POST /reports`

```json
// request
{
  "audio": "uploads/abc123/audio.m4a",
  "photos": ["uploads/abc123/photo1.jpg"],
  "video": null,
  "voiceNote": null,
  "description": "Squeals when I start it on cold mornings",
  "car": { "make": "Toyota", "model": "Corolla", "year": 2015 },
  "location": { "lat": 40.7128, "lng": -74.0060 }
}

// response
{ "reportId": "rep_01H...", "status": "processing" }
```

At least one of `audio`, `photos`, `video`, `voiceNote`, `description` is required.

## 3. Get the diagnosis

`GET /reports/{reportId}/diagnosis`

While processing: `{ "status": "processing" }`. The app polls every 2 s.

When done:

```json
{
  "status": "confident",
  "causes": [
    {
      "id": "belt_squeal",
      "name": "Worn or loose serpentine belt",
      "confidence": 0.78,
      "severity": "medium",
      "safeToDrive": true,
      "repairType": "serpentine_belt_replacement"
    },
    {
      "id": "pulley_bearing",
      "name": "Failing idler or tensioner pulley",
      "confidence": 0.14,
      "severity": "medium",
      "safeToDrive": true,
      "repairType": "pulley_replacement"
    }
  ],
  "evidence": [
    "Sound: belt squeal (81%)",
    "You said: happens on cold starts",
    "Photo: cracking visible on belt"
  ],
  "questions": [
    "Can you show me the wear on the old belt?",
    "Is it the belt, the tensioner, or both?",
    "Is this price for parts and labor together?",
    "I've seen this usually costs between [low] and [high]. Can you explain the difference?"
  ],
  "safetyWarning": null,
  "followUp": null,
  "disclaimer": "This is a likely cause, not a final diagnosis. Confirm with a mechanic."
}
```

### `status` values

| Value | Meaning | App shows |
| --- | --- | --- |
| `processing` | Still working | Progress screen |
| `confident` | Top cause is above the confidence threshold | Diagnosis + why |
| `needs_more` | Not confident; one more input would help | Scores + the `followUp` request |
| `inconclusive` | Not confident and nothing more to ask | Honest message + general questions |

### `followUp` (only when `status` is `needs_more`)

```json
{
  "type": "question",
  "prompt": "When does the noise happen?",
  "options": ["When braking", "When starting the engine", "All the time"]
}
```

`type` is one of `question`, `photo`, `sound`, `video`, `description`.
The answer goes to `POST /reports/{reportId}/follow-up` (below). Maximum 2 follow-up rounds.

### `safetyWarning`

If set (e.g. `"Grinding brakes can fail. Don't drive until checked."`), the app shows it at the top no matter the status.

## 4. Answer a follow-up

`POST /reports/{reportId}/follow-up`

```json
// request: one of
{ "answer": "When starting the engine" }
{ "photos": ["uploads/abc123/photo2.jpg"] }
{ "audio": "uploads/abc123/audio2.m4a" }

// response
{ "reportId": "rep_01H...", "status": "processing" }
```

Then poll the diagnosis again.

## 5. Find shops

`GET /shops?repairType=serpentine_belt_replacement&lat=40.7128&lng=-74.0060&radiusKm=25`

```json
{
  "repairType": "serpentine_belt_replacement",
  "fairRange": { "low": 120, "median": 165, "high": 210, "currency": "USD", "basedOnQuotes": 14 },
  "shops": [
    {
      "id": "shop_042",
      "name": "Example Auto Care",
      "address": "123 Main St",
      "phone": "+1-555-0100",
      "distanceKm": 2.4,
      "quotedPrice": 150,
      "priceVsFair": "below",
      "lat": 40.72, "lng": -74.01
    }
  ]
}
```

`fairRange`: low/high = middle 50% of quotes, plus median. `priceVsFair`: `below` / `within` / `above`.

## 6. Report the outcome

`POST /reports/{reportId}/outcome`

```json
{ "shopId": "shop_042", "quotedPrice": 160, "repairType": "serpentine_belt_replacement", "fixed": true }
```

Response: `{ "ok": true }`. Adds the quote to the fair-price data.

---

## Errors

All errors: `{ "error": { "code": "string", "message": "string" } }` with a matching HTTP status.

## Changelog

| Date | Change | Agreed by |
| --- | --- | --- |
| 2026-11-28 | First draft | — |
