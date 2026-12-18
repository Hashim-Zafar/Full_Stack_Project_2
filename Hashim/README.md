# Hashim — Service request and booking lifecycle

## Code ownership
- backend/requests/schema.ts: service_requests and simulated_payments tables.
- backend/requests/request.controller.ts: REST API endpoints and request dispatch.
- backend/requests/request.service.ts: ownership, quote/accept transitions, transactional scheduling, payments and lifecycle.
- backend/requests/availability.ts: half-open interval calculation, working hours and 30-minute candidates.
- frontend/request-form.tsx, requests-list.tsx, request-detail.tsx: customer/provider request workflows.

## Claude whiteboard prompt
Draw a full-stack request lifecycle: customer opens professional profile, creates a service request, provider quotes price and duration, customer accepts, selects working time, pays through a fake ledger, provider completes or either participant cancels. Draw PostgreSQL request and payment tables, status state machine, NestJS controller-service dependency injection flow, provider/customer row locking, 30-minute availability, race condition example, duplicate payment prevention, cancellation/refund. Explain integration with Shahab's provider hours and Bilal's verified identity. Include 10 viva questions and test cases. Use the source files as evidence rather than inventing features.
