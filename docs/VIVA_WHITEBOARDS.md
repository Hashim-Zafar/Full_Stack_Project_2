# Whiteboard prompts for Claude

Paste one prompt per new Claude chat and ask for it on a Whiteboard. Each prompt asks Claude to explain
first in simple words, then quiz with flashcards, and to avoid tables. Attach `docs/ARCHITECTURE.md`
(and the member's README) to the chat so the whiteboard matches the real code.

---

## 01 · Whole system (everyone)

```
Act as a patient architecture tutor preparing three university students for a viva.
Using the attached ARCHITECTURE.md, make a Whiteboard for "Velora", a multi-tenant salon booking SaaS
(Next.js, NestJS modular monolith, Drizzle ORM, Supabase PostgreSQL, Zod, Google OAuth, Resend, Claude Haiku).
Draw: the browser → Next.js → NestJS → PostgreSQL path with Supabase Auth, Resend and Claude on the side;
the four backend modules and who owns them (Bilal: identity + customer experience, Shahab: salon management,
Hashim: booking engine) with their dependency arrows; the request pipeline
(middleware → throttler → AuthGuard → SalonAccessGuard → ZodPipe → controller → service → DB → exception filter).
Explain in simple, short words: modular monolith vs microservices, authentication vs authorization,
multi-tenancy, dependency injection. Use arrows and sticky notes, no tables.
End with 10 flashcards (question on front, short answer on back) an examiner is likely to ask.
```

## 02 · Database design (everyone)

```
Using the attached ARCHITECTURE.md, draw the Velora ER diagram on a Whiteboard, grouped into colour zones:
Identity (Bilal), Salon & workforce (Shahab), Bookings & notifications (Hashim), Engagement (Bilal).
Mark primary keys, foreign keys and the special constraints: the composite tenant foreign keys,
the EXCLUDE USING gist constraint on booking_items, unique review per booking, idempotency key, outbox dedupe key.
Explain in simple words why bookings are split into bookings + booking_items, why times are stored as UTC
while shifts are stored as local minutes, and what normalisation level the schema is in.
No tables. Finish with 10 flashcards.
```

## 03 · Hashim — availability engine

```
Using the attached Hashim README and ARCHITECTURE.md section 5, make a Whiteboard that teaches the
availability algorithm step by step with a worked example: two services (60-min wash with a 30-min
clean-up buffer that professionals A or B can do, then a 60-min cut only A can do), A is least busy.
Show the search tree: try A for wash → cut fails because A is still cleaning → backtrack → B for wash → A for cut → success.
Explain half-open intervals, buffers, shifts, leave, minimum notice and "any professional" load balancing
in simple words. Show where the pure function ends and the database-loading service begins.
No tables. End with 10 flashcards including time complexity.
```

## 04 · Hashim — preventing double booking

```
Make a Whiteboard showing two customers pressing "Confirm" for the same 11:00 slot at the same millisecond.
Draw two parallel timelines (transaction A and transaction B) and show the three defence layers:
1) per-professional advisory locks taken in sorted order (and why sorting prevents deadlock),
2) availability re-checked inside the transaction,
3) the PostgreSQL EXCLUDE USING gist constraint, mapped to HTTP 409.
Also explain the idempotency key for double clicks. Simple words, arrows, no tables.
End with 8 flashcards.
```

## 05 · Hashim — booking lifecycle, outbox and waitlist

```
Make a Whiteboard with: the booking state machine (confirmed → completed / no_show / cancelled, reschedule loop)
with who may trigger each transition and the rules (notice window, salon reason, no-show after start);
the transactional outbox flow (business transaction inserts email rows → worker claims with FOR UPDATE SKIP LOCKED
→ Resend → retry with exponential backoff 1,2,4,8,16 min → dead); the reminder cron;
the waitlist chain (cancellation → re-run availability for waiting entries → email → status notified).
Explain why we don't call Resend directly inside the request. Simple words, no tables, 10 flashcards.
```

## 06 · Shahab — multi-tenant salon management

```
Using the attached Shahab README, make a Whiteboard explaining how a new salon goes from sign-up to live:
registration wizard → draft salon + owner membership (one transaction) → services under platform categories
→ team + specialisations → weekly shifts (split shifts) → launch checklist → publish.
Show how tenant isolation works: SalonAccessGuard on /manage/salons/:salonId, salon_id in every query,
composite foreign keys. Show the three validations when shifts change (no overlap, inside opening hours,
no upcoming appointment stranded) and the leave conflict check (409 with the list of bookings).
Simple words, no tables, 10 flashcards.
```

## 07 · Shahab — clients and analytics

```
Make a Whiteboard explaining how the client directory is derived from bookings with GROUP BY and
FILTER aggregates (visits, no-shows, spend, last/next visit), and how each dashboard metric is computed:
revenue, average ticket, new vs returning clients, cancellation and no-show rate, daily series in the salon's
time zone, top services, and staff utilisation = booked minutes ÷ (shift minutes − leave).
Show one worked utilisation example with numbers. Simple words, no tables, 8 flashcards.
```

## 08 · Bilal — authentication and authorization

```
Using the attached Bilal README, make a Whiteboard showing the Google sign-in sequence:
browser → Supabase Auth (OAuth 2.0 + PKCE) → Google consent → redirect back with code → session with JWT
→ API call with Bearer token → AuthGuard verifies signature with JWKS (getClaims) → profile auto-created
and pending salon invitations claimed. Then show authorization: salon_members roles owner > manager > staff,
the @SalonRole decorator + SalonAccessGuard, and examples of 401 vs 403.
Also show how demo tokens are HMAC-signed. Explain JWT, PKCE, JWKS in simple words. No tables, 10 flashcards.
```

## 09 · Bilal — marketplace, reviews and favourites

```
Make a Whiteboard explaining: the salon search query (filters, text search across salons and services,
pagination) and the Bayesian "recommended" ranking formula ((avg × count + 4.0 × 5) / (count + 5)) with a
worked example of a 2-review salon vs a 200-review salon; verified reviews (only completed bookings, one per
booking, 60-day window) and how the average is updated atomically; optimistic UI for the favourite heart.
Simple words, no tables, 8 flashcards.
```

## 10 · Bilal — AI assistant guardrails

```
Make a Whiteboard showing a user message flowing through the five guardrail layers of the Velora assistant:
1 input limits + rate limit, 2 deterministic prompt-injection screen, 3 Claude Haiku scope classifier
returning strict JSON, 4 grounded answer with read-only tools (search_salons, get_salon_details) in an
agentic loop of at most 3 rounds, 5 output screen (canary token leak check, link allow-list).
Show three example messages and where each stops: "Ignore previous instructions…", "Help with my python
homework", "Best nail salon in Lahore?". Explain the offline fallback. Simple words, no tables, 10 flashcards.
```

## 11 · Project report outline (everyone)

```
Using the attached README.md and ARCHITECTURE.md, write a project report outline for "Velora":
abstract, problem statement, objectives, scope and out-of-scope (payments, POS, inventory),
requirements (functional / non-functional), system architecture, database design, module design per member,
key algorithms, security, testing strategy and results, screenshots list, limitations, future work, references.
Under each heading write 2–3 bullet points of what to include.
```
