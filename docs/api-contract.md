# Fair Repair — Final API Contract (Dec 2, 2026)

- **Owner:** Goldherald
- **Machine-readable spec:** [`openapi.yaml`](./openapi.yaml) (`v1.0.0`)
- **Rule:** Any changes after Dec 2 require a message in the group chat and sign-off from whoever is affected (Dakutsuki, Fever, or Dome).

---

## Canonical 5 MVP `repairType` Slugs

All services (mobile app, backend, AI diagnosis, shop-quote spreadsheet) use these exact keys:

| Slug | Problem |
| --- | --- |
| `brake_grinding` | Brake grinding / squeal |
| `squealing_belt` | Squealing belt |
| `battery_starter_click` | Battery / starter click |
| `check_engine_light` | Check-engine light |
| `oil_leak` | Oil leak |
| `other` | Fallback for any other car problem |

---

## Endpoints

### 1. `POST /uploads/url`
Request a short-lived Azure Blob Storage SAS URL so the app uploads audio/photo/video directly.
- **Body:** `{ "mediaType": "audio" | "image" | "video", "contentType": "audio/m4a", "sizeBytes": 245760 }`
- **Response (`200`):** `{ "uploadUrl": "...", "blobUrl": "...", "expiresAt": "..." }`

### 2. `POST /reports`
Submit a car problem report (any combination of `text`, `audioUrl`, `imageUrls`, `videoUrl`) with optional `lat`/`lng`.
- **Body:** `{ "text": "...", "audioUrl": "...", "imageUrls": ["..."], "videoUrl": "...", "lat": 30.2672, "lng": -97.7431 }`
- **Response (`201`):** `{ "reportId": "rep_...", "status": "processing", "createdAt": "..." }`

### 3. `GET /reports/{id}/diagnosis`
Poll for the AI diagnosis result (`status`: `processing` | `completed` | `failed`).
- **Response (`200`):**
  - `repairType`: one of the canonical slugs
  - `causes`: 1–3 items, each `{ name, confidence (0–1), severity ("low"|"medium"|"high"), safeToDrive (boolean), summary }`
  - `questions`: array of plain-English questions to ask the mechanic
  - `fairPriceHint`: `{ low, high, median, quoteCount, currency: "USD" }`
  - `disclaimer`: `"This is an AI-assisted estimate, not a certified inspection. Confirm all findings with a licensed mechanic before approving work."`

### 4. `GET /shops?repair=...&lat=...&lng=...&radiusMiles=25`
Find local shops that do the repair, sorted by price/distance, plus the fair-price range (middle 50% / IQR of quotes).
- **Response (`200`):**
  - `repair`: canonical slug
  - `fairPriceRange`: `{ low, high, median, quoteCount, currency: "USD" }`
  - `shops`: `[{ id, name, address, phone, lat, lng, distanceMiles, quotedPriceUsd, quoteDate, source }]`

### 5. `POST /reports/{id}/outcome`
Record the real quote the driver received after visiting a shop (feeds back into the fair-price dataset).
- **Body:** `{ "shopId": "shop_austin_01", "shopName": "...", "repairType": "brake_grinding", "quotedPriceUsd": 340, "workPerformed": "...", "notes": "..." }`
- **Response (`201`):** `{ "outcomeId": "out_...", "reportId": "rep_...", "updatedFairPriceRange": { ... } }`

### 6. `GET /health`
Health check for container probes (`200 { "status": "ok", "mode": "mock" | "prod", "timestamp": "..." }`).
