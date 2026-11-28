# Fair Repair

**Know what's wrong with your car, what it should cost, and what to ask before you pay.**

Fair Repair is a mobile app for drivers who aren't car experts, especially women, who are often quoted higher repair prices. The driver records the engine sound, takes a photo or video, or describes the problem. The app returns:

1. **Likely causes**, each with a confidence score, and an honest "we're not sure" when it isn't confident
2. **A fair local price range**, based on real shop quotes
3. **The best nearby shops** that do that repair, ranked by price and distance
4. **Questions to ask the mechanic**, plus the fair price to mention

Built for **Microsoft Imagine Cup 2027** (Student Startup category). Submission target: **Feb 25, 2027**.

---

## How it works

```
Mobile app ──uploads──▶ Blob Storage
     │
     └──▶ Backend API (Node, Container Apps) ──▶ Cosmos DB (shops, prices, reports)
                 │                          └──▶ Azure Maps (distance)
                 ▼
          AI diagnosis service (Python, Azure Functions)
            ├─ Sound model (Azure ML endpoint)        ← audio
            ├─ GPT-4o-class vision (Azure OpenAI)      ← photos, video frames
            ├─ Azure AI Speech                         ← voice notes
            └─ Azure AI Search (repair knowledge base) ← grounding
                 ▼
          Diagnosis JSON: status, causes, evidence, questions, follow-up
```

Full details: [`docs/architecture.md`](docs/architecture.md) · API: [`docs/api-contract.md`](docs/api-contract.md)

---

## Repository map

| Folder | What's inside | Owner |
| --- | --- | --- |
| [`mobile/`](mobile/) | React Native (Expo) app | Dakutsuki |
| [`backend/`](backend/) | Node + TypeScript API, Cosmos DB models, shop search, import scripts | Goldherald |
| [`web/`](web/) | Next.js + Tailwind landing page (stretch: shop portal) | Goldherald |
| [`ai/`](ai/) | Diagnosis service, sound model, knowledge base, evaluation | Fever |
| [`infra/`](infra/) | Azure setup notes, service tracker, deployment config | Dome |
| [`research/`](research/) | Survey, interviews, shop quotes, user testing | Dome |
| [`pitch/`](pitch/) | Deck, pitch video, demo video assets | Fever |
| [`docs/`](docs/) | API contract, architecture, decisions log | Everyone |

Each folder has its own README with setup steps and conventions.

---

## Team

| Person | Role |
| --- | --- |
| Fever | AI (diagnosis + sound model), pitch |
| Dakutsuki | Mobile app, repair-shop sound recordings |
| Goldherald | Backend, database, website, API contract |
| Dome | Azure, security, CI/CD, research and validation |

---

## Checkpoints

| Date | Checkpoint |
| --- | --- |
| Dec 2, 2026 | API contract and 5 MVP problems agreed |
| Dec 23, 2026 | Each part works on its own |
| Jan 13, 2027 | End-to-end demo for at least 3 problems |
| Feb 3, 2027 | Feature freeze, user testing done |
| Feb 25, 2027 | Submit |

**MVP problems:** brake grinding/squeal, squealing belt, battery/starter click, check-engine light, oil leak.

---

## Working together

- Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before your first pull request.
- Work in your own folder. Changing someone else's folder or the API contract needs their OK.
- **Never commit keys or secrets.** Copy `.env.example` to `.env` locally; real keys live in Azure Key Vault.
- Keep this repo **private**: research data and recordings may contain personal information.
