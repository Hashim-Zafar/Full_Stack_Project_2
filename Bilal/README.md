# Bilal — Identity, marketplace and AI

You own security (who someone is and what they may do), the customer-facing marketplace, trust features
(verified reviews, favourites) and the AI assistant.

## Backend (`Bilal/backend`)

- `identity/identity.schema.ts`: `profiles`, `salon_members` (roles owner/manager/staff, invitations).
- `identity/identity.service.ts`: verifies Supabase JWTs with `getClaims()` (JWKS), auto-creates profiles,
  claims invitations, role check per salon.
- `identity/demo-tokens.ts`: HMAC-signed demo tokens for the three personas.
- `identity/guards.ts`: `AuthGuard`, `OptionalAuthGuard`, `SalonAccessGuard`, `@Authenticated()`, `@SalonRole()`, param decorators.
- `identity/members.service.ts`: team logins: invite, change role, link to a professional, remove.
- `identity/identity.controller.ts`, `identity.module.ts`: `/auth/*`, `/manage/salons/:salonId/members`; module is `@Global`.
- `marketplace/marketplace.service.ts`: search with filters, Bayesian ranking, pagination, salon page, public reviews, categories, cities.
- `engagement/engagement.schema.ts`: `reviews`, `favorites`.
- `engagement/engagement.service.ts`: verified reviews with atomic rating update, replies, favourites.
- `assistant/guardrails.ts`: injection patterns, keyword scope, canary token, output screen, prompts.
- `assistant/assistant.service.ts`: classifier call (strict JSON schema) + agentic tool loop with Claude Haiku.
- `assistant/assistant.tools.ts`: read-only tools over public marketplace data.
- `assistant/offline-assistant.ts`: rule-based fallback without an API key.
- `customer-experience.controller.ts`, `customer-experience.module.ts`: `/marketplace/*`, reviews, favourites, `/assistant/chat`.

## Frontend (`Bilal/frontend`)

- `auth/session.tsx`: session context (Supabase PKCE or demo token), `useSession()`.
- `auth/login-page.tsx`: Google button, demo personas, safe `next` redirect.
- `auth/require-auth.tsx`: sign-in gate for protected pages.
- `marketplace/home-page.tsx`, `search-page.tsx`, `salon-page.tsx`, `salon-card.tsx`: discovery and the salon profile with cart.
- `engagement/favorite-button.tsx`, `reviews-list.tsx`, `review-dialog.tsx`: favourites (optimistic UI), reviews.
- `account/account-pages.tsx`: profile and favourites pages.
- `assistant/assistant-widget.tsx`: floating chatbot.
- `dashboard/reviews-page.tsx`, `dashboard/access-page.tsx`: salon review replies, team access (RBAC).

## What to be able to explain

1. OAuth 2.0 + PKCE, JWT structure, JWKS signature verification; 401 vs 403.
2. RBAC per tenant and how `@SalonRole('manager')` works internally (metadata + Reflector + guard).
3. Bayesian ranking and why a plain average is unfair.
4. What makes a review "verified" and how the average stays correct under concurrency.
5. Each of the five assistant guardrail layers, and what happens with no API key.

Whiteboard prompts: `docs/VIVA_WHITEBOARDS.md` #08, #09, #10.
