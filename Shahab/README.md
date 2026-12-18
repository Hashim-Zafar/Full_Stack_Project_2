# Shahab — Professional marketplace and provider management

## Code ownership
- backend/providers/schema.ts: provider profile, skills, pricing, location and working schedule.
- backend/providers/provider.controller.ts: public directory and authenticated provider profile/statistics APIs.
- backend/providers/provider.service.ts: filtering, ratings, profile ownership, schedule protection and statistics.
- frontend/directory.tsx: homepage, search/category filters, multi-profile comparison and recommendation results.
- frontend/provider-detail.tsx and dashboard.tsx: professional detail, provider edit form and stats.

## Claude whiteboard prompt
Draw the marketplace directory's full request-response flow with Next.js filters, REST query parameters, NestJS controller, Zod, injected ProviderService and parameterized Drizzle filters. Explain how category/city/skills/rating/budget are matched, how completed-service review averages are calculated, and how side-by-side comparison composes returned data. Draw provider-to-user foreign keys, provider dashboard statistics, editable working days and time interval, preventing schedule changes when future jobs exist. Show integrations with Hashim's request/booking tables and Bilal's auth and recommendation API. Include 10 viva questions and testing checklist.
