# AI-BTLAS: bus tracking and location alarm
One Android app for students, drivers and administrators, with a FastAPI backend. Version 0.1 has two ways in: **demo accounts** with simulated data that need no server, and **real accounts** with live GPS from the driver's phone through the backend.

| Part | Where | State |
|---|---|---|
| Mobile app and browser demo | `apps/mobile` | Demo and live client work; not yet tested on a real phone. [Download the test APK](https://github.com/tankim-prio/AI-Driven-Bus-Tracking-and-Location-Alarm-System/releases) |
| Backend | `services/api` | Works and tested; not deployed |
| AI and research | `services/ai`, `research` | Synthetic-data experiment only; no real results |

## Try it
Sign in with `student@demo`, `driver@demo` or `admin@demo`, password `demo1234`. For live GPS with two phones follow [LIVE_TEST](docs/LIVE_TEST.md).

## Structure
```
apps/mobile      React Native app: core (shared rules), demo, live, screens, ui, native (Kotlin)
services/api     FastAPI backend and tests
services/ai      Synthetic-data experiments
packages/shared  Test vectors and road line used by both sides
docs, research   Specification, decisions, status, testing, study protocol
```

## Run
- **Browser demo:** `cd apps/mobile && npm ci && npm run web:build`, then open `web/dist/index.html`.
- **Demo website:** repository Settings > Pages > Source: GitHub Actions, then run *Publish browser demo*.
- **APK:** Actions > *Android test APK* > Run workflow, then download the artifact. Tick *release* to publish it after the emulator check passes.
- **Backend:** `cd services/api && pip install -r requirements-dev.txt && python -m app.manage demo && uvicorn app.main:app`. API docs appear at `/docs`. It uses SQLite unless `DATABASE_URL` points to PostgreSQL. Set `ENV=production` and `QR_SECRET` on a real server.

## Google map (optional)
1. Create a Google Cloud project with a billing account and enable **only** Maps SDK for Android.
2. Restrict the key to package `org.btlas.app`, the signing certificate SHA-1 and that one API.
3. Save it as the repository secret `MAPS_API_KEY` and run the APK workflow.

Without a key the app uses OpenStreetMap through OpenFreeMap, free and without a card. See [status](docs/STATUS.md), [testing](docs/TESTING.md) and [known issues](docs/KNOWN_ISSUES.md).
