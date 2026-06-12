// Phase 0.6 smoke test — proves Prisma Postgres schema gives us typed JSON access.
//
// Run with: npx tsc --noEmit prisma/smoke-test.ts
//
// This is a compile-only test. It doesn't connect to a real database, but
// proves that the Prisma client generated from our Postgres schema lets us
// read/write the same JSON shapes Python currently writes via SQLAlchemy.

import { PrismaClient, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

async function smokeTest(): Promise<void> {
  // === Write a task with the JSON shape Python actually uses today ===
  //
  // Real sample from /Users/cillin/Code/pixel/backend/data/pixel.db:
  // {"prompt": "a beautiful cat sitting on a windowsill",
  //  "negative_prompt": null,
  //  "model": "dashscope/qwen-image",
  //  "aspect_ratio": "1:1", "n": 1, "size": "1328*1328"}

  const taskParams: Prisma.InputJsonValue = {
    prompt: 'a beautiful cat sitting on a windowsill',
    negative_prompt: null,
    model: 'dashscope/qwen-image',
    aspect_ratio: '1:1',
    n: 1,
    size: '1328*1328',
    extra_params: null,
  };

  const taskResult: Prisma.InputJsonValue = {
    retry_history: [],
  };

  // This call would write to a real Postgres DB. Compile-time check only.
  const created = await prisma.tasks.create({
    data: {
      id: 'smoke-test-task',
      type: 'image_generation',
      status: 'pending',
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
      retry_count: 0,
      max_retries: 3,
      model: 'dashscope/qwen-image',
      provider: 'dashscope',
      params: taskParams,
      result: taskResult,
    },
  });

  // === Read back and verify JSON unwrapping is typed ===
  const fetched = await prisma.tasks.findUnique({
    where: { id: created.id },
  });
  if (!fetched) throw new Error('not found');

  // params is typed as Prisma.JsonValue | null — safe to inspect.
  const params = fetched.params as Record<string, unknown> | null;
  if (params && params.prompt !== 'a beautiful cat sitting on a windowsill') {
    throw new Error(`JSON round-trip failed: prompt = ${String(params.prompt)}`);
  }

  // === Canvas: nested arrays of objects (the heavy use case) ===
  const canvasNodes: Prisma.InputJsonValue = [
    {
      id: 'node-1',
      type: 'image',
      position: { x: 100, y: 200 },
      data: { url: 'https://example.com/img.png', prompt: 'sunset' },
    },
    {
      id: 'node-2',
      type: 'text',
      position: { x: 300, y: 400 },
      data: { content: 'Hello world' },
    },
  ];

  await prisma.canvases.create({
    data: {
      id: 'smoke-test-canvas',
      project_id: null,
      nodes: canvasNodes,
      connections: [] as Prisma.InputJsonValue,
      groups: [] as Prisma.InputJsonValue,
      history: [] as Prisma.InputJsonValue,
      history_index: 0,
      updated_at: Date.now() / 1000,
    },
  });

  // === User roles/permissions: simple string arrays ===
  await prisma.users.create({
    data: {
      id: 'smoke-test-user',
      username: 'smoketest',
      password_hash: 'unused',
      is_active: true,
      is_superuser: false,
      permissions: ['read:projects', 'write:projects'] as Prisma.InputJsonValue,
      roles: ['user'] as Prisma.InputJsonValue,
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
    },
  });

  console.log('compile-time JSON round-trip smoke test type-checks ✓');
}

void smokeTest;
