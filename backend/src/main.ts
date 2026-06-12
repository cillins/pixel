import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { initSentry } from './observability/sentry';
import { initTelemetry, shutdownTelemetry } from './observability/telemetry';

// Sentry + OpenTelemetry MUST be initialised before NestFactory.create()
// so the auto-instrumentations can patch http/express/nest modules
// before they are required.
initTelemetry();
initSentry();

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['log', 'error', 'warn', 'debug'],
  });

  // Cookie parser — must be before any middleware that reads req.cookies
  app.use(cookieParser());

  // Security headers via Helmet. Disabled when HELMET_ENABLED=false.
  if (process.env.HELMET_ENABLED !== 'false') {
    app.use(helmet({
      // Allow inline scripts for Swagger UI
      contentSecurityPolicy: false,
      // Allow cross-origin images from storage URLs
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }));
  }

  // CORS — allow frontend to call the API. Origins from CORS_ALLOWED_ORIGINS.
  const corsOrigins = process.env.CORS_ALLOWED_ORIGINS
    ? process.env.CORS_ALLOWED_ORIGINS.split(',').map((o) => o.trim())
    : ['http://localhost:3000'];
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    maxAge: 86400,
  });

  // Serve local-storage artifacts. Path matches `LOCAL_STORAGE_URL_PREFIX`
  // (default /files). The provider /files mount sits OUTSIDE the global
  // /api prefix so URLs returned by the storage service resolve directly.
  const localDir = process.env.LOCAL_STORAGE_DIR ?? './uploads';
  app.useStaticAssets(localDir, { prefix: '/files/' });

  // Global prefix 'api' so /api/v1/projects/* works alongside root-mounted
  // /health, /metrics, /openapi.json (which Python exposes at root).
  // excludeRoutes preserves the operational endpoints that the frontend
  // healthcheck + Prometheus scraper + codegen workflow depend on.
  // Python FastAPI uses literal /api/v1 in the path (no NestJS-style
  // versioning metadata), so the controllers themselves carry the 'v1'
  // segment and we don't enable VersioningType.URI here.
  app.setGlobalPrefix('api', {
    exclude: ['health', 'health/(.*)', 'metrics', 'metrics/(.*)', 'debug/(.*)', 'files/(.*)'],
  });

  // Global pipes — do NOT whitelist. All validation lives in the per-param
  // ZodValidationPipe; the global pipe only does type coercion (transform).
  // Setting whitelist:true here would strip any field not decorated on the
  // DTO class, and createZodDto classes don't carry class-validator
  // metadata, so even required fields like `name` would be removed before
  // the handler sees them.
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: false,
      forbidNonWhitelisted: false,
    }),
  );

  // Global interceptor — wraps all responses in ResponseModel envelope
  app.useGlobalInterceptors(new ResponseInterceptor());

  // Global exception filter — wraps errors in same envelope
  app.useGlobalFilters(new AllExceptionsFilter());

  // Global guards are registered via APP_GUARD providers in AppModule so
  // Nest's DI container resolves JwtAuthGuard's JwtService and RolesGuard's
  // Reflector automatically. Routes opt out with @Public().

  // OpenAPI / Swagger — matches Python FastAPI at /openapi.json, /docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Pixel API')
    .setDescription('Pixel — AI comic/video creation platform API (Node.js / NestJS)')
    .setVersion('0.1.0')
    .addTag('health', 'Health check and system status')
    .addTag('projects', 'Project CRUD + list/pagination')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);

  // Serve spec at the standard FastAPI /openapi.json path so the frontend
  // `pnpm gen:api` workflow works unchanged. The default NestJS path is
  // /docs-json; we additionally expose /openapi.json for compatibility.
  SwaggerModule.setup('docs', app, document);
  const httpAdapter = app.getHttpAdapter().getInstance();
  httpAdapter.get('/openapi.json', (_req: Request, res: Response) => {
    res.json(document);
  });

  const port = Number(process.env.PORT ?? 8001);
  await app.listen(port, '0.0.0.0');
  logger.log(`✓ Pixel NestJS API listening on http://localhost:${port}`);
  logger.log(`✓ Swagger UI:  http://localhost:${port}/docs`);
  logger.log(`✓ OpenAPI:     http://localhost:${port}/openapi.json`);
  logger.log(`✓ Metrics:     http://localhost:${port}/metrics`);

  // Graceful shutdown — flush OTel spans before the process exits
  app.enableShutdownHooks();
  process.on('SIGTERM', () => {
    void shutdownTelemetry();
  });
}

bootstrap();
