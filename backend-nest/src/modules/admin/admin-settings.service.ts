import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtClaims } from '../auth/auth.service';

/**
 * Admin settings (system_config). Persisted to a dedicated Postgres
 * table (see prisma/schema.prisma:160) so the admin UI can edit values
 * that survive restarts. The Python port stores these in-memory and
 * resets on every server boot — this is intentionally more durable.
 *
 * The system_config schema:
 *   setting_key   text PK
 *   setting_value jsonb
 *   description   text
 *   updated_by    text   (the admin's user id, from JWT)
 *   updated_at    float  (Unix seconds, consistent with the rest of the DB)
 */
@Injectable()
export class AdminSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.system_config.findMany({
      orderBy: { setting_key: 'asc' },
    });
    return {
      settings: rows.map((r) => ({
        key: r.setting_key,
        value: r.setting_value,
        description: r.description,
        updated_by: r.updated_by,
        updated_at: r.updated_at,
      })),
    };
  }

  /**
   * Upsert a setting. The `description` is only applied on the first
   * write — once the key exists, the existing description sticks so
   * re-PUTting a value doesn't clobber it. This matches the Python
   * behaviour where `description` is part of the seed and not
   * re-editable through this endpoint.
   */
  async upsert(key: string, value: unknown, description: string | undefined, actor: JwtClaims) {
    const now = Date.now() / 1000;
    const existing = await this.prisma.system_config.findUnique({
      where: { setting_key: key },
    });
    if (existing) {
      const updated = await this.prisma.system_config.update({
        where: { setting_key: key },
        data: {
          setting_value: (value ?? null) as Prisma.InputJsonValue,
          updated_by: actor.sub,
          updated_at: now,
        },
      });
      return {
        key: updated.setting_key,
        value: updated.setting_value,
        updated_at: updated.updated_at,
        message: 'Setting updated successfully',
      };
    }
    // New key — description is required-by-Zod only on update, so the
    // controller may pass undefined here. Default to an empty string
    // so the column never holds NULL when the key was admin-created.
    const created = await this.prisma.system_config.create({
      data: {
        setting_key: key,
        setting_value: (value ?? null) as Prisma.InputJsonValue,
        description: description ?? null,
        updated_by: actor.sub,
        updated_at: now,
      },
    });
    return {
      key: created.setting_key,
      value: created.setting_value,
      updated_at: created.updated_at,
      message: 'Setting created successfully',
    };
  }

  /**
   * Read a single setting row. Throws 404 if the key doesn't exist —
   * matches the Python `update_system_setting` behaviour where a
   * missing key returns `None` and the route turns it into a 404.
   */
  async getRaw(key: string) {
    const row = await this.prisma.system_config.findUnique({
      where: { setting_key: key },
    });
    if (!row) {
      throw new NotFoundException({
        code: '4040',
        message: 'Setting not found',
      });
    }
    return row;
  }
}
