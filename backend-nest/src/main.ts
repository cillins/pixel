import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Request, Response } from 'express';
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

  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn', 'debug'],
  });

  // Global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: false,
    }),
  );

  // Global interceptor — wraps all responses in ResponseModel envelope
  app.useGlobalInterceptors(new ResponseInterceptor());

  // Global exception filter — wraps errors in same envelope
  app.useGlobalFilters(new AllExceptionsFilter());

  // NOTE: URI versioning is intentionally NOT enabled in Phase 0 to match
  // the Python backend's root-mounted /health, /metrics, /openapi.json.
  // Phase 1 will add app.setGlobalPrefix('api') + versioning when CRUD
  // modules register under /api/v1/*.

  // OpenAPI / Swagger — matches Python FastAPI at /openapi.json, /docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Pixel API')
    .setDescription('Pixel — AI comic/video creation platform API (Node.js / NestJS)')
    .setVersion('0.1.0')
    .addTag('health', 'Health check and system status')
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
