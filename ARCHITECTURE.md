# YOUTUBE COMMAND CENTER — SYSTEM ARCHITECTURE

## 1. High-Level Architecture (Modular Monolith)

YouTube Command Center is designed as a **modular monolith** using Next.js (App Router) for the web UI and REST/Route Handler API, backed by **PostgreSQL** (via Prisma ORM) for persistent state and **Redis + BullMQ** for asynchronous background synchronization and upload processing.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        NGINX REVERSE PROXY (HTTPS)                      │
└───────────────────────────────┬─────────────────────────┬───────────────┘
                                │                         │
                    ┌───────────▼───────────┐             │
                    │   Next.js Web & API   │             │
                    │  - App Router UI      │             │
                    │  - Auth.js (OAuth)    │             │
                    │  - REST API + Zod     │             │
                    └───────────┬───────────┘             │
                                │                         │
          ┌─────────────────────┼─────────────────────┐   │
          │                     │                     │   │
┌─────────▼─────────┐ ┌─────────▼─────────┐ ┌─────────▼───▼─────┐
│   PostgreSQL 16   │ │     Redis 7       │ │  BullMQ Workers   │
│   (Prisma ORM)    │ │  (Queues & Cache) │ │  - Channel Sync   │
│  - Normalized DB  │ │  - Job Locks      │ │  - Video Upload   │
│  - Encrypted Toks │ │  - Rate Limits    │ │  - Analytics Sync │
│  - Historical Data│ │                   │ │  - Comment Sync   │
└───────────────────┘ └───────────────────┘ └─────────┬─────────┘
                                                      │
                                          ┌───────────▼───────────┐
                                          │  Google / YouTube     │
                                          │  - OAuth 2.0          │
                                          │  - Data API v3        │
                                          │  - Analytics API      │
                                          └───────────────────────┘
```

### Codebase Organization
- `src/app/` — Next.js App Router pages (15 modules) and `/api/*` Route Handlers
- `src/components/` — Reusable UI primitives (`ui/`), layout shell (`layout/`), and module-specific components
- `src/lib/` — Cross-cutting utilities: `prisma.ts`, `redis.ts`, `crypto.ts` (AES-256-GCM token encryption), `auth.ts`, `rate-limit.ts`, `logger.ts`
- `src/services/` — Domain services (Channel, Video, Upload, Analytics, Comment, Automation, Research, Notification, Quota)
- `src/integrations/youtube/` — Official YouTube Data API v3 & Analytics API wrappers with retry, quota accounting, and error mapping
- `src/workers/` — Standalone BullMQ worker process (`worker.ts`) and job processors
- `src/validators/` — Zod schemas shared between API routes and client forms
- `prisma/` — `schema.prisma`, migrations, and `seed.ts`

---

## 2. Database Relationship Plan (PostgreSQL + Prisma)

All 16 core entities use UUID primary keys, `createdAt` / `updatedAt` timestamps, explicit foreign keys, and composite indexes for 100+ channel scalability:

1. **User** (`1:N` GoogleAccount, `1:N` Video, `1:N` ContentIdea, `1:N` AutomationRule, `1:N` Notification, `1:N` ActivityLog)
   - Stores platform operator identity, role (`ADMIN`, `OPERATOR`, `VIEWER`), and session metadata.
2. **GoogleAccount** (`N:1` User, `1:1` OAuthToken, `1:N` YouTubeChannel)
   - Represents a connected Google identity (`googleSub`, `email`, `displayName`, `status`). One user can connect multiple Google Accounts.
3. **OAuthToken** (`1:1` GoogleAccount)
   - Stores AES-256-GCM encrypted `accessTokenEncrypted`, `refreshTokenEncrypted`, `iv`, `authTag`, `scope`, `expiresAt`. Never serialized to client responses.
4. **YouTubeChannel** (`N:1` GoogleAccount, `1:N` Video, `1:N` UploadSchedule, `1:N` UploadHistory, `1:N` DailyTarget, `1:N` DailyAnalytics, `1:N` Comment, `1:N` SyncLog, `1:N` ContentIdea)
   - Stores `youtubeChannelId` (unique), `title`, `handle`, `thumbnailUrl`, `nicheTag`, `subscriberCount`, `viewCount`, `videoCount`, `syncIntervalMinutes`, `lastSyncedAt`, `syncStatus`, `channelSettingsJson`.
5. **Video** (`N:1` YouTubeChannel, `N:1` User, `1:N` VideoTask, `0..1:1` UploadSchedule, `1:N` UploadHistory)
   - Production & publishing entity with 10-state `ProductionStatus` (`IDEA`, `RESEARCH`, `SCRIPT_READY`, `EDITING`, `THUMBNAIL_READY`, `READY_TO_UPLOAD`, `SCHEDULED`, `UPLOADING`, `PUBLISHED`, `FAILED`), `priority`, `deadline`, `scheduledAt`, `youtubeVideoId`, `uploadStatus`, `publishStatus`, `title`, `description`, `tags`, `categoryId`, `thumbnailPath`.
6. **VideoTask** (`N:1` Video)
   - Granular checklist items per video (`title`, `isCompleted`, `assignee`, `dueAt`).
7. **UploadSchedule** (`1:1` Video, `N:1` YouTubeChannel)
   - Planned upload slot (`scheduledFor`, `timezone`, `visibility`, `status`, `retryCount`, `lastError`).
8. **UploadHistory** (`N:1` Video, `N:1` YouTubeChannel)
   - Immutable audit log of every upload attempt (`attemptNumber`, `status`, `youtubeVideoId`, `bytesUploaded`, `durationMs`, `errorMessage`, `startedAt`, `completedAt`).
9. **DailyTarget** (`N:1` YouTubeChannel)
   - Unique per `(channelId, targetDate)` or channel default + date overrides: `targetUploads`, `completedUploads` (computed/cached), `notes`. Strictly separated from YouTube API quota.
10. **DailyAnalytics** (`N:1` YouTubeChannel)
    - Unique per `(channelId, date)` preserving historical time-series: `views`, `subscribersGained`, `subscribersLost`, `watchTimeMinutes`, `averageViewDurationSec`, `estimatedRevenueUsd`, `ctrPercent`, `impressions`.
11. **Comment** (`N:1` YouTubeChannel, `0..1:N` Video)
    - `youtubeCommentId` (unique), `parentCommentId`, `authorName`, `authorChannelId`, `textOriginal`, `likeCount`, `moderationStatus`, `repliedAt`, `replyText`, `publishedAt`.
12. **Notification** (`N:1` User, `0..1:N` YouTubeChannel)
    - System/operational alerts (`type`, `severity`, `title`, `message`, `isRead`, `metadataJson`).
13. **ContentIdea** (`N:1` User, `0..1:N` YouTubeChannel)
    - Research Lab items (`title`, `niche`, `keywords`, `referenceUrl`, `score`, `status`, `notes`).
14. **AutomationRule** (`N:1` User, `0..1:N` YouTubeChannel)
    - Configurable triggers & actions (`name`, `triggerType`, `cronOrInterval`, `configJson`, `isEnabled`, `lastRunAt`).
15. **SyncLog** (`N:1` YouTubeChannel)
    - Tracks background sync jobs (`syncType`, `status`, `quotaCost`, `recordsUpdated`, `errorMessage`, `startedAt`, `completedAt`).
16. **ActivityLog** (`0..1:N` User, `0..1:N` YouTubeChannel)
    - Immutable audit trail (`actor`, `action`, `entityType`, `entityId`, `detailsJson`, `ipAddress`, `createdAt`).

---

## 3. Module Dependency Map

```
[Auth & Token Vault (M15/Core)]
        │
        ▼
[Google Account & Channel Management (M2)] ──► [Individual Channel Control Room (M3)]
        │
        ├──► [YouTube API Integration + Quota Tracker]
        │           │
        │           ├──► [BullMQ Background Workers (M8/M12)]
        │           │           ├──► [Main Command Dashboard (M1)]
        │           │           ├──► [Live Activity Center (M8)]
        │           │           ├──► [Comments & Community (M9)]
        │           │           ├──► [Analytics & Performance (M10)]
        │           │           ├──► [Revenue & Monetization (M13)]
        │           │           └──► [Activity Logs (M14)]
        │           │
        │           └──► [Upload Mission Control (M5)]
        │                       ├──► [Upload Scheduler (M6)]
        │                       └──► [Calendar Management (M7)]
        │
        └──► [Video Production Tracker (M4)] ◄── [Content Research Lab (M11)]
```

---

## 4. Security & Scalability Controls

- **Token Encryption:** OAuth tokens encrypted at rest with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`); decrypted only inside server-side services/workers.
- **Zero Client Secret Leakage:** Server components and API routes return sanitized DTOs; refresh tokens and encrypted blobs are never returned to the browser.
- **Validation & Rate Limiting:** All API inputs validated with Zod; Redis-backed sliding-window rate limiting on auth, upload, and mutation endpoints.
- **Quota & Failure Resilience:** Every YouTube API call records estimated quota units; exponential backoff on `429`/`5xx`; `401` triggers automatic token refresh or marks `GoogleAccount` as `REAUTH_REQUIRED` with a user notification.
- **50–100+ Channel Scaling:** BullMQ job deduplication (`jobId` keyed by `channelId + syncType`), staggered cron intervals, PostgreSQL composite indexes on `(channelId, date)` and `(channelId, status)`, and connection pooling.
