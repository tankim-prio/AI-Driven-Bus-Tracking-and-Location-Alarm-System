# Testing, 31 December 2026
| Check | Result |
|---|---|
| TypeScript | clean |
| App unit and screen tests | 259 passed |
| Backend on SQLite and on PostgreSQL 16 | 53 passed on each |
| AI pipeline tests | 3 passed |
| Production JavaScript bundle and native interface generation | succeeded |
| Browser click-through at 390 x 844 | completed |
| Android compile, APK, any phone | **not run** |

| Cases | Covered by automated tests |
|---|---|
| TC-02, 07, 09, 10, 11, 16, 19, 23, 26, 27, 28 | demo engine |
| TC-09, 10, 13, 16, 23, 24, 25, 27, 28 | backend |
| TC-01, 30 | logic only (early-bus stage; unknown data suppresses the ETA) |
| TC-03, 04, 05, 06, 08, 12, 14, 15, 17, 18, 20, 21, 22, 29 | not yet tested as specified |

## Phone test for the first APK
1. Install, open, and complete one student journey.
2. Alarm > Test the alarm on this phone. Allow notifications and exact timing, start the 30-second test, lock the phone.
3. Report: phone model, Android version, did it ring, how late, did it stop within a minute.
