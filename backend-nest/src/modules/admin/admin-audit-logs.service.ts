import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Read-side service for the admin audit-logs API.
 *
 * The write side lives in `admin-audit.service.ts` — this service is
 * the read/list/export counterpart, mirroring
 * `backend/src/api/audit_logs.py` and the lower half of
 * `backend/src/services/audit_log_service.py`.
 *
 * Indexes (see `prisma/schema.prisma:36`): `ix_audit_logs_user_id`,
 * `ix_audit_logs_action`, `ix_audit_logs_resource_type` — all the
 * equality-filter columns are covered.
 *
 * CSV export is capped at 10 000 rows — same as the Python service
 * (`audit_log_service.py:201`). The cap is intentional: a million-row
 * CSV would crash the browser / lock up the request.
 */
@Injectable()
export class AdminAuditLogsService {
  private readonly prisma = new PrismaClient();

  async list(args: {
    page: number;
    pageSize: number;
    userId?: string;
    action?: string;
    resourceType?: string;
    resourceId?: string;
    startDate?: string;
    endDate?: string;
    sortBy?: 'created_at' | 'action' | 'username';
    sortOrder?: 'asc' | 'desc';
  }) {
    const where = this.buildWhere(args);
    const orderBy = this.buildOrderBy(args.sortBy ?? 'created_at', args.sortOrder ?? 'desc');
    const [items, total] = await Promise.all([
      this.prisma.audit_logs.findMany({
        where,
        orderBy,
        skip: (args.page - 1) * args.pageSize,
        take: args.pageSize,
      }),
      this.prisma.audit_logs.count({ where }),
    ]);
    return { items, total };
  }

  async getById(id: string) {
    const row = await this.prisma.audit_logs.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException({
        code: '4040',
        message: 'Audit log not found',
      });
    }
    return row;
  }

  /**
   * Build a CSV string from the filtered rows. Mirrors
   * `audit_log_service.export_logs` field-for-field. Caller is
   * responsible for choosing a sensible filename.
   */
  async exportCsv(args: {
    userId?: string;
    action?: string;
    resourceType?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<string> {
    const where = this.buildWhere(args);
    const rows = await this.prisma.audit_logs.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 10_000,
    });
    const lines: string[] = [];
    lines.push(
      [
        'ID',
        'User ID',
        'Username',
        'Action',
        'Resource Type',
        'Resource ID',
        'IP Address',
        'Details',
        'Created At',
      ].join(','),
    );
    for (const r of rows) {
      lines.push(
        [
          this.csvCell(r.id),
          this.csvCell(r.user_id ?? ''),
          this.csvCell(r.username ?? ''),
          this.csvCell(r.action),
          this.csvCell(r.resource_type ?? ''),
          this.csvCell(r.resource_id ?? ''),
          this.csvCell(r.ip_address ?? ''),
          this.csvCell(r.details ? JSON.stringify(r.details) : ''),
          this.csvCell(this.toIso(r.created_at)),
        ].join(','),
      );
    }
    return lines.join('\n');
  }

  // ===== helpers =====

  private buildWhere(args: {
    userId?: string;
    action?: string;
    resourceType?: string;
    resourceId?: string;
    startDate?: string;
    endDate?: string;
  }): Prisma.audit_logsWhereInput {
    const where: Prisma.audit_logsWhereInput = {};
    if (args.userId) where.user_id = args.userId;
    if (args.action) where.action = { contains: args.action };
    if (args.resourceType) where.resource_type = args.resourceType;
    if (args.resourceId) where.resource_id = args.resourceId;
    if (args.startDate) {
      const ts = this.parseDate(args.startDate);
      if (ts != null) where.created_at = { ...(where.created_at as object), gte: ts };
    }
    if (args.endDate) {
      const ts = this.parseDate(args.endDate);
      if (ts != null) where.created_at = { ...(where.created_at as object), lte: ts };
    }
    return where;
  }

  private buildOrderBy(
    sortBy: 'created_at' | 'action' | 'username',
    sortOrder: 'asc' | 'desc',
  ): Prisma.audit_logsOrderByWithRelationInput {
    return { [sortBy]: sortOrder };
  }

  private parseDate(s: string): number | null {
    // Zod's `datetime()` enforces ISO 8601 — Date.parse handles it.
    const ms = Date.parse(s);
    if (Number.isNaN(ms)) return null;
    return ms / 1000;
  }

  private toIso(t: number | Date): string {
    const date = typeof t === 'number' ? new Date(t * 1000) : t;
    return date.toISOString();
  }

  /** RFC 4180-ish: wrap in quotes if it contains `,` `"` or newline. */
  private csvCell(value: string): string {
    if (/[",\n\r]/.test(value)) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
