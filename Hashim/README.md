# Hashim · Appointments and notifications

Start in frontend/appointments.tsx at Cart and VisitCard. Follow the selected service and worker IDs into backend/appointments.ts. The slot preview and the final database transaction both call schedule in backend/availability.ts. The server derives price and duration. The transaction saves a snapshot and calls notify in backend/mail.ts. The same worker handles retries after commit.

Demonstrate simultaneous submissions, adjacent intervals and moving a visit while another slot is unavailable. Use prompt 2 in [the viva guide](../docs/WHITEBOARD.md).
