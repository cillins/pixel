import { ScriptService } from './script.service';
import { LlmChatService } from './llm/llm-chat.service';
import { ScriptAnalysisPipeline } from './script/script-pipeline.service';

/** Create a mock that satisfies the given type. */
function mockLlm(): jest.Mocked<LlmChatService> {
  return {
    configure: jest.fn(),
    setApiKey: jest.fn(),
    chat: jest.fn().mockResolvedValue({ content: '{}', parsed: {} }),
  } as unknown as jest.Mocked<LlmChatService>;
}

function mockPipeline(): jest.Mocked<ScriptAnalysisPipeline> {
  return {
    runSummarization: jest.fn().mockResolvedValue({ title: 'Test', summary: 'A test story.' }),
    runExtractionFanout: jest.fn().mockResolvedValue({
      characters: [{ name: 'Alice' }],
      scenes: [{ name: 'Forest' }],
      props: [{ name: 'Sword' }],
    }),
    runDeduplication: jest.fn().mockResolvedValue({
      assets: [{ name: 'Alice' }],
      idMapping: {},
    }),
    runStoryboardSplitting: jest.fn().mockResolvedValue({
      storyboards: [{ shot: 'Wide shot' }],
      isComplete: true,
    }),
    runChapterSplitting: jest.fn().mockResolvedValue([
      { title: 'Ch1', content: 'Chapter one', word_count: 12 },
    ]),
    runPromptOptimization: jest.fn().mockResolvedValue('optimized prompt'),
    runStyleRecommendation: jest.fn().mockResolvedValue({
      styleName: 'anime',
      reasoning: 'Looks anime.',
    }),
  } as unknown as jest.Mocked<ScriptAnalysisPipeline>;
}

function mockUserApiKeys() {
  return {
    getDecryptedKey: jest.fn().mockResolvedValue(null),
  };
}

describe('ScriptService', () => {
  let service: ScriptService;
  let llm: jest.Mocked<LlmChatService>;
  let pipeline: jest.Mocked<ScriptAnalysisPipeline>;

  beforeEach(() => {
    llm = mockLlm();
    pipeline = mockPipeline();
    service = new ScriptService(llm, pipeline, mockUserApiKeys() as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('analyze', () => {
    it('runs the full pipeline and returns structured output', async () => {
      const result = await service.analyze(
        { novel_text: 'Alice walked through the forest.' } as any,
        undefined,
      );
      expect(result).toHaveProperty('summary');
      expect(result).toHaveProperty('characters');
      expect(result).toHaveProperty('scenes');
      expect(result).toHaveProperty('props');
      expect(result).toHaveProperty('storyboards');
      expect(result).toHaveProperty('title');
      expect(pipeline.runSummarization).toHaveBeenCalled();
      expect(pipeline.runExtractionFanout).toHaveBeenCalled();
    });

    it('normalizes string extraction items before assigning ids', async () => {
      pipeline.runExtractionFanout.mockResolvedValueOnce({
        characters: ['范慎'] as any,
        scenes: ['澹州港'] as any,
        props: ['竹杖'] as any,
      });

      const result = await service.analyze(
        { novel_text: '范慎来到澹州港，手里握着竹杖。' } as any,
        undefined,
      );

      const character = result.characters[0] as Record<string, unknown>;
      expect(character).toMatchObject({ name: '范慎', desc: '' });
      expect(character.id).toEqual(expect.any(String));
      expect(result.scenes[0]).toMatchObject({ name: '澹州港', location: '澹州港' });
      expect(result.props[0]).toMatchObject({ name: '竹杖', desc: '' });
    });

    it('keeps storyboard shots attached to their source chapters', async () => {
      pipeline.runStoryboardSplitting
        .mockResolvedValueOnce({
          storyboards: [{ shot_number: 1, shot_title: '第一镜', visual_description: '第一章画面' }],
          isComplete: true,
        } as any)
        .mockResolvedValueOnce({
          storyboards: [{ shot_number: 1, shot_title: '第二镜', visual_description: '第二章画面' }],
          isComplete: true,
        } as any);

      const result = await service.analyze(
        {
          novel_text: '第一章 开始\n范慎来到港口。\n\n第二章 继续\n范慎进入城中。',
        } as any,
        undefined,
      );

      expect(result.chapters).toHaveLength(2);
      expect(result.storyboards).toHaveLength(2);
      expect(result.storyboards[0]).toMatchObject({
        chapter_id: (result.chapters?.[0] as any).id,
        chapter_order: 1,
        order: 1,
      });
      expect(result.storyboards[1]).toMatchObject({
        chapter_id: (result.chapters?.[1] as any).id,
        chapter_order: 2,
        order: 1,
      });
    });
  });

  describe('summary', () => {
    it('delegates to pipeline.runSummarization', async () => {
      const result = await service.summary({ novel_text: 'Test text' } as any);
      expect(result.title).toBe('Test');
      expect(pipeline.runSummarization).toHaveBeenCalledWith('Test text', 'Chinese', undefined);
    });
  });

  describe('characters', () => {
    it('returns items array', async () => {
      const result = await service.characters({ novel_text: 'Test' } as any);
      expect(result).toHaveProperty('items');
      expect(Array.isArray(result.items)).toBe(true);
    });
  });

  describe('split (regex mode)', () => {
    it('uses regex splitting when use_agent is false', async () => {
      const result = await service.split({
        novel_text: '第一章 开始\n\n第二章 发展',
        use_agent: false,
      } as any);
      expect(result).toHaveProperty('chunks');
      expect(Array.isArray(result.chunks)).toBe(true);
      // regex split should NOT call LLM
      expect(llm.configure).not.toHaveBeenCalled();
    });
  });

  describe('optimizePrompt', () => {
    it('returns optimized prompt', async () => {
      const result = await service.optimizePrompt({ prompt: 'a cat' } as any);
      expect(result.prompt).toBe('optimized prompt');
    });
  });

  describe('recommendStyle', () => {
    it('returns style items', async () => {
      const result = await service.recommendStyle({ novel_text: 'magical girl' } as any);
      expect(result).toHaveProperty('items');
      expect(result.items.length).toBeGreaterThan(0);
    });
  });

  describe('BYOK configuration', () => {
    it('configures LLM with model/provider from DTO', async () => {
      await service.summary({
        novel_text: 'test',
        model: 'qwen-plus',
        provider: 'dashscope',
      } as any);
      expect(llm.configure).toHaveBeenCalledWith({
        provider: 'dashscope',
        modelName: 'qwen-plus',
      });
    });
  });
});
