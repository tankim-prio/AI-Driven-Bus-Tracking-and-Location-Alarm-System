# Working rules for this repository
Read `docs/STATUS.md`, `docs/DECISIONS.md` and `docs/KNOWN_ISSUES.md` first. The full requirements are in `docs/SPEC.md`, the UI contract in `docs/UI_HANDOFF.md`.

- No paid service, billing or auto-renewal without the owner's explicit approval. Workflows stay manual.
- Never show simulated data as live. The demo engine (`src/demo`) stays separate from the live client (`src/live`).
- React Native, TypeScript, Kotlin, FastAPI, PostgreSQL. No Flutter. Do not change the owner's older repositories.
- `apps/mobile/src/core` and `services/api/app/core.py` must both pass `packages/shared/vectors.json`.
- Nothing is PASS without evidence. Device behaviour is PASS only after a test on a real phone.
- No secrets in the repository or the APK. Explain progress to the owner in simple Bengali; keep documents in English.

Checks: `cd apps/mobile && npm run typecheck && npm test && npm run web:build`; `cd services/api && python -m pytest`.
