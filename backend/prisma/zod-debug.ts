import { CreateProjectSchema } from '../src/modules/projects/dto/project.dto';

const body1 = { name: 'Simple Test', description: 'smoke', type: 'canvas' };
const body2 = {
  name: 'Phase 1.2 Test',
  description: 'smoke',
  type: 'canvas',
  chapters: [{ title: 'ch1', content: 'hi' }],
  style_params: { style: 'anime', color_palette: ['#fff', '#000'] },
};

for (const [name, body] of Object.entries({ body1, body2 })) {
  const r = CreateProjectSchema.safeParse(body);
  if (r.success) console.log(`✓ ${name}`);
  else console.log(`✗ ${name}`, JSON.stringify(r.error.issues, null, 2));
}
