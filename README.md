# Mana Operations

Independent React + TypeScript portal for the Mana ecosystem.

## Local development

From the frontend workspace root after installing pnpm dependencies:

```sh
pnpm --filter '@manacommunityapp/operations-app' dev
```

The shell restores the cookie-backed Mana session, supports sign-in/sign-out, and applies the shared `operations` access rule before mounting the workspace. Visitor Entry, Gate Management, and Deliveries now use the community-scoped visitor API. Walk-in entries carry an idempotency key; check-in and check-out require the backend `Manage Gate` authority. Staff Tasks remains disabled until its source workflow and permissions are mapped. Backend authorization remains authoritative.

## Implemented routes

- `/visitor-entry` — record a guest walk-in and review today's visitor entries with text search and status filters.
- `/gate-management` — list active visitors and check them out.
- `/deliveries` — record delivery walk-ins and review delivery passes for today with text search and status filters.
- `/parcels` — register parcels, list pending pickups and verify resident OTPs. The shared staff response excludes the stored pickup OTP.
- `/handovers` — create community-scoped shift handovers, list today’s handovers and acknowledge each unresolved item before completing a handover.

- `/group-arrivals` — look up an invitation by code and check in individual guests. Requires Manage Gate; the backend verifies active invitation, event date and community.
- `/tower-arrivals` — list visitors awaiting a tower arrival, filter by flat prefix and confirm arrival. Requires Manage Gate.
- `/amenity-gate` — list today's active bookings, look up a booking by number and check in/out based on server eligibility. Requires Manage Gate or Manage Resources. The backend derives community scope and enforces booking status, time and payment eligibility.
- `/utility-vehicles` — record utility vehicle arrivals and departures, list vehicles inside and view date-filtered visit history. Requires a community staff role.
- `/material-passes` — lookup and clear goods movement passes, and approve or reject pending requests with an office manager role. The backend checks each pass against the authenticated community and status.
- `/housekeeping` — authorised community staff can view active housekeeping tasks, assignments, checklists and escalations with search and status filtering. Staff-specific task assignment and completion need a verified staff identity and lifecycle contract.

- `/guard-roster` — monthly community duty schedule with guard, gate, date and status filters. Requires the Guards module and View Guards; Manage Guards also enables scheduling active guards through the tenant-scoped shift endpoint. Attendance and payroll remain in their established verification workflows.

- `/parking-sessions` — community staff with the Parking module and View Parking can review active parking sessions by vehicle, type and overstay. Manage Parking enables entry and departure actions. Requires the tenant-scoped parking backend update and successful summary loading before write controls become available.
