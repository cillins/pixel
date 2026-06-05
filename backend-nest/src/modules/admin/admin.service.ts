import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { UsersRepository } from '../auth/auth.repository';

/**
 * Orchestrates admin-only queries that span users + projects + counts.
 * Kept thin — repository methods do the SQL, this layer wires them together.
 */
@Injectable()
export class AdminService {
  private readonly prisma = new PrismaClient();

  constructor(private readonly users: UsersRepository) {}

  // ===== users =====

  async listUsers(args: {
    page: number;
    pageSize: number;
    isActive?: boolean;
    isSuperuser?: boolean;
    search?: string;
  }) {
    const where: Prisma.usersWhereInput = {};
    if (args.isActive !== undefined) where.is_active = args.isActive;
    if (args.isSuperuser !== undefined) where.is_superuser = args.isSuperuser;
    if (args.search) {
      where.OR = [
        { username: { contains: args.search, mode: 'insensitive' } },
        { email: { contains: args.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.users.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (args.page - 1) * args.pageSize,
        take: args.pageSize,
      }),
      this.prisma.users.count({ where }),
    ]);
    return { items, total };
  }

  async getUserById(id: string) {
    const user = await this.users.findById(id);
    if (!user) {
      throw new NotFoundException({
        code: '4040',
        message: 'User not found',
      });
    }
    return user;
  }

  // ===== projects =====

  async listAllProjects(args: {
    page: number;
    pageSize: number;
    status?: string;
    type?: string;
    search?: string;
  }) {
    const where: Prisma.projectsWhereInput = {};
    if (args.status) where.status = args.status;
    if (args.type) where.type = args.type;
    if (args.search) {
      where.OR = [
        { name: { contains: args.search, mode: 'insensitive' } },
        { description: { contains: args.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.projects.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (args.page - 1) * args.pageSize,
        take: args.pageSize,
        include: { users: { select: { username: true, email: true } } },
      }),
      this.prisma.projects.count({ where }),
    ]);
    return { items, total };
  }

  async getProjectDetail(id: string) {
    const project = await this.prisma.projects.findUnique({
      where: { id },
      include: { users: { select: { username: true, email: true } } },
    });
    if (!project) {
      throw new NotFoundException({
        code: '4040',
        message: 'Project not found',
      });
    }
    const [assets_count, episodes_count, storyboards_count] = await Promise.all(
      [
        this.prisma.assets.count({ where: { project_id: id, deleted_at: null } }),
        this.prisma.episodes.count({ where: { project_id: id, deleted_at: null } }),
        this.prisma.storyboards.count({ where: { project_id: id, deleted_at: null } }),
      ],
    );
    return { project, assets_count, episodes_count, storyboards_count };
  }

  // ===== dashboard =====

  async getDashboardStats() {
    const [totalUsers, activeUsers, superuserCount, totalProjects, projectsByStatus] =
      await Promise.all([
        this.prisma.users.count(),
        this.prisma.users.count({ where: { is_active: true } }),
        this.prisma.users.count({ where: { is_superuser: true } }),
        this.prisma.projects.count(),
        this.prisma.projects.groupBy({
          by: ['status'],
          _count: { _all: true },
        }),
      ]);
    const by_status: Record<string, number> = {};
    for (const row of projectsByStatus) {
      by_status[row.status] = row._count._all;
    }
    return {
      users: { total: totalUsers, active: activeUsers, superuser: superuserCount },
      projects: { total: totalProjects, by_status },
    };
  }

  async getRecentActivity(limit: number) {
    const [recentUsers, recentProjects] = await Promise.all([
      this.prisma.users.findMany({
        orderBy: { created_at: 'desc' },
        take: limit,
        select: { id: true, username: true, created_at: true },
      }),
      this.prisma.projects.findMany({
        orderBy: { created_at: 'desc' },
        take: limit,
        select: { id: true, name: true, created_at: true },
      }),
    ]);
    const merged = [
      ...recentUsers.map((u) => ({
        kind: 'user' as const,
        id: u.id,
        label: u.username,
        at: u.created_at,
      })),
      ...recentProjects.map((p) => ({
        kind: 'project' as const,
        id: p.id,
        label: p.name,
        at: p.created_at,
      })),
    ];
    merged.sort((a, b) => b.at - a.at);
    return merged.slice(0, limit);
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
