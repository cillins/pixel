import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class CanvasesRepository {
  private readonly prisma = new PrismaClient();

  async findById(id: string) {
    return this.prisma.canvases.findUnique({ where: { id } });
  }

  async upsert(args: {
    id: string;
    projectId?: string | null;
    nodes?: Prisma.InputJsonValue;
    connections?: Prisma.InputJsonValue;
    groups?: Prisma.InputJsonValue;
    history?: Prisma.InputJsonValue;
    historyIndex?: number;
  }) {
    const now = Date.now() / 1000;
    return this.prisma.canvases.upsert({
      where: { id: args.id },
      create: {
        id: args.id,
        project_id: args.projectId ?? null,
        nodes: (args.nodes ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        connections: (args.connections ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        groups: (args.groups ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        history: (args.history ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        history_index: args.historyIndex ?? 0,
        updated_at: now,
      },
      update: {
        project_id: args.projectId ?? undefined,
        nodes: args.nodes ? (args.nodes as Prisma.InputJsonValue) : undefined,
        connections: args.connections ? (args.connections as Prisma.InputJsonValue) : undefined,
        groups: args.groups ? (args.groups as Prisma.InputJsonValue) : undefined,
        history: args.history ? (args.history as Prisma.InputJsonValue) : undefined,
        history_index: args.historyIndex,
        updated_at: now,
      },
    });
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
