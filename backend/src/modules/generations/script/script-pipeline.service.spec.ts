import { ScriptAnalysisPipeline } from './script-pipeline.service';
import { LlmChatService } from '../llm/llm-chat.service';

/** Mock LLM that returns preset responses based on prompt content. */
class MockLlmChatService {
  responses: Map<string, unknown> = new Map();

  configure() { /* no-op */ }
  setApiKey() { /* no-op */ }

  async chat(_system: string, userMsg: string, schema?: { name: string }) {
    // Match by schema name if available
    if (schema?.name && this.responses.has(schema.name)) {
      return { content: '', parsed: this.responses.get(schema.name) };
    }
    // Fallback: return empty content
    return { content: 'mock response', parsed: null };
  }
}

describe('ScriptAnalysisPipeline', () => {
  let pipeline: ScriptAnalysisPipeline;
  let mockLlm: MockLlmChatService;

  beforeEach(() => {
    mockLlm = new MockLlmChatService();
    pipeline = new ScriptAnalysisPipeline(mockLlm as unknown as LlmChatService);
  });

  it('should be defined', () => {
    expect(pipeline).toBeDefined();
  });

  describe('runSummarization', () => {
    it('returns title and summary from LLM response', async () => {
      mockLlm.responses.set('NovelSummary', {
        title: 'Test Novel',
        summary: 'A test story about testing.',
      });

      const result = await pipeline.runSummarization('Once upon a time...', 'English');
      expect(result).toHaveProperty('title');
      expect(result).toHaveProperty('summary');
    });
  });

  describe('runExtractionFanout', () => {
    it('returns characters, scenes, and props arrays', async () => {
      mockLlm.responses.set('CharacterList', { characters: [{ name: 'Alice' }] });
      mockLlm.responses.set('SceneList', { scenes: [{ name: 'Forest' }] });
      mockLlm.responses.set('PropList', { props: [{ name: 'Sword' }] });

      const result = await pipeline.runExtractionFanout(
        'Alice walked through the forest with her sword.',
        'A test story',
        'English',
      );
      expect(result).toHaveProperty('characters');
      expect(result).toHaveProperty('scenes');
      expect(result).toHaveProperty('props');
      expect(Array.isArray(result.characters)).toBe(true);
    });

    it('normalizes agent-style aliases to the canonical asset contract', async () => {
      mockLlm.responses.set('CharacterList', {
        characters: [{ title: '范慎', description: '少年病人', identity: '主角', visual: '清瘦少年' }],
      });
      mockLlm.responses.set('SceneList', {
        scenes: [{ title: '病房', description: '白色病房', place: '现代医院', time: '深夜' }],
      });
      mockLlm.responses.set('PropList', {
        props: [{ title: '黑布', description: '遮住窗户的黑布', purpose: '遮光' }],
      });

      const result = await pipeline.runExtractionFanout('范慎在病房里看着黑布。', 'A test story', 'Chinese');

      expect(result.characters[0]).toMatchObject({
        name: '范慎',
        desc: '少年病人',
        role: '主角',
        appearance: '清瘦少年',
      });
      expect(result.scenes[0]).toMatchObject({
        name: '病房',
        desc: '白色病房',
        location: '现代医院',
        time_of_day: '深夜',
      });
      expect(result.props[0]).toMatchObject({
        name: '黑布',
        desc: '遮住窗户的黑布',
        usage: '遮光',
      });
    });
  });

  describe('runDeduplication', () => {
    it('returns assets and idMapping', async () => {
      mockLlm.responses.set('DeduplicationResult', {
        assets: [{ id: '1', name: 'Alice' }],
        idMapping: {},
      });

      const result = await pipeline.runDeduplication(
        [{ id: '1', name: 'Alice' }, { id: '2', name: 'Alice' }],
        'character',
        'English',
      );
      expect(result).toHaveProperty('assets');
      expect(result).toHaveProperty('idMapping');
    });
  });

  describe('runStoryboardSplitting', () => {
    it('returns storyboards array', async () => {
      mockLlm.responses.set('StoryboardList', {
        storyboards: [{ shot: 'Wide shot of forest', desc: 'Alice enters the forest' }],
      });

      const result = await pipeline.runStoryboardSplitting(
        'Alice walked into the dark forest.',
        'English',
      );
      expect(result).toHaveProperty('storyboards');
      expect(Array.isArray(result.storyboards)).toBe(true);
    });

    it('normalizes sparse storyboard output and avoids empty shot cards', async () => {
      mockLlm.responses.set('StoryboardList', {
        storyboards: [
          { shot: '范慎醒来', desc: '病床上的少年睁开眼睛', characters: ['范慎'], props: ['黑布'] },
          { order: 2 },
        ],
      });

      const result = await pipeline.runStoryboardSplitting('范慎在病床上醒来。窗户被黑布遮住。', 'Chinese');

      expect(result.storyboards).toHaveLength(1);
      expect(result.storyboards[0]).toMatchObject({
        shot_number: 1,
        shot_title: '范慎醒来',
        visual_description: '病床上的少年睁开眼睛',
        character_list: ['范慎'],
        prop_list: ['黑布'],
      });
    });

    it('parses object-shaped string storyboard output before normalization', async () => {
      mockLlm.responses.set('StoryboardList', {
        storyboards: [
          "{'shot_number': 3, 'shot_title': '竹篓中的婴儿视角', 'visual_description': '主观镜头：从竹篓内部向上仰视。', 'duration': '2s', 'shot_type': '大特写', 'character_list': [], 'prop_list': ['竹篓'], 'location': '太平别院火场废墟', 'merge_image_prompt': '竹篓内部视角', 'video_prompt': '竹篓剧烈晃动'}",
        ],
      });

      const result = await pipeline.runStoryboardSplitting('范慎从竹篓里看见黑影。', 'Chinese');

      expect(result.storyboards[0]).toMatchObject({
        shot_number: 3,
        shot_title: '竹篓中的婴儿视角',
        visual_description: '主观镜头：从竹篓内部向上仰视。',
        duration: '2s',
        shot_type: '大特写',
        prop_list: ['竹篓'],
        location: '太平别院火场废墟',
      });
    });

    it('falls back to sentence-based storyboards when an agent returns no usable shots', async () => {
      mockLlm.responses.set('StoryboardList', {
        storyboards: [{ order: 1 }],
      });

      const result = await pipeline.runStoryboardSplitting('范慎在病床上醒来。窗户被黑布遮住。', 'Chinese');

      expect(result.storyboards).toHaveLength(2);
      expect(result.storyboards[0]).toMatchObject({
        shot_number: 1,
        shot_title: '分镜 1',
        visual_description: '范慎在病床上醒来。',
      });
    });
  });

  describe('runPromptOptimization', () => {
    it('returns an optimized prompt string', async () => {
      const result = await pipeline.runPromptOptimization(
        'a cat',
        'image',
        'general',
        'English',
      );
      expect(typeof result).toBe('string');
    });
  });

  describe('runStyleRecommendation', () => {
    it('returns styleName and reasoning', async () => {
      mockLlm.responses.set('StyleRecommendation', {
        styleName: 'anime',
        reasoning: 'The text has anime-style descriptions.',
      });

      const result = await pipeline.runStyleRecommendation(
        'A magical girl transforms.',
        ['anime', 'realistic', 'watercolor'],
      );
      expect(result).toHaveProperty('styleName');
      expect(result).toHaveProperty('reasoning');
    });
  });
});
