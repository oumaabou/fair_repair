# Contributing

## Branches

- `main` is always deployable. Nobody pushes to it directly.
- Branch from `main` using `<area>/<short-description>`:
  - `mobile/capture-screen`
  - `backend/shop-search`
  - `ai/sound-baseline`
  - `infra/key-vault`
  - `web/landing-page`

## Pull requests

1. Keep PRs small: one feature or fix.
2. Fill in the PR template.
3. Changes inside your own folder: one approval from anyone.
4. Changes in someone else's folder: approval from that folder's owner (see `.github/CODEOWNERS`).
5. Merging to `main` triggers deployment once CI/CD is set up.

## Changing the API contract

`docs/api-contract.md` is how the four parts talk to each other. After **Dec 2, 2026**:

1. Post the proposed change in the group chat first.
2. Get an OK from everyone it affects (usually mobile + backend + AI).
3. Update the contract and the mock server in the same PR.
4. Add a line to the contract's changelog.

No silent changes. A broken contract blocks everyone.

## Secrets

- Never commit API keys, connection strings or `.env` files.
- Add new variable names (not values) to `.env.example`.
- Real values go in Azure Key Vault. Ask Dome.
- If you commit a key by accident, tell Dome immediately so it can be rotated. Deleting the commit is not enough.

## Commits

Short, present tense, say what changed: `add shop search by distance`, `fix upload progress on Android`.

## Weekly check-in

30 minutes, once a week. Each person shows what works, however small, and flags anything blocking them.
