# Backend (NestJS)

Pixel 后端服务，基于 NestJS (TypeScript) 构建。

## 快速开始

```bash
# 安装依赖
pnpm install

# 复制环境变量模板
cp .env.example .env
# 编辑 DATABASE_URL, JWT_SECRET 等

# 生成 Prisma 客户端
pnpm prisma:generate

# 运行开发服务器 (端口 8001)
pnpm start:dev

# 验证
curl http://localhost:8001/health
```

## 主要功能

- 用户认证 (JWT)
- 项目管理
- AI 图像/视频/音频生成
- 任务队列 (BullMQ)
- 缓存管理 (Redis)
- 监控指标 (Prometheus)

## 项目结构

```
backend/
├── prisma/
│   └── schema.prisma        # 数据库 schema
├── src/
│   ├── main.ts              # 启动入口
│   ├── app.module.ts        # 根模块
│   ├── common/              # 公共模块
│   └── modules/             # 功能模块
└── test/
```

## 常用命令

```bash
pnpm start:dev              # 开发模式
pnpm build                  # 构建
pnpm test                   # 运行测试
pnpm lint                   # 代码检查
pnpm prisma:generate        # 生成 Prisma 客户端
pnpm prisma:migrate         # 运行数据库迁移
```
