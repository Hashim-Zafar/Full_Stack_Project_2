# Bilal — Authentication, communication, reviews and recommendations

## Code ownership
- backend/auth/schema.ts and auth.ts: users, roles, Supabase/Google identity verification, local demo token, onboarding and authentication guard.
- backend/engagement/schema.ts: messages, reviews and provider interests.
- backend/engagement/engagement.service.ts and engagement.controller.ts: scoped conversations, review verification, provider reply, activity tracking and recommendation scoring/AI reranking.
- frontend/session.tsx, account.tsx, messages.tsx, reviews.tsx: sign-in/onboarding, account, message UI and reviews.

## Claude whiteboard prompt
Create the authentication Google OAuth flow through Supabase and Next.js, bearer token verification in NestJS, identity and fixed role selection. Explain demo-only signed tokens versus real auth, why frontend role checks alone are insufficient, and participant-only message access. Draw message thread data, completed-request review and unique constraint, rating aggregation, provider response ownership. Create a recommendation flow diagram using user criteria, public provider skills, city, rating, budget, prior views and requests; show deterministic weighted scoring followed by optional Haiku rank with exact ID validation, timeout, rate limiting, privacy and safe fallback. Include 10 viva questions and answers.
