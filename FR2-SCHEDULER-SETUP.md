# FR-2 Maintenance Scheduler

## Environment
Add a strong secret to the deployment environment and local `.env`:

```env
CRON_SECRET="replace-with-a-long-random-secret"
```

## Trigger
Call this endpoint every minute from a trusted scheduler (Vercel Cron, GitHub Actions, cron-job.org, or a server cron):

```http
GET /api/cron/maintenance
Authorization: Bearer <CRON_SECRET>
```

A successful response contains `checked`, `processed`, and `skipped` counts.

## Processing behavior
- Only enabled schedules with `nextRunAt <= now` are processed.
- The exact scheduled occurrence is claimed with a compare-and-set update in a transaction.
- A `SCHEDULE` alert is created with a unique `dedupKey`.
- Notifications are created for active MANAGER members of the target pond.
- One-time schedules are disabled after firing.
- Recurring schedules advance to the first future occurrence. Missed occurrences during downtime are coalesced into one reminder, preventing notification bursts.

The endpoint is protected by `CRON_SECRET`. Do not call it from browser code.
