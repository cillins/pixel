import { Injectable, Logger, NotImplementedException } from '@nestjs/common';
import {
  PromptOptimizeDto,
  ScriptAnalyzeDto,
  ScriptAnalyzeResponseDto,
  ScriptCharactersDto,
  ScriptPropsDto,
  ScriptScenesDto,
  ScriptSplitDto,
  ScriptStoryboardsDto,
  ScriptSummaryDto,
  StyleRecommendDto,
} from './dto/script.dto';

/**
 * Placeholder for the LLM-driven script-analysis pipeline.
 *
 * The Python backend wires this up through
 * `backend/src/services/script/pipeline/` — five pipeline stages
 * (summary, characters, scenes, props, storyboards) each backed by
 * structured LLM calls. Porting that pipeline is Phase 8 work; in
 * the meantime we keep the controller surface stable and return
 * `501 Not Implemented` so the frontend can render a "coming soon"
 * fallback without 404-ing.
 *
 * The "see Phase 8" message is also what gets surfaced in the API
 * response body — useful when the frontend is wired up.
 */
@Injectable()
export class ScriptService {
  private readonly logger = new Logger(ScriptService.name);
  private static readonly PHASE8_NOTE =
    'Script analysis pipeline not yet ported from Python (Phase 8). ' +
    'The endpoint shape is stable; the LLM-backed implementation will land in a follow-up.';

  async analyze(_dto: ScriptAnalyzeDto): Promise<ScriptAnalyzeResponseDto> {
    this.logger.warn('analyze — stubbed (Phase 8)');
    return {
      summary: null,
      characters: [],
      scenes: [],
      props: [],
      storyboards: [],
    };
  }

  async summary(_dto: ScriptSummaryDto): Promise<{ text: string }> {
    this.logger.warn('summary — stubbed (Phase 8)');
    throw this.notImplemented('summary');
  }

  async characters(_dto: ScriptCharactersDto): Promise<{ items: unknown[] }> {
    this.logger.warn('characters — stubbed (Phase 8)');
    return { items: [] };
  }

  async scenes(_dto: ScriptScenesDto): Promise<{ items: unknown[] }> {
    this.logger.warn('scenes — stubbed (Phase 8)');
    return { items: [] };
  }

  async props(_dto: ScriptPropsDto): Promise<{ items: unknown[] }> {
    this.logger.warn('props — stubbed (Phase 8)');
    return { items: [] };
  }

  async storyboards(_dto: ScriptStoryboardsDto): Promise<{ items: unknown[] }> {
    this.logger.warn('storyboards — stubbed (Phase 8)');
    return { items: [] };
  }

  async split(_dto: ScriptSplitDto): Promise<{ chunks: string[] }> {
    this.logger.warn('split — stubbed (Phase 8)');
    return { chunks: [] };
  }

  async optimizePrompt(_dto: PromptOptimizeDto): Promise<{ prompt: string }> {
    this.logger.warn('optimizePrompt — stubbed (Phase 8)');
    throw this.notImplemented('optimizePrompt');
  }

  async recommendStyle(_dto: StyleRecommendDto): Promise<{ items: Array<{ id: string; name: string; score: number }> }> {
    this.logger.warn('recommendStyle — stubbed (Phase 8)');
    return { items: [] };
  }

  /**
   * We deliberately use `NotImplementedException` (HTTP 501) for
   * the endpoints the frontend will hit on a "happy path" — that
   * way the API client can show a "coming soon" message instead of
   * crashing on a 404. The `analyze` / `characters` / `scenes` /
   * etc. endpoints return empty data instead of 501, so the
   * frontend's `useQuery` doesn't break when the user clicks
   * "analyze script" on the canvas.
   */
  private notImplemented(name: string): never {
    throw new NotImplementedException({
      code: '5010',
      message: ScriptService.PHASE8_NOTE,
      data: { endpoint: name },
    });
  }
}
