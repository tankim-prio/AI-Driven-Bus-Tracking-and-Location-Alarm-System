# Known issues
1. Tested on two emulators only (Android 11 and 15). Sound, vibration, stopping the alarm, restart recovery and real phone brands are unchecked.
2. Stop positions come from OpenStreetMap and still need a check on the ground. Demo route distances are rounded; the road line comes from OSRM.
3. Risk levels are uncalibrated. ETA uses recent pace and the timetable, not a trained model.
4. Some phone makers block alarms to save power. Delivery is not guaranteed.
5. The demo has one shared journey and forgets it when closed. Only the sign-in is remembered.
6. SOS reaches only the app's administrator. The 999 button places a real call.
7. SPEC mentions Appendix D, which was never supplied. SPEC Part 38 starts at item 3.
8. Test builds allow http in Android's network settings. The app itself refuses http outside private addresses. Turn it off before a public release (`res/xml/network_security.xml`).
9. The student's phone updates alarm times only while the app is open. With the app closed, alarms keep the last estimate.
10. The road map uses OpenFreeMap, a free service without a guarantee. If it cannot load, the app draws the route alone. Place names are in Latin script because the map renderer cannot shape Bengali; stop names are in Bengali.
11. Traffic colours come only from our own buses in the last 20 minutes. Google traffic needs a Google billing account.
12. The app shows the first route only.
13. Backend: login limits are per process; no backups, email or MFA; GPS points are kept without a time limit. Not ready for real users.
14. The simulated ETA range covers 75% instead of 80%, and the reliability component shows little gain. See `research/results/SIM_01.md`.
