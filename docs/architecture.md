# Architecture

## Components

| Component | Tech | Hosted on | Owner |
| --- | --- | --- | --- |
| Mobile app | React Native (Expo), TypeScript | iOS / Android (EAS builds) | Dakutsuki |
| Backend API | Node, TypeScript, Express or Fastify | Azure Container Apps | Goldherald |
| Database | Azure Cosmos DB (MongoDB API) | Azure | Goldherald |
| File storage | Azure Blob Storage | Azure | Goldherald |
| Website | Next.js + Tailwind | Azure Static Web Apps | Goldherald |
| Diagnosis service | Python | Azure Functions | Fever |
| Sound model | Python, pretrained audio model + classifier | Azure Machine Learning endpoint | Fever |
| Secrets, monitoring, moderation | Key Vault, Application Insights, Content Safety | Azure | Dome |

## Request flow

1. App asks the backend for upload links, uploads files straight to Blob Storage.
2. App creates a report. Backend saves it and calls the diagnosis service.
3. Diagnosis service fans out by input type:
   - **Audio** → sound model endpoint → class probabilities
   - **Photos** → GPT-4o-class model → what's visible, image quality
   - **Video** → ffmpeg: frames go to the photo step, audio track goes to the sound model
   - **Voice note** → Azure AI Speech → text
   - **Typed text** → used as is
4. Results are combined into an evidence bundle. Azure AI Search retrieves the matching knowledge-base pages.
5. The LLM returns causes, evidence and questions as structured JSON.
6. Confidence is computed **in code** from the evidence (sound probability, agreement between inputs, image quality), not taken from the LLM's own number. That decides `confident` / `needs_more` / `inconclusive`.
7. Backend returns the diagnosis; app fetches shops for the top cause's `repairType`.
8. After the visit, the outcome adds a real quote to the price data.

## Azure services (target: 10+ with spend)

Azure OpenAI · Azure AI Speech · Azure AI Search · Azure Machine Learning · Azure Functions · Cosmos DB · Blob Storage · Azure Maps · Container Apps · Static Web Apps · Key Vault · Application Insights · Azure AI Content Safety · Entra ID (if sign-in is added)

Tracker with eligibility checks: [`infra/azure-services.md`](../infra/azure-services.md)
