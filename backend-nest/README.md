# Backend (NestJS)

**Status**: Phase 0 prototype — see `.qoder/specs/Node.js_Migration_Plan_v2.md`

Node.js / NestJS reimplementation of the Python/FastAPI backend at `../backend`.
The two backends share the same PostgreSQL database and same API contract;
the Python backend is the source of truth for now, and this NestJS version
gates migration behind a `prisma db pull` + `openapi.json` 1:1 contract.

## Quick start

```bash
# Install dependencies
pnpm install

# Copy env template
cp .env.example .env
# Edit DATABASE_URL, JWT_SECRET, etc.

# Generate Prisma client
pnpm prisma:generate

# Run dev server (port 8001 — Python backend uses 8000)
pnpm start:dev

# Verify
curl http://localhost:8001/health
curl http://localhost:8001/openapi.json
```

## Endpoints (Phase 0)

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Basic liveness |
| GET | `/health/live` | K8s liveness probe |
| GET | `/openapi.json` | Auto-generated spec |
| GET | `/docs` | Swagger UI |

All other endpoints from the Python backend are **not** yet implemented.

## Project layout

```
backend-nest/
├── prisma/
│   └── schema.prisma        # db pull target — not hand-edited after pull
├── src/
│   ├── main.ts              # bootstrap + global filters/interceptors
│   ├── app.module.ts
│   ├── common/
│   │   ├── dto/             # ResponseModel + meta
│   │   ├── filters/         # global exception filter (envelope errors)
│   │   └── interceptors/    # response interceptor (envelope success)
│   └── modules/
│       └── health/          # Phase 0 only
└── test/
```

## API contract rules

The global `ResponseInterceptor` wraps every successful response in:

```json
{
  "code": "0000",
  "message": "success",
  "data": { ... },
  "meta": { "request_id": "uuid", "timestamp": "ISO", "api_version": "v1" }
}
```

Errors go through `AllExceptionsFilter` and follow the same envelope
(with `code` mapped to `4xxx` for 4xx and `5xxx` for 5xx).
