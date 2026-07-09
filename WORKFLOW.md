# Creatacial SaaS - Comprehensive Development Workflow & Agent Handoff

This document provides a highly detailed, technical overview of the Creatacial SaaS architecture, the current development state, and actionable next steps. It is specifically designed to onboard another AI agent or developer to immediately resume development without losing context.

## 1. Project Context & Technology Stack

Creatacial is an advanced, AI-powered social media management SaaS. The goal is to provide a unified dashboard for scheduling, analytics, AI content generation, and team collaboration across platforms like Threads, Instagram, LinkedIn, and YouTube.

**Core Tech Stack:**
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **Database ORM**: Prisma 7 (Targeting PostgreSQL)
- **Caching & Queues**: Redis (used for Rate Limiting, Caching, and BullMQ)
- **Background Jobs**: BullMQ
- **API Layer**: GraphQL (via GraphQL Yoga), mounted at `/api/graphql`
- **Styling**: Vanilla CSS (Tailwind CSS v4 imported, but relying heavily on custom CSS variables in `app/globals.css` for a premium glassmorphism aesthetic).

---

## 2. Architectural Patterns & Guidelines

To maintain consistency, any further development MUST adhere to the following established patterns:

### 2.1. "Thin" GraphQL Layer -> "Fat" Service Layer
- **Rule**: GraphQL resolvers (`graphql/schema.ts`) must contain **ZERO** business logic. They should only validate input shapes, enforce authentication, and immediately delegate to a corresponding Service class.
- **Location**: All business logic resides in `lib/services/*.service.ts`.
- **Example**: `AuthService.login()`, `SocialService.connectAccount()`.

### 2.2. Provider Abstraction (Social Media Integrations)
- **Rule**: Do not hardcode API calls for Threads, Instagram, etc., inside the services.
- **Implementation**: We use a Factory Pattern. `lib/providers/base.provider.ts` defines the `BaseSocialProvider` interface. 
- **Usage**: `lib/providers/index.ts` exports a factory function to get the correct provider based on the platform string. Each platform has its own class (e.g., `ThreadsProvider` in `threads.provider.ts`).

### 2.3. Security & Encryption
- **Passwords**: Hashed using `scrypt` (implemented in `lib/utils/crypto.ts`). Do NOT use bcrypt.
- **Social OAuth Tokens**: Access tokens and refresh tokens MUST be encrypted at rest. We use `AES-256-GCM` (implemented in `lib/utils/crypto.ts`). The encryption key is pulled from the `ENCRYPTION_KEY` environment variable.
- **Middleware**: API routes are protected by a unified API Gateway (`lib/middleware/api-gateway.ts`) which composes `RateLimiter` (Redis sliding window) and `AuthGuard`.

### 2.4. Background Processing (BullMQ)
- **Rule**: Any task that takes longer than 500ms or interacts with third-party APIs (publishing posts, syncing analytics) MUST be offloaded to a queue.
- **Location**: Queues are defined in `lib/queues/index.ts`. Worker logic is in `lib/workers/*.worker.ts`.

### 2.5. Frontend Aesthetic
- **Rule**: Do not use generic Tailwind utility classes for core structural elements if a design token exists. We use a highly customized dark-mode glassmorphism theme.
- **CSS Variables**: Check `app/globals.css` for variables like `var(--bg-base)`, `var(--primary-500)`, `.glass-card`, `.input`, `.btn`, etc.

---

## 3. Session Development Log (What Has Been Built)

This section chronicles the exact implementations and bug fixes completed to establish the current foundation.

### Database Design (`prisma/schema.prisma`)
- Completely overhauled the schema to support multi-tenant SaaS features:
  - **`User` & `Workspace`**: Built for team collaboration and role-based access control (RBAC).
  - **`SocialAccount`**: Supports encrypted OAuth token storage.
  - **`Post` & `Media`**: Designed to support multi-platform scheduling and rich media assets.
  - **`AnalyticsSnapshot`**: Time-series storage for caching performance metrics.
  - **`AIChat`**: Storage for conversational AI history.
  - **`Webhook` & `AuditLog`**: For tracking real-time platform events and sensitive user actions.

### Backend Services (`lib/services/`)
- Structurally complete business logic services:
  - **AuthService**: Handles registration, session management, and login.
  - **SocialService**: Manages OAuth flows, token decryption, and account connections.
  - **AnalyticsService**: Aggregates metrics for the dashboard.
  - **AIService**: Interface for OpenAI/Gemini integration.
  - **MediaService**: Cloudinary/S3 upload and asset management.
  - **NotificationService, BillingService, AuditService**: Core SaaS infrastructure services.
  - *Note: `BillingService`, `AIService`, and `MediaService` currently use placeholder/stubbed external API logic.*

### Security & Middleware
- **Cryptography**: Implemented `scrypt` for robust password hashing and `AES-256-GCM` for encrypting social OAuth tokens (`lib/utils/crypto.ts`).
- **Rate Limiting**: Built a sliding-window rate limiter using Redis sorted sets (`lib/middleware/rate-limiter.ts`).
- **Auth Guard**: Created strict authentication middleware to protect sensitive routes (`lib/middleware/auth-guard.ts`).

### Background Processing (BullMQ)
- Configured queues: `publish-queue`, `analytics-queue`, `notification-queue`.
- Built worker files (`lib/workers/*.worker.ts`) to handle asynchronous tasks like publishing scheduled posts and syncing analytics.

### Premium Design System (`globals.css`)
- **Dark Mode First**: Implemented deep space colors (`--bg-base: #0B0E14`) with vibrant Indigo/Violet gradients.
- **Glassmorphism**: Created `.glass-card` classes with sub-pixel borders, backdrop blurs, and translucent backgrounds.
- **Micro-Animations**: Added keyframe animations (`fadeIn`, `fadeInUp`, `pulse-glow`) and utility classes like `.stagger-1`, `.stagger-2` for beautiful page loads.
- **Custom Icons**: Built a lightweight, dependency-free React SVG icon library in `components/icons/index.tsx`.

### Frontend Implementation (Next.js App Router)
- **Marketing Landing Page** (`app/(marketing)/page.tsx`): Hero section, animated feature grid, and CTA.
- **Auth Pages** (`/login`, `/register`): Glassmorphic forms, real-time password strength indicators, OAuth buttons, and GraphQL mutation integration.
- **Dashboard Shell** (`app/dashboard/layout.tsx`): Sidebar navigation with active states, user profile card, and a sticky topbar with global search.
- **Dashboard Views** (Currently populated with **hardcoded mock data** for UI layout):
  - `Overview` (`/dashboard`): Stat cards, follower growth charts, recent posts.
  - `Analytics` (`/dashboard/analytics`): Deep dive metrics and bar charts.
  - `Compose` (`/dashboard/compose`): Multi-platform post creator with character limits and live previews.
  - `AI Assistant` (`/dashboard/ai`): Chat interface for content strategy.
  - `Calendar` (`/dashboard/calendar`): Weekly visual schedule view.
  - `Inbox` (`/dashboard/inbox`): Unified messaging interface.
  - `Media` (`/dashboard/media`): Drag-and-drop asset library.
  - `Accounts` & `Settings`.

### Bug Fixes & Troubleshooting
- **CSS Import Conflict**: Encountered an issue where Tailwind's V4 processing conflicted with `@import url()` for Google Fonts. Fixed this by moving the font loading directly into the `<head>` of the root `layout.tsx`.
- **Dashboard Routing**: Refactored the dashboard folder structure from `(dashboard)` to explicit `dashboard/` directories to ensure the sidebar links resolved correctly.

---

## 4. Agent Handoff: Actionable Next Steps

If you are an AI agent picking up this project, prioritize the following tasks in order:

### Phase 1: Frontend Data Fetching Hookup
- [x] **Setup GraphQL Client**: Created `lib/graphql-client.ts` as a lightweight native-fetch utility to execute GraphQL queries.
- [x] **Replace Mock Data**: Successfully wired `Overview` page, `Analytics` page, `Compose` page, `Calendar` page, `AI Assistant` chat list, `Notification Center` (Inbox), `Media` library upload/delete actions, `Accounts` connection panel, and `Settings` edit forms.
- [x] **Global Shell State**: Connected `layout.tsx` shell to render dynamic user details and notifications badge dynamically.

### Phase 2: Complete the OAuth Flow
- [x] **API Routes**: Created REST endpoints at `app/api/auth/social/[provider]/route.ts` and `/callback/route.ts` to handle OAuth redirection and token exchange.
- [x] **Logic**: Handled code exchange, `scrypt` token encryption, and `SocialAccount` DB insertion.
- [x] **Providers**: Fully implemented Instagram, LinkedIn, Facebook, YouTube, and Threads in `lib/providers/`.

### Phase 3: External API Integrations
- [x] **AI Integration**: Fully wired `AiService` to OpenAI completions endpoint using `fetch`.
- [x] **Media Integration**: Fully wired `MediaService` to Cloudinary endpoints for asset upload and deletion.

### Phase 4: BullMQ Worker Execution Environment
- [x] **Worker Bootstrapping**: Created `worker.ts` script in the root directory to initialize and start all BullMQ workers in a standalone Node process (`npx tsx worker.ts`).
- [x] **Implement Publishing**: Updated `publish.worker.ts` to invoke the provider's `publish()` method and track successes/failures dynamically.

### Phase 5: Billing Limits & Notifications
- [x] **Plan Limits Enforcement**: Implemented `BillingService.checkLimit` to verify active subscription limits (social accounts, monthly posts, daily AI credits) and throw custom `LimitExceededError`s.
- [x] **Email Notification Integration**: Configured `notification.worker.ts` to fetch user emails and send actual notifications via `EmailService` using Resend.
- [x] **Route Type Safety**: Fixed Next.js Route Handler type warnings in `app/api/graphql/route.ts` by exporting explicit functions.
- [ ] **Stripe & Webhooks**: (Deferred/Offline per user instruction) Integration of Stripe checkout and stripe webhook handlers.
