# Backend API

Owner: **Goldherald** · Node + TypeScript · Azure Container Apps · Cosmos DB

Implements [`docs/api-contract.md`](../docs/api-contract.md).

## Suggested structure

```
backend/
  src/
    routes/            # uploads, reports, shops, outcomes
    models/            # report, shop, service, quote, outcome
    services/
      blob.ts          # SAS upload links
      diagnosis.ts     # calls the AI service (canned response until it's live)
      maps.ts          # Azure Maps distance
      pricing.ts       # fair range: median + middle 50% of quotes
    index.ts
  mock/                # mock server returning the contract's sample JSON
  scripts/
    import-quotes.ts   # loads research/shop-quotes/*.csv into Cosmos DB
  Dockerfile
  package.json
```

## Collections (Cosmos DB)

| Collection | Key fields |
| --- | --- |
| `reports` | id, inputs (blob paths, text), car, location, diagnosis, followUps, createdAt |
| `shops` | id, name, address, lat, lng, phone |
| `services` | shopId, repairType |
| `quotes` | shopId, repairType, priceUsd, date, source (`research` / `user`) |
| `outcomes` | reportId, shopId, repairType, quotedPrice, fixed |

## Getting started

```bash
cd backend
npm install
cp ../.env.example .env   # fill in values from Dome
npm run dev
```

## Key dates

| Task | Due |
| --- | --- |
| Contract draft / final | Nov 30 / Dec 2 |
| Mock server live | Dec 4 |
| Spreadsheet columns agreed with Dome | Dec 5 |
| Data models | Dec 12 |
| Uploads | Dec 16 |
| Import script | Dec 23 |
| Shop search + fair range | Dec 30 |
| Connect diagnosis service | Jan 6 |
| Outcomes; real backend to Dakutsuki | Jan 10 |
