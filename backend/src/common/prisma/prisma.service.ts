import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Shared Prisma client — single connection pool for the entire application.
 *
 * Registered as a global provider via `PrismaModule` so every repository /
 * service can inject it without explicit module imports.
 *
 * Lifecycle:
 *   - `onModuleInit`   → eagerly connects to the database so connection
 *                        errors surface during bootstrap rather than on the
 *                        first query.
 *   - `onModuleDestroy` → disconnects the pool during graceful shutdown
 *                        (NestJS shutdown hooks must be enabled in main.ts).
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.log('PrismaClient connected');
    } catch (err) {
      this.logger.error(
        `PrismaClient failed to connect: ${(err as Error).message}`,
      );
      throw err;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('PrismaClient disconnected');
  }
}
