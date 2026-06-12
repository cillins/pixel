import { Injectable } from '@nestjs/common';
import { CanvasesRepository } from './canvases.repository';
import { CanvasStateDto } from './dto/canvas.dto';

@Injectable()
export class CanvasesService {
  constructor(private readonly canvases: CanvasesRepository) {}

  async getOrDefault(id: string, projectId?: string, _userId?: string | null) {
    const existing = await this.canvases.findById(id);
    if (existing) {
      return {
        id: existing.id,
        projectId: existing.project_id,
        nodes: (existing.nodes ?? []) as Array<Record<string, unknown>>,
        connections: (existing.connections ?? []) as Array<Record<string, unknown>>,
        groups: (existing.groups ?? []) as Array<Record<string, unknown>>,
        history: (existing.history ?? []) as Array<Record<string, unknown>>,
        history_index: existing.history_index,
        updated_at: existing.updated_at,
      };
    }
    return {
      id,
      projectId: projectId ?? null,
      nodes: [] as Array<Record<string, unknown>>,
      connections: [] as Array<Record<string, unknown>>,
      groups: [] as Array<Record<string, unknown>>,
      history: [] as Array<Record<string, unknown>>,
      history_index: 0,
      updated_at: null as number | null,
    };
  }

  async save(state: CanvasStateDto, _userId?: string | null) {
    await this.canvases.upsert({
      id: state.id,
      projectId: state.projectId,
      nodes: state.nodes as Parameters<
        typeof this.canvases.upsert
      >[0]['nodes'],
      connections: state.connections as Parameters<
        typeof this.canvases.upsert
      >[0]['connections'],
      groups: state.groups as Parameters<
        typeof this.canvases.upsert
      >[0]['groups'],
      history: state.history as Parameters<
        typeof this.canvases.upsert
      >[0]['history'],
      historyIndex: state.history_index,
    });
    return { id: state.id, updated: true };
  }
}
