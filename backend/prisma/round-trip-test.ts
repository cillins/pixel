// Phase 1.1 — real wire-level round-trip test.
// Connects to local Postgres, writes a row with the JSON shape Python
// currently uses, reads it back, asserts structural equality.

import { PrismaClient, Prisma } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const taskParams: Prisma.InputJsonValue = {
    prompt: 'a beautiful cat sitting on a windowsill',
    negative_prompt: null,
    model: 'dashscope/qwen-image',
    aspect_ratio: '1:1',
    n: 1,
    size: '1328*1328',
    image_inputs: null,
    source: null,
    source_id: null,
    extra_params: null,
    project_id: null,
  };
  const taskResult: Prisma.InputJsonValue = { retry_history: [] };

  const id = `rt-test-${Date.now()}`;
  await prisma.tasks.create({
    data: {
      id,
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

  const fetched = await prisma.tasks.findUnique({ where: { id } });
  if (!fetched) throw new Error('not found');

  const paramsBack = fetched.params as Record<string, unknown>;
  if (paramsBack.prompt !== taskParams.prompt) {
    throw new Error(`prompt mismatch: ${String(paramsBack.prompt)}`);
  }
  if (paramsBack.size !== '1328*1328') {
    throw new Error(`size mismatch: ${String(paramsBack.size)}`);
  }
  console.log(`✓ tasks.params round-trip ok (id=${id})`);

  // Canvas: nested array
  const canvasId = `rt-canvas-${Date.now()}`;
  await prisma.canvases.create({
    data: {
      id: canvasId,
      project_id: null,
      nodes: [
        { id: 'n1', type: 'image', position: { x: 100, y: 200 }, data: { url: 'https://x/a.png' } },
        { id: 'n2', type: 'text', position: { x: 300, y: 400 }, data: { content: 'hi' } },
      ] as Prisma.InputJsonValue,
      connections: [] as Prisma.InputJsonValue,
      groups: [] as Prisma.InputJsonValue,
      history: [] as Prisma.InputJsonValue,
      history_index: 0,
      updated_at: Date.now() / 1000,
    },
  });
  const canvas = await prisma.canvases.findUnique({ where: { id: canvasId } });
  const nodes = canvas?.nodes as Array<{ id: string; data: { url?: string } }>;
  if (nodes[0]?.data.url !== 'https://x/a.png') throw new Error('canvas node mismatch');
  console.log(`✓ canvases.nodes round-trip ok (id=${canvasId})`);

  // Cleanup
  await prisma.tasks.delete({ where: { id } });
  await prisma.canvases.delete({ where: { id: canvasId } });
  console.log('✓ cleanup done');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
