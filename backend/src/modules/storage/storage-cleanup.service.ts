import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { StorageService } from './storage.service';
import { PrismaService } from '../../common/prisma/prisma.service';

/**
 * Storage cleanup service — runs periodic tasks to clean up orphaned files.
 *
 * Scheduled tasks:
 *   - Daily at 3:00 AM: Clean up files with ref_count = 0 or deleted_at > 30 days
 *
 * Can also be triggered manually via the admin API.
 */
@Injectable()
export class StorageCleanupService {
  private readonly logger = new Logger(StorageCleanupService.name);

  constructor(
    private readonly storage: StorageService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Run daily at 3:00 AM to clean up orphaned files
   */
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async handleCleanup() {
    this.logger.log('Starting scheduled storage cleanup...');
    await this.runCleanup();
  }

  /**
   * Manual trigger for cleanup (exposed via admin API)
   */
  async runCleanup(): Promise<{
    deleted: number;
    errors: number;
    message: string;
  }> {
    try {
      const result = await this.storage.cleanupOrphaned();
      this.logger.log(
        `Storage cleanup completed: ${result.deleted} files deleted, ${result.errors} errors`,
      );
      return {
        ...result,
        message: `Cleanup completed: ${result.deleted} files deleted, ${result.errors} errors`,
      };
    } catch (err) {
      this.logger.error(`Storage cleanup failed: ${(err as Error).message}`);
      return {
        deleted: 0,
        errors: 1,
        message: `Cleanup failed: ${(err as Error).message}`,
      };
    }
  }

  /**
   * Get cleanup statistics (for admin dashboard)
   */
  async getCleanupStats(): Promise<{
    totalFiles: number;
    orphanedFiles: number;
    deletedFiles: number;
    estimatedCleanupSize: bigint;
  }> {
    const thirtyDaysAgo = Date.now() / 1000 - 30 * 24 * 60 * 60;

    const [totalFiles, orphanedCount, deletedCount, orphanedSize] = await Promise.all([
      this.prisma.file_assets.count({ where: { deleted_at: null } }),
      this.prisma.file_assets.count({ where: { ref_count: 0, deleted_at: null } }),
      this.prisma.file_assets.count({
        where: { deleted_at: { lt: thirtyDaysAgo, not: null } },
      }),
      this.prisma.file_assets.aggregate({
        where: {
          OR: [
            { ref_count: 0 },
            { deleted_at: { lt: thirtyDaysAgo, not: null } },
          ],
        },
        _sum: { size_bytes: true },
      }),
    ]);

    return {
      totalFiles,
      orphanedFiles: orphanedCount,
      deletedFiles: deletedCount,
      estimatedCleanupSize: orphanedSize._sum.size_bytes ?? BigInt(0),
    };
  }
}
