# UI implementation contract

Read CLAUDE.md first. Use Screen_Index.csv as the screen inventory, index.html as a self-contained visual reference, and the numbered PNGs as review targets. The file named screens is the UTF-8 design source. Each line holds ID, Bengali title, pattern, headline, description, optional rows and primary action. A suffix >ID is a scenario link, not an authorization rule. W variants share the mobile admin ID and business logic. Folders C, S, D, A and X correspond to Shared, Student, Driver, Admin and System states in the inventory.

## Presentation
Use React Native/TypeScript and Android Kotlin modules for the phone. React on the web. No Flutter. Use 412 logical pixels for reference, fluid widths at 320–480, 18px gutters, 14–21px corner radii, pale #F2F6FB surface, #132B45 text, #526780 secondary, blue #194FC0 student, teal #006858 driver, indigo #3849B2 admin. Body 16, section 21, headline 28, alarm 35. Use Noto Sans Bengali or equivalent. Minimum 48dp touch targets in production. Preserve focus order, readable contrast, dynamic type, screen-reader labels and reduced motion. Anchor primary controls above safe area. Design for both language lengths and test dark mode across all screens. Use responsive tables, keyboard navigation, collapsible rail and accessible chart alternatives on web.

## Guardrails
- Do not turn fixture values into live claims. Use backend roles, never C12 for production role selection. MFA, approval and deletion screens need real verification. Mask identities and restrict exports.
- Map is illustrative. Render licensed geometry only. Recenter, zoom, direction and stop sequence need real coordinates. Above-threshold GPS age or poor fixes trigger X03/X11. No unsupported traffic or seat claims.
- Scheduled, delivered, acknowledged and boarded are different events. Stop alarm never confirms boarding. Never auto-progress through time or payment states just because the demo links do. Only verified arrival triggers stage four. Respect Android permission and service restrictions.
- Only verified student/trip transitions change occupancy. Preserve a single journey for re-entry. Keep uncertain boarding pending. Duplicate requests are idempotent. Payment claims need independent approval. Use versioned fare records. BLE remains in shadow mode until validated.
- While moving use voice, large directions, locked editing and passenger data minimization. SOS sent does not imply receipt. Require actual acknowledgment before displaying received.
- Derive every operational control from real state. Destructive and privilege changes require explicit confirmation and audit. Apply empty, loading, denied, offline, retry, reconciliation, conflict and stale patterns across roles. Use X screens as shared variants.
- Use anonymized experiment data only. Never treat placeholder bars, AI text, estimated risks or analytics as evaluation evidence. Implement all TC-01–30 and document device results separately. No extra spending. No external publishing without authorization.

## Review process
Make a status row per ID with component, route, API, tests, accessibility, screenshot and unresolved gaps. Build a standalone QA APK only in an authorized environment with verified free capacity. Start with a single two-phone journey and admin map. Verify student, driver and admin use the same trip snapshot. Add all other screens in tracked batches. This package alone records no production implementation.
