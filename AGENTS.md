# AGENTS.md

This file provides guidance to Qoder (qoder.com) when working with code in this repository.

## Project Overview

Pixel is an AI-powered platform for creating comics and videos from scripts. It uses multi-agent systems (AgentScope) and multiple AI providers for image/video/audio generation.

## Repository Structure

This is a monorepo with a **dual-backend architecture**:

- `backend/` — FastAPI (Python 3.12+), SQLModel/SQLAlchemy, Alembic migrations, AgentScope agents (original backend)
- `backend-nest/` — NestJS (Node.js/TypeScript), Prisma ORM, BullMQ (migration target — runs alongside Python during transition)
- `frontend/` — Next.js 15 (App Router), React 19, Tailwind CSS, Zustand, @xyflow/react (canvas), TanStack Query

## Common Commands

### Backend (Python)

```bash
cd backend
uv sync                                    # Install dependencies
uv run uvicorn src.main:app --reload --port 8000  # Start dev server
./start.sh                                 # Alternative start script
alembic upgrade head                       # Apply DB migrations
alembic revision --autogenerate -m "desc"  # Create migration

# Tests (pytest with asyncio_mode=auto)
pytest                                     # All tests
pytest tests/test_models.py                # Single test file
pytest -k "test_name"                      # Single test by name
pytest --cov=src                           # With coverage

# Code quality (ruff is used in CI, not black/flake8)
uv run ruff check src/                     # Lint
uv run ruff format --check src/            # Format check
uv run ruff format src/                    # Auto-format
```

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

# Test Coverage (as of 2026-06-11)
# Services: 16/29 (55%) — see test coverage table below
# Controllers: 1/25 (4%) — storage.controller only
# Common: 1/1 (100%) — api-key-cipher

# Core Services Tested:
# - auth: auth, password-reset, email
# - projects: projects, assets
# - episodes: episodes
# - storyboards: storyboards
# - tasks: tasks
# - canvas: canvas-metadata
# - generations: generations, script, script-pipeline, llm-chat, video-export
# - user: user-api-keys
# - prompt: prompt-templates
# - storage: storage (controller)
# - common: api-key-cipher

# Services Not Yet Tested (lower priority):
# - admin: admin-audit-logs, admin-audit, admin-settings, admin-storage, admin-tasks, admin
# - config: model-config, styles, user-config
# - health: health
# - canvases: canvases (simple CRUD)
# - projects: project-init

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

# Regenerate API types after backend changes (requires Python backend running at localhost:8000)
pnpm gen:api
```

### Docker

```bash
docker-compose up -d      # Start all services (backend, backend-nest, frontend, redis, postgres)
docker-compose down        # Stop services
```

## Architecture

### Dual-Backend Architecture

The project is migrating from Python (FastAPI) to Node.js (NestJS). During transition:
- **Python backend** runs on port **8000** — original, full feature set
- **NestJS backend** runs on port **8001** — migration target, growing feature parity
- Both share the same PostgreSQL database (Prisma schema mirrors Alembic migrations)
- Frontend generates API types from the Python backend's OpenAPI spec (`pnpm gen:api`)
- DTO field names must match Python backend exactly (snake_case) for frontend API client compatibility

### Backend Three-Layer Pattern

All backend code follows: **API Layer** → **Service Layer** → **Repository Layer**

#### Python Backend (`backend/`)

- **API** (`src/api/`): FastAPI routers, request validation, response formatting. All endpoints prefixed with `/api/v1`.
- **Services** (`src/services/`): Business logic. Key services: `project_service`, `task_service`, `storyboard_service`, `storage_service`.
- **Repositories** (`src/repositories/`): Data access via SQLModel. Use `AsyncBaseRepository` (from `base_async.py`) for new code; the sync `BaseRepository` is deprecated.
- **Models** (`src/models/`): `entities.py` has SQLModel table definitions; `schemas/` has Pydantic request/response schemas.
- **Mappers** (`src/mappers/`): Convert between DB entities and API schemas.

#### NestJS Backend (`backend-nest/`)

- **Modules** (`src/modules/`): Feature modules (auth, projects, episodes, storyboards, generations, tasks, admin, etc.)
- **Controllers**: Handle HTTP requests, validation via Zod DTOs
- **Services**: Business logic with dependency injection
- **Repositories**: Prisma-based data access
- **Providers** (`src/modules/providers/`): AI provider implementations (dashscope, kling, minimax, modelscope, midjourney, openai, google)
- **Common** (`src/common/`): Shared infrastructure — PrismaModule, AppConfig, guards, interceptors, middlewares, cache

### AI Provider System

Providers are registered via JSON config files in `src/config/services/` (Python) or via decorators in `backend-nest/src/modules/providers/`.

**Python**: The `ModelRegistry` (in `src/services/provider/registry.py`) is a thread-safe factory registry. Model IDs use composite format: `provider/model_key` (e.g., `dashscope/qwen-image`).

**NestJS**: Provider implementations in `src/modules/providers/<provider_name>/`. Each has `*.image.ts`, `*.video.ts`, `*.audio.ts`, etc.

The `ModelRegistry.get()` method creates fresh instances each call (factory pattern) to avoid shared state. Supports variant resolution and fallback models.

### Task Management

The `UnifiedTaskManager` (`src/services/task_manager/`) handles async generation tasks with priority queues, concurrency control, exponential backoff retries, and Prometheus metrics. Tasks are persisted in `TaskDB` with statuses: pending, processing, success, failed, timeout, retrying.

NestJS uses **BullMQ** (`@nestjs/bullmq`) for task queuing with Redis.

### Script Analysis Pipeline

`src/services/script/pipeline/` contains the script analysis pipeline that uses LLM calls (via `openai.AsyncOpenAI`) for novel summarization, character/scene/prop extraction, deduplication, storyboard generation, and screenplay adaptation. The `LLMClient` class handles structured output via function calling with JSON mode fallback.

NestJS equivalent: `src/modules/generations/script/` with `ScriptPipelineService`.

### Frontend Architecture

- **App Router** (`src/app/`): Pages organized by feature — admin, canvas, login, register, etc.
- **State**: Zustand stores in `src/lib/store/` — `canvasStore.ts` (with slices: nodes, edges, groups, history, selection, persistence), `authStore.ts`, `modelStore.ts`, `uiStore.ts`.
- **API Client**: Auto-generated from OpenAPI spec into `src/lib/api/`. Services in `src/lib/api/services/` wrap the generated client. Auth token resolved from localStorage via `src/lib/client.ts`.
- **Canvas**: React Flow based infinite canvas (`src/components/canvas/`). Canvas state persisted via `persistenceSlice`.
- **UI Components**: Radix UI primitives in `src/components/ui/`, styled with Tailwind + class-variance-authority.

### API Proxy

In development, Next.js rewrites (`next.config.mjs`) proxy `/api/*`, `/files/*`, `/uploads/*`, `/config/*`, `/projects/*`, `/generations/*`, `/storage/*`, `/chat/*`, `/health` to the backend at `API_URL` (default `http://localhost:8000`) with a 5-minute timeout for long-running AI operations. In production, set `NEXT_PUBLIC_API_URL` for direct browser-to-backend calls.

### Database

- **Dev**: SQLite (default, no config needed) for Python; PostgreSQL required for NestJS
- **Prod**: PostgreSQL 15+ via `DATABASE_URL`
- **Python ORM**: SQLModel (Pydantic v2 + SQLAlchemy)
- **NestJS ORM**: Prisma (schema in `backend-nest/prisma/schema.prisma`)
- **Migrations**: Alembic in `backend/alembic/` (Python); Prisma schema mirrors existing tables
- **Cache**: Optional Redis for caching, rate limiting, and BullMQ task queues

### Middleware Stack (backend)

Applied in order: error handler → request tracking → response formatter → security headers → security → rate limiter → performance → metrics → tracing → GZip → CORS.

## Key Conventions

- Backend Python uses `uv` as package manager, not pip/poetry
- Backend NestJS and frontend use `pnpm`, not npm/yarn
- All generation endpoints return a `task_id`; poll `GET /api/v1/tasks/{task_id}` for results
- Model IDs must use composite format: `provider/model_key` — never pass a separate `provider` parameter
- JSON fields in SQLite use `sa_column=Column(JSON)` on SQLModel fields; Prisma uses `Json` type
- Timestamps stored as Unix floats (not datetime objects) with `TimestampMixin` for ISO conversion
- Soft delete pattern: `deleted_at` field, not physical deletion
- Codebase has Chinese comments throughout (bilingual)
- Redis is optional for Python backend — gates rate limiting and security monitoring features; required for NestJS (BullMQ)
- An admin UI is available via `sqladmin` at the `/admin` path (Python backend)
- The frontend API client has two layers: auto-generated services (`src/lib/api/`) and a hand-written axios wrapper (`src/lib/api/apiClient.ts`) that handles JWT injection and token refresh — do not hand-edit the generated files
- NestJS uses global guards: `JwtAuthGuard`, `RolesGuard`, `ThrottlerGuard`; and global interceptor: `CacheInterceptor`
- NestJS environment variables managed via `@nestjs/config` — never use `process.env` directly in services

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
