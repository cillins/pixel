import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Global Prisma module — exports `PrismaService` so every other module can
 * inject it without adding `PrismaModule` to their own `imports` array.
 *
 * This guarantees a single `PrismaClient` instance (one connection pool)
 * across the entire application.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
