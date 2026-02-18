# Exam Availability

A tool for university courses to collect exam unavailability from students. Participants mark when they **cannot** take exams, and a shared heatmap shows the aggregate.

## Setup

```bash
npm install
npx prisma generate
npx prisma migrate dev
```

### Environment Variables

Copy `.env` and configure:

- `DATABASE_URL` — SQLite path (default: `file:./prisma/dev.db`)
- `RESEND_API_KEY` — API key from [Resend](https://resend.com) for sending invite emails
- `NEXT_PUBLIC_BASE_URL` — Base URL for links in emails (default: `http://localhost:3000`)

## Development

```bash
npm run dev
```

### Seed Data

```bash
npm run seed
```

This creates a sample course with 10 students and random unavailability data. The seed output includes links you can use to test.

## Features

- **Create courses** with a semester date range
- **Add participants** by email — each receives a unique link
- **Mark unavailability** — dates, optional time ranges, hard/soft severity, notes
- **Anonymous heatmap** — shows aggregated unavailability (color-coded by intensity)
- **Admin view** — see individual responses, who has/hasn't responded, promote to admin
