# Shahab — Salon operations

## Owns
- Frontend: register salon, salon dashboard layout and metrics, service/staff forms, specialist assignments, weekly schedule, leave/time-off entry, client-history directory.
- Backend: multi-tenant salon registration and administration, catalog CRUD, staff skills, shift and exception management, public catalog read service, customer metrics.
- Schema: salons, categories, services, staff, staff_services, weekly_shifts, time_off.
- Tests: salon isolation, valid service/category assignment, positive price and duration, schedule validation, leave overlap with a booked appointment, inactive staff.

Routes: /register-salon, /dashboard/[salonId], /dashboard/[salonId]/services, /dashboard/[salonId]/staff, /dashboard/[salonId]/clients. Implement components here; root app/ files wire routes.

Dependencies: Bilal's authentication/membership guard. Hashim reads approved catalog and schedules for availability. Schedule and leave changes must coordinate using the same staff-row lock protocol as booking, rejecting conflicts with active appointments. Hashim owns appointment calendar and cancellation, Shahab owns salon management.

## Claude viva/whiteboard prompt

Teach me the full-stack salon operations domain for a viva. Draw ER relationships for salons, memberships, categories, services, staff, staff_services, weekly_shifts and time_off. Trace POST /salons through Next.js form, Zod, authenticated NestJS controller, injected service, transaction creating salon and owner membership, and Drizzle database query. Trace adding a service at runtime and assigning staff qualifications without changing application code. Explain recurring weekly shifts versus date-specific time-off, foreign keys, many-to-many relationships, multi-tenant permissions, public vs private catalog, and why leave must not invalidate existing bookings. Distinguish planned features from implemented code. Include ten viva questions and short answers, plus tests for cross-tenant authorization.
