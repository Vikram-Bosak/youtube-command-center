# YouTube Command Center

A multi-channel YouTube upload tracker, countdown timer, and telemetry command center built with **Next.js 14**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, and **Recharts**, styled with the **Stitch Mission Control** dark neon aesthetic.

## Key Capabilities
- **Zero-API-Key Channel Tracking:** Resolves YouTube channels by `@handle`, `Channel ID`, or URL and syncs recent uploads, publish timestamps, and public subscriber/view counts via YouTube's official RSS feeds and public channel metadata.
- **Multi-Channel Control Room:** Manage 3–4 channels now and scale to 50–100+ channels with per-channel daily upload targets and target upload times.
- **Live Countdown Timers & Alerts:** Real-time countdowns to each channel's daily deadline (`TARGET MET`, approaching warning, or `OVERDUE` alert) with in-app notifications and optional browser notifications.
- **Persistent Database Storage:** All channels, videos, daily snapshots, alerts, and sync logs are stored in Prisma (`prisma/dev.db` SQLite locally; switchable to PostgreSQL for VPS deployment).
- **Excel/CSV Export:** One-click UTF-8 CSV export of all tracked uploads and daily targets.

## Quick Start

```bash
npm install
npx prisma db push
npm run dev
```

Open `http://localhost:3000`.
