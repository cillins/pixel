/**
 * Assets service — business logic for asset CRUD.
 * Mirrors Python `project_service.py` asset methods.
 *
 * Key patterns:
 *   - Dedup check on create: skip if same `id` or `name + type` exists
 *   - Union type: sub-type fields go into `extra_data` JSON column
 *   - Soft-delete: sets `deleted_at` timestamp
 *   - LLM deduplicate: delegates to ScriptAnalysisPipeline
 */
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { AssetsRepository, AssetRow } from './assets.repository';
import {
  AssetType,
  CreateAssetDto,
  extractExtraData,
  mergeExtraData,
  UpdateAssetDto,
  ListAssetsQueryDto,
  DeduplicateAssetsDto,
} from './dto/asset.dto';

@Injectable()
export class AssetsService {
  private readonly logger = new Logger(AssetsService.name);

  constructor(private readonly repo: AssetsRepository) {}

  // ── List ──────────────────────────────────────────────────────

  async list(projectId: string, query: ListAssetsQueryDto) {
    const [items, total] = await Promise.all([
      this.repo.list({
        projectId,
        assetType: query.asset_type,
        searchQuery: query.search_query,
        limit: query.limit,
        offset: query.offset,
      }),
      this.repo.count({
        projectId,
        assetType: query.asset_type,
        searchQuery: query.search_query,
      }),
    ]);
    return {
      items: items.map((a) => this.toResponse(a)),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  // ── Create (single) ──────────────────────────────────────────

  async addAsset(projectId: string, dto: CreateAssetDto) {
    const id = dto.id ?? randomUUID();
    const extra = extractExtraData(dto.type, dto as Record<string, unknown>);

    // Dedup check: skip if same name + type already exists
    const existing = await this.repo.findByNameAndType(projectId, dto.name, dto.type);
    if (existing) {
      return this.toResponse(existing);
    }

    const created = await this.repo.create({
      id,
      projectId,
      type: dto.type,
      name: dto.name,
      desc: dto.desc,
      tags: dto.tags as Prisma.InputJsonValue,
      imageUrl: dto.image_url ?? null,
      imageUrls: (dto.image_urls ?? null) as Prisma.InputJsonValue,
      videoUrls: (dto.video_urls ?? null) as Prisma.InputJsonValue,
      imagePrompt: dto.image_prompt ?? null,
      extraData: extra as Prisma.InputJsonValue,
    });
    return this.toResponse(created);
  }

  // ── Batch create ─────────────────────────────────────────────

  async batchAddAssets(projectId: string, dtos: CreateAssetDto[]) {
    const created: Record<string, unknown>[] = [];
    const skipped: string[] = [];

    for (const dto of dtos) {
      // Dedup check
      const existing = await this.repo.findByNameAndType(projectId, dto.name, dto.type);
      if (existing) {
        skipped.push(dto.name);
        continue;
      }

      const extra = extractExtraData(dto.type, dto as Record<string, unknown>);
      const row = await this.repo.create({
        id: dto.id ?? randomUUID(),
        projectId,
        type: dto.type,
        name: dto.name,
        desc: dto.desc,
        tags: dto.tags as Prisma.InputJsonValue,
        imageUrl: dto.image_url ?? null,
        imageUrls: (dto.image_urls ?? null) as Prisma.InputJsonValue,
        videoUrls: (dto.video_urls ?? null) as Prisma.InputJsonValue,
        imagePrompt: dto.image_prompt ?? null,
        extraData: extra as Prisma.InputJsonValue,
      });
      created.push(this.toResponse(row));
    }

    return { created, skipped, total: dtos.length };
  }

  // ── Update ───────────────────────────────────────────────────

  async updateAsset(projectId: string, assetId: string, dto: UpdateAssetDto) {
    const existing = await this.repo.findById(assetId, projectId);
    if (!existing) {
      throw new NotFoundException({ code: '4040', message: 'Asset not found' });
    }

    const data: Prisma.assetsUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.desc !== undefined) data.desc = dto.desc;
    if (dto.tags !== undefined) data.tags = dto.tags as Prisma.InputJsonValue;
    if (dto.image_url !== undefined) data.image_url = dto.image_url;
    if (dto.image_urls !== undefined) data.image_urls = dto.image_urls as Prisma.InputJsonValue;
    if (dto.video_urls !== undefined) data.video_urls = dto.video_urls as Prisma.InputJsonValue;
    if (dto.image_prompt !== undefined) data.image_prompt = dto.image_prompt;
    if (dto.generations !== undefined) data.generations = dto.generations as Prisma.InputJsonValue;

    // Merge sub-type fields into extra_data
    const currentExtra = (existing.extra_data as Record<string, unknown>) ?? {};
    const extraKeys = [
      'age', 'gender', 'role', 'emotion', 'appearance',
      'location', 'time_of_day', 'environment_type', 'weather', 'atmosphere',
      'usage', 'duration',
    ] as const;
    let extraChanged = false;
    for (const k of extraKeys) {
      const v = (dto as Record<string, unknown>)[k];
      if (v !== undefined) {
        if (v === null) {
          delete currentExtra[k];
        } else {
          currentExtra[k] = v;
        }
        extraChanged = true;
      }
    }
    if (extraChanged) {
      data.extra_data = (Object.keys(currentExtra).length > 0 ? currentExtra : null) as Prisma.InputJsonValue;
    }

    const updated = await this.repo.update(assetId, data);
    return this.toResponse(updated);
  }

  // ── Delete ───────────────────────────────────────────────────

  async deleteAsset(projectId: string, assetId: string) {
    const existing = await this.repo.findById(assetId, projectId);
    if (!existing) {
      throw new NotFoundException({ code: '4040', message: 'Asset not found' });
    }
    await this.repo.softDelete(assetId);
    return { id: assetId, deleted: true };
  }

  // ── Deduplicate (LLM-driven) ─────────────────────────────────

  async deduplicateAssets(projectId: string, dto: DeduplicateAssetsDto) {
    // Import here to avoid circular dependency at module level
    const { ScriptAnalysisPipeline } = await import(
      '../generations/script/script-pipeline.service'
    );
    const { LlmChatService } = await import('../generations/llm/llm-chat.service');

    const llm = new LlmChatService();
    const pipeline = new ScriptAnalysisPipeline(llm);

    // Fetch assets of the given type
    const assets = await this.repo.list({
      projectId,
      assetType: dto.asset_type,
      limit: 500,
      offset: 0,
    });

    if (assets.length < 2) {
      return { merged: 0, idMapping: {}, assets: assets.map((a) => this.toResponse(a)) };
    }

    // Build asset records for the LLM deduplicator
    const assetRecords = assets.map((a) => ({
      id: a.id,
      name: a.name,
      desc: a.desc,
      type: a.type,
      ...(a.extra_data ? (a.extra_data as Record<string, unknown>) : {}),
    }));

    const result = await pipeline.runDeduplication(assetRecords, dto.asset_type, dto.language);
    const idMapping = result.idMapping as Record<string, string>;

    // Soft-delete merged (duplicate) assets
    const removedIds = new Set<string>();
    for (const [oldId, newId] of Object.entries(idMapping)) {
      if (oldId !== newId) {
        removedIds.add(oldId);
      }
    }

    for (const id of removedIds) {
      await this.repo.softDelete(id);
    }

    // Update storyboard references
    if (removedIds.size > 0) {
      await this.updateStoryboardRefs(projectId, idMapping, dto.asset_type);
    }

    // Return remaining assets
    const remaining = await this.repo.list({
      projectId,
      assetType: dto.asset_type,
      limit: 500,
      offset: 0,
    });

    return {
      merged: removedIds.size,
      idMapping,
      assets: remaining.map((a) => this.toResponse(a)),
    };
  }

  // ── Helpers ──────────────────────────────────────────────────

  /** Convert a Prisma row to a response object (flattening extra_data). */
  toResponse(row: AssetRow): Record<string, unknown> {
    const base: Record<string, unknown> = {
      id: row.id,
      type: row.type,
      name: row.name,
      desc: row.desc,
      tags: (row.tags as string[]) ?? [],
      image_url: row.image_url,
      image_urls: (row.image_urls as string[]) ?? null,
      video_urls: (row.video_urls as string[]) ?? null,
      image_prompt: row.image_prompt,
      generations: (row.generations as Record<string, unknown>[]) ?? [],
    };
    return mergeExtraData(base, row.extra_data as Record<string, unknown> | null);
  }

  /** Remap storyboard references after deduplication. */
  private async updateStoryboardRefs(
    projectId: string,
    idMapping: Record<string, string>,
    assetType: string,
  ) {
    const storyboards = await this.repo.getProjectStoryboards(projectId);

    for (const sb of storyboards) {
      const updates: Prisma.storyboardsUpdateInput = {};

      if (assetType === 'scene' && sb.scene_id && idMapping[sb.scene_id]) {
        updates.scene_id = idMapping[sb.scene_id];
      }

      if (assetType === 'character' && sb.character_ids) {
        const ids = sb.character_ids as string[];
        const remapped = ids.map((id) => idMapping[id] ?? id);
        if (remapped.some((id, i) => id !== ids[i])) {
          updates.character_ids = [...new Set(remapped)] as Prisma.InputJsonValue;
        }
      }

      if (assetType === 'prop' && sb.prop_ids) {
        const ids = sb.prop_ids as string[];
        const remapped = ids.map((id) => idMapping[id] ?? id);
        if (remapped.some((id, i) => id !== ids[i])) {
          updates.prop_ids = [...new Set(remapped)] as Prisma.InputJsonValue;
        }
      }

      if (sb.asset_refs && Array.isArray(sb.asset_refs)) {
        const refs = sb.asset_refs as Array<Record<string, unknown>>;
        let changed = false;
        const remappedRefs = refs.map((ref) => {
          const rawId = ref.asset_id ?? ref.assetId ?? ref.id;
          if (typeof rawId !== 'string' || !idMapping[rawId]) return ref;
          changed = true;
          return {
            ...ref,
            asset_id: idMapping[rawId],
          };
        });
        if (changed) {
          updates.asset_refs = remappedRefs as Prisma.InputJsonValue;
        }
      }

      if (Object.keys(updates).length > 0) {
        await this.repo.updateStoryboard(sb.id, updates);
      }
    }
  }
}
