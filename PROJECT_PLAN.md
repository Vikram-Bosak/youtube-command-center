# YOUTUBE COMMAND CENTER — PROJECT PLAN

**Project:** YouTube Command Center (Multi-Channel YouTube Management Platform)  
**Target Scale:** 3–4 channels initially; engineered for 50–100+ channels  
**Workspace:** `/root/.gemini/antigravity/scratch/youtube-command-center`  
**Status:** Pre-Phase 1 (Planning & Design Audit Complete)

---

## 1. Stitch Design & Asset Audit

### Available Stitch Files
Inspected from `stitch_youtube_creator_command_center_(1).zip`:
1. `mission_control_command_interface/DESIGN.md` — Canonical design system specification:
   - **Theme:** Futuristic sci-fi mission control, dark-only (`#0d1322` surface, `#080e1d` lowest container, `#050814` void accent), glassmorphism (`backdrop-blur-md`, translucent `#191f2f/70`), neon cyan (`#00f3ff`), electric blue (`#0566d9` / `#adc6ff`), emerald (`#4edea3` / `#67f4b7`), error (`#ffb4ab`).
   - **Typography:** `Space Grotesk` (headlines), `Inter` (body), `JetBrains Mono` (labels, metrics, timestamps, IDs).
   - **Shell:** Fixed left sidebar (`w-64`, 13 navigation items + `NODE_CLUSTER_04` / `NODE CAPACITY` footer), fixed top header (`h-16`, global `⌘K` search, live UTC clock, `SYSTEM NOMINAL` indicator, user profile).
2. `command_dashboard_youtube_creator_command_center/code.html` & `screen.png` — Main Command Dashboard layout:
   - 4-column top KPI bento row (Total Channels, Total Subscribers, Total Views, Published Videos)
   - Middle telemetry row: Pipeline Queue Status, Daily Upload Target (radial progress + completed/remaining), System Telemetry
   - Analytics row: Weekly Performance Analytics (Views / Subscribers / Revenue toggleable chart) + Monthly Trend (Revenue Growth, Audience Retention, CTR)
   - Bottom operational row: Recent Channel Activities feed + Upcoming Upload Schedule table
3. `my_channels_youtube_creator_command_center_1/code.html` & `screen.png` — Connected Channel Ecosystem ("My Channels"):
   - Header banner with `+ Add Channel` CTA
   - 2-column responsive grid of channel cards with avatar, niche badge, `LIVE SYNC` indicator, Subscribers/Total Views/Videos metrics, Today's Upload Target Progress bar, Next Upload Time, Latest Video Status, Settings & Edit actions.
4. `my_channels_youtube_creator_command_center_2/code.html` — Byte-identical duplicate of `my_channels_youtube_creator_command_center_1/code.html` (no `screen.png`).

### Missing Design Screens
The Stitch archive provides visual references for **2 of the 15 required modules**. The following **13 module screens** have no dedicated `code.html` or `screen.png` in the archive and will be built using the exact tokens, layout shell, and component primitives from `DESIGN.md` and the 2 reference screens:
1. Individual Channel Control Room (`/channels/[id]`)
2. Video Production Tracker (`/production`)
3. Upload Mission Control (`/upload-control` / integrated telemetry)
4. Upload Scheduler (`/scheduler`)
5. Calendar Management (`/calendar`)
6. Live Activity Center (`/live`)
7. Comments & Community (`/comments`)
8. Analytics & Performance (`/analytics`)
9. Content Research Lab (`/research`)
10. Automation Center (`/automation`)
11. Revenue & Monetization (`/revenue`)
12. Activity Logs (`/logs`)
13. Settings & Integrations (`/settings`)

*Note: External avatar URL in Stitch HTML (`lh3.googleusercontent.com/...`) will be replaced by authenticated user profile images or local fallback SVG assets.*

---

## 2. Required Google API Credentials & Configuration

To execute Phases 4, 5, and 9–12 against real Google/YouTube APIs, the following credentials and GCP setup are required from the user:
1. **Google Cloud Project** with enabled APIs:
   - **YouTube Data API v3**
   - **YouTube Analytics API**
   - *(Optional for Phase 13 AI Assistant)* **Gemini API** (`GEMINI_API_KEY`) if AI-assisted features are enabled.
2. **OAuth 2.0 Client ID (Web Application)**:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - Authorized Redirect URI(s): `http://localhost:3000/api/auth/callback/google` (dev) and `https://<domain>/api/auth/callback/google` (prod), plus separate channel-connect callback if using incremental OAuth (`/api/google-accounts/callback`).
3. **OAuth Consent Screen & Scopes**:
   - `openid`, `email`, `profile`
   - `https://www.googleapis.com/auth/youtube.readonly`
   - `https://www.googleapis.com/auth/youtube.upload`
   - `https://www.googleapis.com/auth/youtube.force-ssl` (comments & moderation)
   - `https://www.googleapis.com/auth/yt-analytics.readonly`
   - `https://www.googleapis.com/auth/yt-analytics-monetary.readonly` (for Revenue & Monetization where channel is eligible)
4. **Application Secrets** (generated locally, never committed):
   - `AUTH_SECRET` (Auth.js session signing)
   - `TOKEN_ENCRYPTION_KEY` (32-byte AES-256-GCM key for encrypting OAuth access/refresh tokens in PostgreSQL)

---

## 3. Phased Implementation Checklist

- [ ] **Phase 1: Project Foundation** — Initialize Git repo, Next.js (TypeScript, App Router), Tailwind CSS, shadcn/ui, Lucide Icons, Recharts, Zod, ESLint/Prettier, `.env.example`, and initial documentation.
- [ ] **Phase 2: Stitch Design Integration** — Implement `DESIGN.md` tokens in Tailwind/CSS variables, fonts (`Space Grotesk`, `Inter`, `JetBrains Mono`), Mission Control shell (Sidebar + Topbar + UTC Clock + Search Modal + Responsive Drawer), and reusable glassmorphic UI primitives.
- [ ] **Phase 3: Database Architecture** — Configure Prisma ORM + PostgreSQL schema (all 16+ normalized models), indexes, migrations, and non-fake baseline seed script (system defaults, no fake YouTube data).
- [ ] **Phase 4: Authentication** — Auth.js + Google OAuth 2.0 login, encrypted `OAuthToken` storage (AES-256-GCM), multi-Google-account linking, token refresh & expiration handling, secure disconnection.
- [ ] **Phase 5: Channel Management** — Discover all authorized YouTube channels per Google Account (`channels.list?mine=true`), persist `YouTubeChannel` records, channel switcher, channel-specific settings, Individual Channel Control Room (`/channels/[id]`), performance comparison.
- [ ] **Phase 6: Main Dashboard** — Wire Command Dashboard KPIs, Pipeline Queue Status, Daily Upload Target, System Telemetry, Weekly/Monthly charts, Recent Activities, Upcoming Upload Schedule to live PostgreSQL + sync state.
- [ ] **Phase 7: Video Management** — Video Production Tracker (`/production`) with all 10 production statuses, `VideoTask` checklists, search/filter/Kanban & table views, full CRUD + Zod validation.
- [ ] **Phase 8: Upload Management** — Upload Mission Control (per-channel daily targets, completed/remaining/overdue, weekly/monthly stats), Upload Scheduler (`/scheduler`), Calendar Management (`/calendar`).
- [ ] **Phase 9: YouTube API Integration** — Official YouTube Data API v3 & Analytics API client with quota tracking, rate limiting, retries, error logging, video upload pipeline, scheduled publishing checks, and live sync status.
- [ ] **Phase 10: Comments & Community** — Comment sync (`commentThreads.list`), reply (`comments.insert`), moderation (`comments.setModerationStatus`), filtering & sentiment/status queue (`/comments`).
- [ ] **Phase 11: Analytics & Revenue** — Historical `DailyAnalytics` ingestion via YouTube Analytics API, Analytics & Performance (`/analytics`), Revenue & Monetization (`/revenue`) with clear unavailable/unauthorized states.
- [ ] **Phase 12: Background Automation** — Redis + BullMQ workers for channel/video/comment/analytics sync, upload processing, scheduled publishing checks, daily reports, notifications, Automation Center (`/automation`), Live Activity (`/live`), Activity Logs (`/logs`), Settings (`/settings`).
- [ ] **Phase 13: Content Research Lab & AI Assistant** — Content Research Lab (`/research`) for `ContentIdea` management, keyword/topic tracking, and optional AI-assisted workflows.
- [ ] **Phase 14: Security & Testing** — Input validation audit, CSRF/cookie/header hardening, rate limiting, file upload validation, unit/integration/E2E tests, `TESTING_REPORT.md`.
- [ ] **Phase 15: Production Deployment** — Multi-stage `Dockerfile`, `docker-compose.yml` (Next.js + Worker + PostgreSQL + Redis + Nginx), HTTPS/Certbot guide, automated backup scripts, `DEPLOYMENT_GUIDE.md`.

---

## 4. Technical Risks & Missing Information

1. **Local Runtime Environment Gaps (Critical):**
   - Current host has **Node.js `v18.19.1`**, **Git `2.43.0`**, and **no Docker, no PostgreSQL, and no Redis** installed locally.
   - `npm v11.21.3` warns that it targets Node `^20.17.0 || >=22.9.0`. Next.js 14.x supports Node 18.18+, whereas Next.js 15/16 requires Node 18.18+ or 20+. We must either pin Next.js 14.2.x (or compatible LTS) or upgrade Node to 20/22 LTS, and we will need PostgreSQL + Redis (via local install, Docker, or managed cloud URLs) to run migrations, BullMQ workers, and integration tests.
2. **YouTube API Quota Limits:**
   - Default YouTube Data API v3 quota is **10,000 units/day** (`videos.insert` costs ~1,600 units). Managing 50–100+ channels requires strict quota budgeting, per-channel sync intervals, ETag/incremental polling, and quota-exhaustion graceful degradation.
3. **Google OAuth App Verification:**
   - Restricted/sensitive scopes (`youtube.upload`, `youtube.force-ssl`, `yt-analytics-monetary.readonly`) require Google OAuth app verification for >100 external users or unverified-app warnings; during development, test users must be added in GCP Console.
4. **Missing Stitch Screens (13/15 modules):**
   - Must confirm whether the user plans to supply additional Stitch exports later or wants us to build the remaining 13 screens directly from `DESIGN.md` + the 2 reference screens.
5. **Storage for Video Uploads & Thumbnails:**
   - Large video files before/during YouTube upload require local disk staging or S3-compatible object storage; local disk volume sizing and cleanup policies must be defined for VPS deployment.
