# Changelog

## Build 14 (31 December 2026)
### Fixed
- A rider who forgot "I got off" stopped the driver from ending the trip. The driver now confirms that everyone is off.
- A trip nobody started kept its waiting student stuck. Such trips now close after two hours, and the student is told.
- The arrival alarm said the bus was here from an estimate alone. It now says "due now" until GPS confirms the arrival.
- The live app never said that Android was blocking exact alarms or notifications.
- On Android 17 the app could not reach a test server on the same Wi-Fi.
- A lost network reply during sign-in renewal signed the phone out.
- Titles were cut off on small phones; slow requests gave no sign of life; ten office buttons led to unfinished screens.
### Added
- Office: search people, suspend, reset a password, remove an account on request, add buses, cancel or close trips, set fares.
- Database migrations. 27 more working demo screens.

## Build 13 (31 December 2026)
### Added
- Road map inside the app (OpenStreetMap), following the real road, with traffic colours from our own buses.
- Sign-in. Students, drivers and administrators each open only their own part.
- Live client: driver GPS service, live bus for students, fleet map, trip planning, alerts, complaints.
- Password change, account deletion request, permissions and policy screens.
### Fixed
- Drivers never received cash claims from the server.
- Route 03 took a wrong loop at Madanpur; distances now match the road (17.2 km, was 20).
- The page around the map turned black on Android.
- Demo buses all left while a visitor was still looking around.

## 0.1.0 (31 December 2026)
First demo app, browser demo, backend core, native alarm code and manual build workflows.

### Added
AI pipeline with a synthetic-data comparison against six baselines.
