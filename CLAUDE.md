# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Pixel is an AI-powered platform for creating comics and videos from scripts. It uses multi-agent systems and multiple AI providers for image/video/audio generation.

## Repository Structure

- `backend/` — NestJS 11 (TypeScript), Prisma, BullMQ, Redis
- `frontend/` — Next.js 15 (App Router), React 19, Tailwind CSS, Zustand, @xyflow/react (canvas), TanStack Query
- `cli/` — CLI tool for automation and Agent integration

## Common Commands

### Backend (NestJS)

```bash
cd backend
pnpm install                                # Install dependencies
pnpm start:dev                              # Dev server with watch (localhost:8001)
pnpm build                                  # Production build
pnpm prisma:generate                        # Refresh Prisma client after schema edits
pnpm prisma:migrate                         # Run database migrations

# Tests
pnpm test                                   # Jest

# Code quality
pnpm lint                                   # ESLint
npx tsc --noEmit                            # Type check
```

### Frontend

```bash
cd frontend
pnpm install              # Install dependencies
pnpm dev                  # Start dev server (localhost:3000)
pnpm build                # Production build
pnpm lint                 # ESLint
pnpm type-check           # tsc --noEmit

# Tests
pnpm test:run             # Vitest (single run)
pnpm e2e                  # Playwright E2E tests

# Regenerate API types after backend changes
pnpm gen:api
```

### CLI

```bash
cd cli
pnpm install              # Install dependencies
pnpm build                # Build CLI
pnpm dev                  # Run CLI in dev mode

# Usage
pixel auth login          # Login to platform
pixel generate image -p "description"  # Generate image
pixel tasks list          # List tasks
```

### Docker

```bash
docker-compose up -d      # Start all services (backend, frontend, redis, postgres)
docker-compose down        # Stop services
```

## Architecture

### Backend Module Pattern

All backend code follows NestJS conventions: **Module** → **Controller** → **Service** → **Repository (Prisma)**

Key modules:
- `auth` — JWT authentication, user management
- `projects` — Project CRUD, episodes, storyboards
- `generations` — AI image/video/audio/music generation
- `tasks` — Async task management with BullMQ
- `providers` — Multi-provider AI model registry
- `storage` — File upload/download (OSS, local)
- `health` — Health checks, metrics (Prometheus)

### AI Provider System

Providers are registered via JSON config files in `backend/src/config/services/`. Model IDs use composite format: `provider/model_key` (e.g., `dashscope/qwen-image`).

Provider types: dashscope, volcengine, kling, minimax, modelscope, midjourney, openai, google.

### Frontend Architecture

- **App Router** (`src/app/`): Pages organized by feature — admin, canvas, login, register, etc.
- **State**: Zustand stores in `src/store/`
- **API Client**: Auto-generated from OpenAPI spec into `src/lib/api/`
- **Canvas**: React Flow based infinite canvas (`src/components/canvas/`)
- **UI Components**: Radix UI primitives in `src/components/ui/`, styled with Tailwind

### Database

- **ORM**: Prisma with PostgreSQL
- **Migrations**: `pnpm prisma:migrate`
- **Cache**: Redis (required for BullMQ task queues)

## Key Conventions

- Backend and Frontend use `pnpm` as package manager
- All generation endpoints return a `task_id`; poll `GET /api/v1/tasks/{task_id}` for results
- Model IDs must use composite format: `provider/model_key` — never pass a separate `provider` parameter
- Codebase has Chinese comments throughout (bilingual)
- The frontend API client has two layers: auto-generated services (`src/lib/api/`) and a hand-written wrapper (`src/lib/api/apiClient.ts`)

## Documentation

- `docs/API.md` — Complete API reference with examples
- `docs/development-guide.md` — Development best practices and guidelines
- `docs/FRONTEND_OPTIMIZATION.md` — Frontend optimization strategies
