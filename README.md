# AI-BTLAS: bus tracking and location alarm
One Android app for students, drivers and administrators, with a FastAPI backend. Version 0.1 is a working demo on **simulated data**, plus a tested backend that the app does not use yet.

| Part | Where | State |
|---|---|---|
| Mobile app and browser demo | `apps/mobile` | Demo works. [Download the test APK](https://github.com/tankim-prio/AI-Driven-Bus-Tracking-and-Location-Alarm-System/releases) |
| Backend | `services/api` | Works and tested; not deployed |
| AI and research | `services/ai`, `research` | Synthetic-data experiment only; no real results |

## Run
- **Browser demo:** `cd apps/mobile && npm ci && npm run web:build`, then open `web/dist/index.html`.
- **Demo website:** repository Settings > Pages > Source: GitHub Actions, then run *Publish browser demo*.
- **APK:** Actions > *Android test APK* > Run workflow, then download the artifact. Tick *release* to publish it after the emulator check passes.
- **Backend:** `cd services/api && pip install -r requirements-dev.txt && python -m app.manage demo && uvicorn app.main:app`. API docs appear at `/docs`. It uses SQLite unless `DATABASE_URL` points to PostgreSQL. Set `ENV=production` and `QR_SECRET` on a real server.

## Google map (optional)
1. Create a Google Cloud project with a billing account and enable **only** Maps SDK for Android.
2. Restrict the key to package `org.btlas.app`, the signing certificate SHA-1 and that one API.
3. Save it as the repository secret `MAPS_API_KEY` and run the APK workflow.

Without a key the app draws its own schematic map. See [status](docs/STATUS.md), [testing](docs/TESTING.md) and [known issues](docs/KNOWN_ISSUES.md).
