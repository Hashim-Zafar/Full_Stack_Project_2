# Claude whiteboard prompts

Paste one prompt at a time. Attach docs/ARCHITECTURE.md and the named source files. Never upload .env, certificates or real client records. Use the diagrams to explain the code and use the report outlines as starting points.

## 1 · Shared system map

> Create a single landscape whiteboard for our Bloom university lab. Draw the Next.js browser, Supabase Google sign-in, NestJS guard, Zod validation, three feature areas, Drizzle, PostgreSQL, Resend and optional Claude ranking. Label arrows with actual API paths. Separate public requests from authenticated writes. Colour Hashim, Ahmed Shahab and Bilal Nasir differently. Show where the bearer token and API keys belong. Include a six-table ER diagram with JSONB shown inside its owning table. Finish with five viva questions and a 120-word architecture summary. Cite project file paths and flag anything the files do not establish.

## 2 · Hashim — booking and email

> Read Hashim/frontend/appointments.tsx, Hashim/backend/appointments.ts, availability.ts, schema.ts, mail.ts and tests/workflow.test.cjs. Make a sequence diagram for two customers trying the same 10:00 slot. Draw two horizontal staff timelines for a 45-minute haircut followed by a 60-minute manicure. Show what changes when the second worker takes leave from 11:30 to 12:00. Explain adjacent intervals, catalog versions, server-derived prices, PostgreSQL row locking and HTTP 409. Add a small state machine covering reschedule, cancellation and completion. Show email recipients, rollback, idempotency and retry. Give six viva questions with short answers and a report-ready test table with evidence from the test file.

## 3 · Ahmed Shahab — salon operations

> Read Shahab/frontend/studio.tsx, Shahab/backend/studio.ts, Shahab/backend/schema.ts and shared/model.ts. Draw a swimlane diagram for an owner publishing a salon, creating treatments and specialists, setting weekly shifts and adding full-day or partial leave. Trace a second owner trying to modify someone else's salon and a legitimate owner submitting an outdated version. Show how confirmed appointments prevent unsafe changes. Explain the JSONB design, weekday array, client history and calculation of completed visit value. Give a three-minute demo script, six viva questions with answers and a concise report section on data integrity.

## 4 · Bilal Nasir — identity, discovery and trust

> Read Bilal/frontend/session.tsx, discover.tsx, reviews.tsx, Bilal/backend/auth and Bilal/backend/engagement. Draw the Google OAuth return, Supabase token verification, profile creation and role checks. Contrast the public salon payload with the owner-only fields. Show favourites, completed-booking review eligibility, one-review enforcement and owner replies. Draw a decision tree for “Find hair in Islamabad under 3000”, an off-topic request, and a model returning an invented ID. Mark exactly which fields reach Claude and explain local fallback. Give six viva questions with short answers and a report outline on security and privacy.

## 5 · Report and demonstration

> Using the repository README, architecture notes and actual test output, create a traceability matrix. For each requirement list the responsible member, UI action, endpoint, validation, database operation, expected result, observed evidence and limitations. Distinguish mocked delivery and AI tests from live integrations. Do not invent successful external calls. End with a 10-minute group demo divided as evenly as possible and a checklist of screenshots we still need to capture.
