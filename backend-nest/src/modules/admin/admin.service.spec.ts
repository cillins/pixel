import { NotFoundException } from '@nestjs/common';
import { AdminService } from './admin.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { UsersRepository } from '../auth/auth.repository';

// ── Helpers ──────────────────────────────────────────────────────────────

function createMockPrisma(): jest.Mocked<PrismaService> {
  return {
    users: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    projects: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    assets: { count: jest.fn().mockResolvedValue(0) },
    episodes: { count: jest.fn().mockResolvedValue(0) },
    storyboards: { count: jest.fn().mockResolvedValue(0) },
  } as unknown as jest.Mocked<PrismaService>;
}

function createMockUsersRepo(): jest.Mocked<UsersRepository> {
  return {
    findById: jest.fn().mockResolvedValue(null),
  } as unknown as jest.Mocked<UsersRepository>;
}

// ── Tests ────────────────────────────────────────────────────────────────

describe('AdminService', () => {
  let service: AdminService;
  let prisma: jest.Mocked<PrismaService>;
  let usersRepo: jest.Mocked<UsersRepository>;

  beforeEach(() => {
    prisma = createMockPrisma();
    usersRepo = createMockUsersRepo();
    service = new AdminService(prisma, usersRepo);
  });

  // ═══ listUsers ══════════════════════════════════════════════════════════

  describe('listUsers', () => {
    it('returns paginated users', async () => {
      const users = [
        { id: 'u1', username: 'alice', email: 'a@test.com', is_active: true, is_superuser: false },
        { id: 'u2', username: 'bob', email: 'b@test.com', is_active: true, is_superuser: true },
      ];
      (prisma.users.findMany as jest.Mock).mockResolvedValue(users);
      (prisma.users.count as jest.Mock).mockResolvedValue(2);

      const result = await service.listUsers({ page: 1, pageSize: 10 });

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
    });

    it('applies isActive filter', async () => {
      (prisma.users.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.users.count as jest.Mock).mockResolvedValue(0);

      await service.listUsers({ page: 1, pageSize: 10, isActive: true });

      expect(prisma.users.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ is_active: true }) }),
      );
    });

    it('applies isSuperuser filter', async () => {
      (prisma.users.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.users.count as jest.Mock).mockResolvedValue(0);

      await service.listUsers({ page: 1, pageSize: 10, isSuperuser: true });

      expect(prisma.users.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ is_superuser: true }) }),
      );
    });

    it('applies search filter with OR on username and email', async () => {
      (prisma.users.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.users.count as jest.Mock).mockResolvedValue(0);

      await service.listUsers({ page: 1, pageSize: 10, search: 'alice' });

      expect(prisma.users.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { username: { contains: 'alice', mode: 'insensitive' } },
              { email: { contains: 'alice', mode: 'insensitive' } },
            ],
          }),
        }),
      );
    });
  });

  // ═══ getUserById ════════════════════════════════════════════════════════

  describe('getUserById', () => {
    it('returns user when found', async () => {
      usersRepo.findById.mockResolvedValue({ id: 'u1', username: 'alice' } as any);

      const result = await service.getUserById('u1');

      expect(result.id).toBe('u1');
    });

    it('throws NotFoundException when user not found', async () => {
      usersRepo.findById.mockResolvedValue(null);

      await expect(service.getUserById('missing')).rejects.toThrow(NotFoundException);
    });
  });

  // ═══ listAllProjects ════════════════════════════════════════════════════

  describe('listAllProjects', () => {
    it('returns paginated projects with user info', async () => {
      (prisma.projects.findMany as jest.Mock).mockResolvedValue([
        { id: 'p1', name: 'Project A', users: { username: 'alice', email: 'a@test.com' } },
      ]);
      (prisma.projects.count as jest.Mock).mockResolvedValue(1);

      const result = await service.listAllProjects({ page: 1, pageSize: 10 });

      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(prisma.projects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: { users: { select: { username: true, email: true } } },
        }),
      );
    });

    it('applies status and type filters', async () => {
      (prisma.projects.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.projects.count as jest.Mock).mockResolvedValue(0);

      await service.listAllProjects({ page: 1, pageSize: 10, status: 'active', type: 'canvas' });

      expect(prisma.projects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'active', type: 'canvas' }),
        }),
      );
    });

    it('applies search filter', async () => {
      (prisma.projects.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.projects.count as jest.Mock).mockResolvedValue(0);

      await service.listAllProjects({ page: 1, pageSize: 10, search: 'test' });

      expect(prisma.projects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { name: { contains: 'test', mode: 'insensitive' } },
              { description: { contains: 'test', mode: 'insensitive' } },
            ],
          }),
        }),
      );
    });
  });

  // ═══ getProjectDetail ═══════════════════════════════════════════════════

  describe('getProjectDetail', () => {
    it('returns project with asset/episode/storyboard counts', async () => {
      (prisma.projects.findUnique as jest.Mock).mockResolvedValue({
        id: 'p1', name: 'Project A', users: { username: 'alice', email: 'a@test.com' },
      });
      (prisma.assets.count as jest.Mock).mockResolvedValue(5);
      (prisma.episodes.count as jest.Mock).mockResolvedValue(3);
      (prisma.storyboards.count as jest.Mock).mockResolvedValue(10);

      const result = await service.getProjectDetail('p1');

      expect(result.project.id).toBe('p1');
      expect(result.assets_count).toBe(5);
      expect(result.episodes_count).toBe(3);
      expect(result.storyboards_count).toBe(10);
    });

    it('throws NotFoundException when project not found', async () => {
      (prisma.projects.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.getProjectDetail('missing')).rejects.toThrow(NotFoundException);
    });
  });

  // ═══ getDashboardStats ══════════════════════════════════════════════════

  describe('getDashboardStats', () => {
    it('returns user and project statistics', async () => {
      (prisma.users.count as jest.Mock)
        .mockResolvedValueOnce(100)   // totalUsers
        .mockResolvedValueOnce(80)    // activeUsers
        .mockResolvedValueOnce(5);    // superuserCount
      (prisma.projects.count as jest.Mock).mockResolvedValue(50);
      (prisma.projects.groupBy as jest.Mock).mockResolvedValue([
        { status: 'active', _count: { _all: 30 } },
        { status: 'draft', _count: { _all: 20 } },
      ]);

      const result = await service.getDashboardStats();

      expect(result.users.total).toBe(100);
      expect(result.users.active).toBe(80);
      expect(result.users.superuser).toBe(5);
      expect(result.projects.total).toBe(50);
      expect(result.projects.by_status.active).toBe(30);
      expect(result.projects.by_status.draft).toBe(20);
    });
  });

  // ═══ getRecentActivity ══════════════════════════════════════════════════

  describe('getRecentActivity', () => {
    it('merges and sorts recent users and projects', async () => {
      const now = Date.now() / 1000;
      (prisma.users.findMany as jest.Mock).mockResolvedValue([
        { id: 'u1', username: 'alice', created_at: now - 100 },
      ]);
      (prisma.projects.findMany as jest.Mock).mockResolvedValue([
        { id: 'p1', name: 'Project A', created_at: now },
      ]);

      const result = await service.getRecentActivity(10);

      expect(result).toHaveLength(2);
      // Project should be first (newer timestamp)
      expect(result[0].kind).toBe('project');
      expect(result[0].label).toBe('Project A');
      expect(result[1].kind).toBe('user');
      expect(result[1].label).toBe('alice');
    });

    it('respects the limit parameter', async () => {
      (prisma.users.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.projects.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getRecentActivity(5);

      expect(result).toHaveLength(0);
      expect(prisma.users.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 5 }));
      expect(prisma.projects.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 5 }));
    });
  });
});
