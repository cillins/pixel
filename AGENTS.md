# AGENTS.md

This file provides guidance to the AI agent when working with code in this repository.

## Architecture

**Monorepo** with NestJS backend, Next.js frontend, and CLI tool:
- `backend-nest/` — NestJS (TypeScript), Prisma, BullMQ, port **8001**
- `frontend/` — Next.js 15 (App Router), React 19, Tailwind, port 3000
- `cli/` — CLI tool for automation and Agent integration

## Package Managers

- **Backend**: `pnpm` (not npm/yarn)
- **Frontend**: `pnpm` (not npm/yarn)
- **CLI**: `pnpm` (not npm/yarn)

## Common Commands

### Backend (NestJS)
```bash
cd backend-nest
pnpm install                               # Install dependencies
pnpm start:dev                             # Dev server (port 8001)
pnpm test                                  # Tests (Jest)
pnpm lint                                  # Lint (ESLint)
npx tsc --noEmit                           # Type check
pnpm prisma:generate                       # Required after schema changes
```

### Frontend
```bash
cd frontend
pnpm install
pnpm dev                                   # Dev server (localhost:3000)
pnpm test:run                              # Tests (Vitest, not Jest)
pnpm lint
pnpm type-check
pnpm gen:api                               # Regenerate API types
pnpm e2e                                   # E2E tests (Playwright)
```

### CLI
```bash
cd cli
pnpm install                               # Install dependencies
pnpm build                                 # Build CLI
pnpm dev                                   # Run CLI in dev mode

# Usage
pixel auth login                           # Login to platform
pixel generate image -p "description"      # Generate image
pixel tasks list                           # List tasks
pixel projects list                        # List projects
pixel providers models                     # List available models
```

### Docker
```bash
docker-compose up -d      # All services (backend-nest, frontend, redis, postgres)
```

## Key Gotchas

- **Prisma client must be regenerated** (`pnpm prisma:generate`) after any schema change
- **Redis**: required for NestJS (BullMQ task queues)
- **Database**: NestJS requires PostgreSQL
- **Frontend API client** has two layers: auto-generated (`src/lib/api/`) and hand-written wrapper (`src/lib/api/apiClient.ts`) — don't hand-edit generated files
- **Model IDs** use composite format `provider/model_key` (e.g., `dashscope/qwen-image`) — never pass separate `provider` parameter
- **Codebase has Chinese comments** throughout (bilingual) — this is intentional

## Testing

- **Backend**: Jest via `pnpm test`
- **Frontend**: Vitest via `pnpm test:run`, Playwright via `pnpm e2e`
- **CI** uses `pnpm install --frozen-lockfile`

## Code Quality

- **Backend**: `pnpm lint` (ESLint with auto-fix), `npx tsc --noEmit` (type check)
- **Frontend**: `pnpm lint` (ESLint), `pnpm type-check` (tsc)
- **CLI**: `pnpm build` (TypeScript compilation)
