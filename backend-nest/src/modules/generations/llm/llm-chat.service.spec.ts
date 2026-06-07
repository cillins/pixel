import { LlmChatService } from './llm-chat.service';

describe('LlmChatService', () => {
  let service: LlmChatService;

  beforeEach(() => {
    service = new LlmChatService();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('configure', () => {
    it('accepts valid provider/model options without throwing', () => {
      expect(() =>
        service.configure({ provider: 'dashscope', modelName: 'qwen-plus' }),
      ).not.toThrow();
    });

    it('accepts openai provider', () => {
      expect(() =>
        service.configure({ provider: 'openai', modelName: 'gpt-4o' }),
      ).not.toThrow();
    });

    it('accepts custom baseUrl', () => {
      expect(() =>
        service.configure({
          provider: 'openai',
          baseUrl: 'https://custom.api.com/v1',
          apiKey: 'sk-test',
        }),
      ).not.toThrow();
    });
  });

  describe('setApiKey', () => {
    it('stores a key without throwing', () => {
      expect(() => service.setApiKey('sk-fake-key')).not.toThrow();
    });
  });

  describe('chat (without real API)', () => {
    it('throws when no API key is configured', async () => {
      // With no key, the call should fail after retries
      await expect(
        service.chat('You are helpful', 'Hello'),
      ).rejects.toThrow();
    });
  });
});
