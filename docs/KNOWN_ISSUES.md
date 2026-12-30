# Known issues
1. Tested on one emulator only. Sound, vibration, stopping the alarm, restart recovery and real phone brands are unchecked.
2. Stop coordinates are rough guesses and must be surveyed. Route distance is measured along straight lines between stops.
3. Risk levels are uncalibrated. ETA uses recent pace and the timetable, not a trained model.
4. Some phone makers block alarms to save power. Delivery is not guaranteed.
5. The demo has one shared journey and forgets everything when closed.
6. SOS reaches only the app's administrator. The 999 button places a real call.
7. SPEC mentions Appendix D, which was never supplied. SPEC Part 38 starts at item 3.
8. Backend: login limits are per process; no migrations, backups, email or MFA. Not ready for real users.
9. The simulated ETA range covers 75% instead of 80%, and the reliability component shows little gain. See `research/results/SIM_01.md`.
