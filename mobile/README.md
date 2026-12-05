# Mobile app

Owner: **Dakutsuki** · React Native (Expo) + TypeScript

## Screens

1. **Home**: start a new report
2. **Capture**: record sound (10–20 s, level meter), photo/video, type or speak a description
3. **Processing**: upload progress, then waiting for the diagnosis
4. **Results**: three states from the API's `status`:
   - `confident`: causes, confidence bars, "Why we think this", questions with copy button
   - `needs_more`: scores + the follow-up request (tap options, or capture another input)
   - `inconclusive`: honest message + general questions
   - `safetyWarning` always shown on top when present
5. **Shops**: fair range at the top, list by price and distance, Call and Directions buttons
6. **After the visit**: report the quote you got

## Suggested structure

```
mobile/
  app/                 # Expo Router screens
    index.tsx          # Home
    capture.tsx
    processing.tsx
    results/[id].tsx
    shops/[id].tsx
    outcome/[id].tsx
  src/
    api/               # typed client generated from docs/api-contract.md
    components/
    hooks/
    config.ts          # API base URL: mock → real is a one-line change
  assets/
  app.json
  package.json
```

## Getting started

```bash
cd mobile
npx create-expo-app@latest . --template
npx expo start
```

Set `EXPO_PUBLIC_API_BASE_URL` to the mock server URL (from Goldherald, by Dec 4).

## Key dates

| Task | Due |
| --- | --- |
| Setup + screen sketches | Dec 6 |
| Capture + upload | Dec 16 |
| Results screen | Dec 23 |
| Shops screen | Dec 30 |
| After-the-visit screen | Jan 6 |
| Repair-shop sound recordings (for Fever) | Jan 4 |
| Switch to real backend | Jan 13 |
| Test build for user testing | Jan 20 |
| Screen recordings for demo video | Feb 10 |
