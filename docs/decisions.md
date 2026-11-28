# Decisions log

Short record of decisions so nobody has to re-argue them. Newest first.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-27 | Late fusion: separate model per input, LLM combines evidence | No joint multimodal dataset exists; each part testable alone; missing inputs are fine |
| 2026-11-27 | Confidence computed in code, not from the LLM | LLMs are poorly calibrated about their own certainty |
| 2026-11-27 | System says "not sure" and asks for one more input (max 2 rounds) | Honesty is part of the anti-scam message |
| 2026-11-26 | English only | Team decision; submission is in English |
| 2026-11-26 | US as target market (Dome confirms) | Easiest access to price data; pink-tax research is US-based |
| 2026-11-26 | Node/TypeScript for app, backend, web; Python only for AI | Matches team skills |
| 2026-11-26 | No Azure AI Vision or Custom Vision | Both retire Sept 25, 2028; GPT-4o-class models read photos directly |
| 2026-11-26 | MVP = 5 problems with guaranteed quality | Focus beats breadth for the demo |
