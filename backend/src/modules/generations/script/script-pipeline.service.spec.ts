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
