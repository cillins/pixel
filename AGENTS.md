# AGENTS.md

This file provides guidance to Qoder (qoder.com) when working with code in this repository.

## Project Overview

Pixel is an AI-powered platform for creating comics and videos from scripts. It uses multi-agent systems and multiple AI providers for image/video/audio generation.

## Repository Structure

This is a monorepo:

- `backend-nest/` — NestJS (Node.js/TypeScript), Prisma ORM, BullMQ
- `frontend/` — Next.js 15 (App Router), React 19, Tailwind CSS, Zustand, @xyflow/react (canvas), TanStack Query

## Common Commands

### Backend (NestJS)

```bash
cd backend-nest
pnpm install                               # Install dependencies
pnpm prisma:generate                       # Generate Prisma client (required after schema changes)
pnpm start:dev                             # Start dev server with hot-reload (port 8001)
pnpm build                                 # Production build
pnpm start:prod                            # Run production build

# Tests
pnpm test                                  # Run all tests (Jest)
pnpm test:watch                            # Run tests in watch mode
pnpm test:cov                              # Run with coverage
pnpm test:e2e                              # Run E2E tests

# Code quality
pnpm lint                                  # ESLint with auto-fix
pnpm format                                # Prettier format
npx tsc --noEmit                           # Type check

# Prisma
pnpm prisma:generate                       # Regenerate client after schema changes
pnpm prisma:db:pull                        # Pull schema from database
pnpm prisma:format                         # Format schema file
```

### Frontend

```bash
cd frontend
pnpm install              # Install dependencies
pnpm dev                  # Start dev server (localhost:3000), requires backend running
pnpm build                # Production build (standalone output)
pnpm start                # Start production server
pnpm lint                 # ESLint
pnpm type-check           # tsc --noEmit
pnpm format               # ESLint --fix

# Tests
pnpm test                 # Vitest (watch mode)
pnpm test:run             # Vitest (single run)
pnpm test:coverage        # With coverage
pnpm e2e                  # Playwright E2E tests
```

### Docker

```bash
docker-compose up -d      # Start all services (backend-nest, frontend, redis, postgres)
docker-compose down        # Stop services
```

## Architecture

### Backend Three-Layer Pattern

All backend code follows: **API Layer** → **Service Layer** → **Repository Layer**

#### NestJS Backend (`backend-nest/`)

- **Modules** (`src/modules/`): Feature modules (auth, projects, episodes, storyboards, generations, tasks, admin, etc.)
- **Controllers**: Handle HTTP requests, validation via Zod DTOs
- **Services**: Business logic with dependency injection
- **Repositories**: Prisma-based data access
- **Providers** (`src/modules/providers/`): AI provider implementations (dashscope, kling, minimax, modelscope, midjourney, openai, google, volcengine)
- **Common** (`src/common/`): Shared infrastructure — PrismaModule, AppConfig, guards, interceptors, middlewares, cache

### AI Provider System

Provider implementations in `src/modules/providers/<provider_name>/`. Each has `*.http.ts` and `*.types.ts` files. Model IDs use composite format: `provider/model_key` (e.g., `dashscope/qwen-image`).

### Task Management

NestJS uses **BullMQ** (`@nestjs/bullmq`) for task queuing with Redis. Tasks are persisted with statuses: pending, processing, success, failed, timeout, retrying.

### Script Analysis Pipeline

`src/modules/generations/script/` contains the script analysis pipeline that uses LLM calls for novel summarization, character/scene/prop extraction, deduplication, storyboard generation, and screenplay adaptation.

### Frontend Architecture

- **App Router** (`src/app/`): Pages organized by feature — admin, canvas, login, register, etc.
- **State**: Zustand stores in `src/lib/store/` — `canvasStore.ts` (with slices: nodes, edges, groups, history, selection, persistence), `authStore.ts`, `modelStore.ts`, `uiStore.ts`.
- **API Client**: Auto-generated from OpenAPI spec into `src/lib/api/`. Services in `src/lib/api/services/` wrap the generated client. Auth token resolved from localStorage via `src/lib/client.ts`.
- **Canvas**: React Flow based infinite canvas (`src/components/canvas/`). Canvas state persisted via `persistenceSlice`.
- **UI Components**: Radix UI primitives in `src/components/ui/`, styled with Tailwind + class-variance-authority.

### API Proxy

In development, Next.js rewrites (`next.config.mjs`) proxy `/api/*`, `/files/*`, `/uploads/*`, `/config/*`, `/projects/*`, `/generations/*`, `/storage/*`, `/chat/*`, `/health` to the backend at `API_URL` (default `http://localhost:8001`) with a 5-minute timeout for long-running AI operations. In production, set `NEXT_PUBLIC_API_URL` for direct browser-to-backend calls.

### Database

- **Dev/Prod**: PostgreSQL 15+ via `DATABASE_URL`
- **ORM**: Prisma (schema in `backend-nest/prisma/schema.prisma`)
- **Cache**: Redis for BullMQ task queues

### Middleware Stack (backend)

Applied in order: error handler → request tracking → response formatter → security headers → security → rate limiter → performance → metrics → tracing → GZip → CORS.

## Key Conventions

- Backend and frontend use `pnpm`, not npm/yarn
- All generation endpoints return a `task_id`; poll `GET /api/v1/tasks/{task_id}` for results
- Model IDs must use composite format: `provider/model_key` — never pass a separate `provider` parameter
- DTO field names use snake_case for frontend API client compatibility
- Soft delete pattern: `deleted_at` field, not physical deletion
- Codebase has Chinese comments throughout (bilingual)
- NestJS uses global guards: `JwtAuthGuard`, `RolesGuard`, `ThrottlerGuard`; and global interceptor: `CacheInterceptor`
- NestJS environment variables managed via `@nestjs/config` — never use `process.env` directly in services
- The frontend API client has two layers: auto-generated services (`src/lib/api/`) and a hand-written axios wrapper (`src/lib/api/apiClient.ts`) that handles JWT injection and token refresh — do not hand-edit the generated files

## Documentation

- `docs/API.md` — Complete API reference with examples
- `docs/development-guide.md` — Development best practices and guidelines
- `docs/FRONTEND_OPTIMIZATION.md` — Frontend optimization strategies

## NestJS Test Coverage Summary

| Category | Tested | Total | Coverage |
|----------|--------|-------|----------|
| **Services** | 16 | 29 | 55% |
| **Controllers** | 1 | 25 | 4% |
| **Common/Utils** | 1 | 1 | 100% |
| **Total Tests** | 198 | - | - |

### Tested Services (Core Business)

| Module | Service | Key Features |
|--------|---------|--------------|
| auth | auth.service | Register, login, token issue/refresh/logout, session management |
| auth | password-reset.service | Request reset, verify token, reset password |
| auth | email.service | Send emails (password reset, welcome) |
| projects | projects.service | CRUD operations |
| projects | assets.service | Asset management |
| episodes | episodes.service | Episode CRUD |
| storyboards | storyboards.service | Storyboard management |
| tasks | tasks.service | Task CRUD, status tracking |
| canvas | canvas-metadata.service | Canvas metadata management |
| generations | generations.service | Image/video/audio/music generation, batch, upscale, export |
| generations | script.service | Script analysis |
| generations | script-pipeline.service | LLM pipeline processing |
| generations | llm-chat.service | LLM chat completions |
| generations | video-export.service | Video export functionality |
| user | user-api-keys.service | User API key management |
| prompt | prompt-templates.service | Prompt template CRUD |
| storage | storage.controller | File storage endpoints |
| common | api-key-cipher | API key encryption/decryption |

### Untested Services (Lower Priority)

| Module | Service | Reason |
|--------|---------|--------|
| admin | admin-*.service | Admin backend, less critical |
| config | model-config, styles, user-config | Configuration management |
| health | health.service | Health check endpoint |
| canvases | canvases.service | Simple CRUD |
| projects | project-init.service | Project initialization |
