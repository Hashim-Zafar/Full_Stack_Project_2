# Bilal — Identity, marketplace and assistant

## Owns
- Frontend: Google sign-in/callback, customer account/session surfaces, public salon search/filters, salon detail, chatbot, reviews/favorites if time allows.
- Backend: verified Supabase identity, owner/manager membership authorization helpers, public discovery/search API, favorites/reviews, constrained assistant.
- Schema: profiles, salon_memberships, optional favorites/reviews.
- Tests: unauthenticated access, invalid token, own vs other salon membership, public-only catalog response, review ownership, assistant allowlist, injection, rate limit and model failure.

Routes: /login, /auth/callback, /salons, /salons/[id], /account. Build owner-specific components here; root app/ files wire routes.

Dependencies: Shahab provides catalog and staff data; Hashim provides completed-booking facts for reviews. Authentication is a shared service owned by Bilal and consumed by others; salon registration remains Shahab's domain. The chatbot must never expose private data or perform booking operations.

## Claude viva/whiteboard prompt

Teach me the identity, marketplace and assistant architecture for a full-stack viva. Draw the Google OAuth/Supabase sign-in and callback flow, session/access token, NestJS server-side verification and user identity. Explain authentication vs authorization and why a valid token alone cannot grant access to another salon. Trace a salon search from Next.js query form to controller to public catalog service to Drizzle and back; show only active public data. Then draw the assistant pipeline: request size/rate limits, allowlisted intent, bounded public-context retrieval, Haiku call, strict response check, safe fallback. Explain prompt injection, secrets, and why the model cannot alter bookings or query arbitrary SQL. Separate possible future functionality from actual code. Give ten viva questions with short answers and test cases.
