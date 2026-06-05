import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { JwtClaims } from '../auth/auth.service';

export interface AuditEntry {
  action: string;
  resourceType?: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  actor: JwtClaims;
  ip?: string;
  userAgent?: string;
}

/**
 * Writes a row to the existing `audit_logs` table (schema.prisma:36). Called
 * from admin mutation handlers — explicit invocations keep the audit surface
 * obvious and let the controller decide what counts as auditable.
 */
@Injectable()
export class AdminAuditService {
  private readonly prisma = new PrismaClient();

  async log(entry: AuditEntry): Promise<void> {
    const now = Date.now() / 1000;
    await this.prisma.audit_logs.create({
      data: {
        id: `audit-${crypto.randomUUID()}`,
        user_id: entry.actor.sub,
        username: entry.actor.username,
        action: entry.action,
        resource_type: entry.resourceType ?? null,
        resource_id: entry.resourceId ?? null,
        ip_address: entry.ip ?? null,
        user_agent: entry.userAgent ?? null,
        details: (entry.details ?? null) as Prisma.InputJsonValue,
        created_at: now,
      },
    });
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
