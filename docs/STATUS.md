# Status, 31 December 2026, version 0.1.0
Labels: PASS, PARTIAL, FAIL, PENDING.

| Stage | Status | Evidence or gap |
|---|---|---|
| S00 Specification | PASS | `SPEC.md`, `DECISIONS.md` |
| S01 Literature review | PENDING | Empty matrix in `research/literature.csv` |
| S02 Research gap | PENDING | Depends on S01 |
| S05 UI | PARTIAL | All 209 phone screens open in two languages; 142 work in the demo, 67 are design-only and no working screen leads to them (`SCREENS.csv`). Web admin not started |
| S06 Database and API | PARTIAL | `services/api`; Alembic migrations added; PostGIS not |
| S07 Accounts and roles | PARTIAL | Sign-in, registration, password change and separate student, driver and admin parts work against the server. No email verification, reset or MFA |
| S08 Live tracking | PARTIAL | Emulator GPS reached the server, also with a locked screen and through a network break ([runs](https://github.com/tankim-prio/AI-Driven-Bus-Tracking-and-Location-Alarm-System/actions/workflows/android-build.yml)). No real phone or road yet |
| S09 Alarm | PARTIAL | A scheduled alarm was delivered on a locked Android 11 emulator ([run](https://github.com/tankim-prio/AI-Driven-Bus-Tracking-and-Location-Alarm-System/actions/runs/52838963235)). No real phone yet |
| S10 Passengers and fares | PARTIAL | Six-digit boarding code, fare, cash claim and receipt work in the live app; camera scan not written |
| S11 AI | PARTIAL | ETA quantile model, personal lead times, six baselines and two ablations run on **synthetic** data (`research/results/SIM_01.md`). No real data, not deployed |
| S12 Admin analytics | PARTIAL | Live fleet map, trips, approvals, drivers, alerts and complaints; other modules are demo or design |
| S13 Security and field test | PENDING | |
| S14 Paper | PENDING | |

**Next:** two-phone test ([guide](LIVE_TEST.md)), then the remaining screens, camera scan, migrations and a permanent server.
