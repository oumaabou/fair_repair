# CI/CD workflows

Owner: **Dome** · Due: **Dec 12, 2026**

Workflow files (`*.yml`) go in this folder. Planned:

| Workflow | Trigger | Does |
| --- | --- | --- |
| `backend.yml` | PR or push touching `backend/**` | Install, lint, test; on `main`: build container and deploy to Azure Container Apps |
| `web.yml` | PR or push touching `web/**` | Install, lint, build; on `main`: deploy to Azure Static Web Apps |
| `ai.yml` | PR or push touching `ai/diagnosis/**` | Install, test; on `main`: deploy to Azure Functions |

Use GitHub Actions secrets or OIDC login to Azure. Never put keys in the workflow files.
Add each workflow once its folder has a working project, so CI doesn't fail on empty folders.
