# Infrastructure

Owner: **Dome** · Azure, security, CI/CD, monitoring

## Setup checklist

- [ ] Azure subscription active, one resource group, budget alert (Dec 2)
- [ ] Access for all four team members (Dec 2)
- [ ] All services created, names/endpoints listed below, keys in Key Vault (Dec 5)
- [ ] Service tracker checked against the official eligible list (Dec 5)
- [ ] GitHub Actions deploy backend + web from `main` (Dec 12)
- [ ] Application Insights + Content Safety wired in (Jan 13)
- [ ] Security pass done (Jan 27)
- [ ] Every service shows at least 1 USD spend (Feb 20)

## Resources

Fill in as you create them. **Names and endpoints only, never keys.**

| Service | Resource name | Region | Endpoint |
| --- | --- | --- | --- |
| Resource group | | | |
| Azure OpenAI | | | |
| Azure AI Speech | | | |
| Azure AI Search | | | |
| Azure Machine Learning | | | |
| Azure Functions | | | |
| Cosmos DB | | | |
| Blob Storage | | | |
| Azure Maps | | | |
| Container Apps | | | |
| Static Web Apps | | | |
| Key Vault | | | |
| Application Insights | | | |
| Content Safety | | | |

## Security pass (by Jan 27)

- [ ] Every API endpoint needs a key or token
- [ ] Rate limits on the API
- [ ] Upload size and file-type limits
- [ ] Recordings deleted after processing, or kept only with consent
- [ ] Privacy note in the app
- [ ] No secrets in the repo history
