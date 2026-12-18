# Shahab — Salon management

You own the tenant side of the SaaS: how a salon joins the platform, configures its menu and team,
schedules people, and understands its business. You also own the dashboard shell that every member's
salon pages render inside.

## Backend (`Shahab/backend`)

- `salons/salon.schema.ts`: tables `categories`, `salons`, `salon_hours`, `services` (with CHECK constraints).
- `team/team.schema.ts`: `staff`, `staff_services`, `weekly_shifts`, `time_off` (composite tenant FKs).
- `clients/client.schema.ts`: `client_notes`.
- `salons/salons.service.ts`: registration (salon + owner membership in one transaction), unique slugs,
  opening hours, launch checklist, publish/unpublish.
- `catalog/catalog.service.ts`: dynamic services under platform categories; archive vs delete.
- `team/team.service.ts`: staff CRUD, specialisations, shift validation (overlap / opening hours /
  stranded bookings), leave with conflict detection under the same lock as bookings.
- `clients/clients.service.ts`: client directory derived from bookings (GROUP BY + FILTER), notes.
- `clients/analytics.service.ts`: revenue, rates, daily series in the salon's time zone, top services, utilisation.
- `salon-directory.service.ts`: **public contract** the booking engine uses to read salons, services, staff and schedules.
- `salon-management.controller.ts`: `/categories`, `/manage/salons`, `/manage/salons/:salonId/...`.
- `salon-management.module.ts`: Nest module (exports `SalonDirectory`).

## Frontend (`Shahab/frontend`)

- `dashboard/dashboard-shell.tsx`: dashboard layout, salon switcher, role-aware navigation, `useDashboard()`, `RoleGate`.
- `dashboard/overview-page.tsx`: KPIs, SVG chart, utilisation bars, launch checklist + publish.
- `salon/business-pages.tsx`: "For business" landing + 3-step registration wizard.
- `salon/settings-page.tsx`: profile, opening hours, booking rules, visibility.
- `salon/hours-editor.tsx`: weekly opening-hours editor.
- `catalog/services-page.tsx`: service CRUD and assigning professionals.
- `team/team-page.tsx`: team grid with weekly schedule, editor with profile / services / split shifts.
- `team/time-off-page.tsx`: leave list and form (shows conflicting bookings on 409).
- `clients/clients-page.tsx`: searchable directory, client drawer with history and private notes.

## What to be able to explain

1. Multi-tenancy: guard + `salon_id` scoping + composite foreign keys (defence in depth).
2. Why a new salon starts as a draft and what the launch checklist checks.
3. The three shift validations and the leave conflict rule.
4. How each analytics number is computed (SQL aggregates, FILTER, time-zone-aware day grouping).
5. The single-writer rule and why `SalonDirectory` exists.

Whiteboard prompts: `docs/VIVA_WHITEBOARDS.md` #06, #07.
