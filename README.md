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
- `/handovers` — record shift notes and up to 50 categorized items with priorities and resolved status; list today’s handovers or history with search/status filters. `/handovers?view=history` opens history directly and supports browser Back/Forward. Every unresolved item must be explicitly received before acknowledgment. Refresh clears receipt selections so they must be confirmed against the latest records. Requests are cancelled when the view or community changes, and the form is disabled when handovers cannot be loaded.

Handover access requires the Visitors module, Manage Gate permission, a selected community, and one of the backend community staff roles. Deploy the backend staff-role restriction (`fc4a2abb` in `mana-community-service`) before enabling this workflow; the frontend gate does not replace backend authorization. The API derives community scope from the authenticated session. History uses the existing `/api/guard/handovers/history` endpoint, which returns an unpaginated list; search and status filters operate on that returned list.

Run `npm run test:handovers` using Node 24 or newer for the handover contract tests, then `npm run build` for TypeScript checking and the production bundle.

Local blocker fixes: Tower Arrivals now calls the controller's `/api/visitors/awaiting-tower` and `/api/visitors/{id}/tower-arrival` paths. Parcel Desk blocks receive/collection during failed loading, discards obsolete reads, serializes mutations and shows a retry state rather than an empty pending list. Its registration message does not claim a notification was sent when no resident recipient was supplied. Current-backend isolated checks verify the canonical parcel table, guard access, incorrect/correct pickup codes and cross-community denial. Handover acknowledgment also requires the backend transaction/entity-graph fix on `codex/handover-transaction-fix`.

- `/group-arrivals` — look up an invitation by code and check in individual guests. Requires Manage Gate; the backend verifies active invitation, event date and community.
- `/tower-arrivals` — list visitors awaiting a tower arrival, filter by flat prefix and confirm arrival. Requires Manage Gate.
- `/amenity-gate` — list today's active bookings, look up a booking by number and check in/out based on server eligibility. Requires Manage Gate or Manage Resources. The backend derives community scope and enforces booking status, time and payment eligibility.
- `/utility-vehicles` — record utility vehicle arrivals and departures, list vehicles inside and view date-filtered visit history. Requires a community staff role.
- `/material-passes` — lookup and clear goods movement passes, and approve or reject pending requests with an office manager role. The backend checks each pass against the authenticated community and status.
- `/housekeeping` — authorised community staff can view active housekeeping tasks, assignments, checklists and escalations with search and status filtering. Staff-specific task assignment and completion need a verified staff identity and lifecycle contract.

- `/guard-roster` — monthly community duty schedule with guard, gate, date and status filters. Requires the Guards module and View Guards; Manage Guards also enables scheduling active guards through the tenant-scoped shift endpoint. Attendance and payroll remain in their established verification workflows.

- `/parking-sessions` — community staff with the Parking module and View Parking can review active parking sessions by vehicle, type and overstay. Manage Parking enables entry and departure actions. Requires the tenant-scoped parking backend update and successful summary loading before write controls become available.
