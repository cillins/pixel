import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ProjectsRepository } from './projects.repository';
import {
  CreateProjectDto,
  ListProjectsQueryDto,
  UpdateProjectDto,
} from './dto/project.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly repo: ProjectsRepository) {}

  async create(dto: CreateProjectDto, userId?: string | null) {
    return this.repo.create({
      name: dto.name,
      description: dto.description,
      type: dto.type ?? 'canvas',
      userId,
      chapters: dto.chapters as Prisma.InputJsonValue | undefined,
      styleParams: dto.style_params as Prisma.InputJsonValue | undefined,
    });
  }

  async getById(id: string, userId?: string | null) {
    const project = await this.repo.findWorkspaceById(id, userId);
    if (!project) {
      throw new NotFoundException({
        code: '4040',
        message: 'Project not found or access denied',
      });
    }
    return project;
  }

  async list(query: ListProjectsQueryDto, userId?: string | null) {
    const sort = parseSort(query.sort);
    const skip = (query.page - 1) * query.page_size;
    const [items, total] = await Promise.all([
      this.repo.list({
        userId,
        skip,
        take: query.page_size,
        status: query.status,
        sort,
      }),
      this.repo.count({ userId, status: query.status }),
    ]);
    return { items, total, page: query.page, page_size: query.page_size };
  }

  async update(id: string, dto: UpdateProjectDto, userId?: string | null) {
    // Existence + ownership check (matches Python's pre-check pattern)
    const existing = await this.repo.findById(id, userId);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Project not found or access denied',
      });
    }
    const data: Prisma.projectsUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.resolution !== undefined) data.resolution = dto.resolution;
    if (dto.ratio !== undefined) data.ratio = dto.ratio;
    if (dto.style_id !== undefined) data.style_id = dto.style_id;
    if (dto.style_params !== undefined)
      data.style_params = dto.style_params as Prisma.InputJsonValue;
    if (dto.chapters !== undefined)
      data.chapters = dto.chapters as Prisma.InputJsonValue;
    return this.repo.update(id, data);
  }

  async softDelete(id: string, userId?: string | null): Promise<void> {
    const existing = await this.repo.findById(id, userId);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Project not found or access denied',
      });
    }
    await this.repo.softDelete(id);
  }
}

function parseSort(sort?: string): { field: string; direction: 'asc' | 'desc' } | undefined {
  if (!sort) return undefined;
  const [field, dir] = sort.split(':');
  if (!field) return undefined;
  const direction: 'asc' | 'desc' = dir === 'asc' ? 'asc' : 'desc';
  // Whitelist sortable fields — prevent Prisma SQL injection through orderBy
  const allowed = new Set(['name', 'created_at', 'updated_at', 'status']);
  if (!allowed.has(field)) return undefined;
  return { field, direction };
}
