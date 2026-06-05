import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { ResponseModel } from '../../common/dto/response.dto';
import { ScriptService } from './script.service';
import {
  PromptOptimizeDto,
  PromptOptimizeSchema,
  ScriptAnalyzeDto,
  ScriptAnalyzeResponseDto,
  ScriptAnalyzeSchema,
  ScriptCharactersDto,
  ScriptCharactersSchema,
  ScriptPropsDto,
  ScriptPropsSchema,
  ScriptScenesDto,
  ScriptScenesSchema,
  ScriptSplitDto,
  ScriptSplitSchema,
  ScriptStoryboardsDto,
  ScriptStoryboardsSchema,
  ScriptSummaryDto,
  ScriptSummarySchema,
  StyleRecommendDto,
  StyleRecommendSchema,
} from './dto/script.dto';

/** Swagger needs a concrete class for `@ApiOkResponse({ type: ... })`. */
@ApiExtraModels(ScriptAnalyzeResponseDto)
class ResponseModelOK extends ResponseModel<ScriptAnalyzeResponseDto> {}

/**
 * LLM-driven script endpoints. All v1 stubs — the real
 * implementation (script pipeline + 9 stages) lands in Phase 8.
 *
 * URL paths mirror `backend/src/api/generations/script.py` exactly
 * so the OpenAPI spec is byte-compatible with the Python backend.
 * That way `pnpm gen:api` on the frontend picks up the same shape
 * regardless of which backend is running.
 */
@ApiTags('generations')
@Controller('v1')
export class ScriptController {
  constructor(private readonly scripts: ScriptService) {}

  @Post('script/analyze')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_analyze', summary: 'Run the full script-analysis pipeline (Phase 8 stub)' })
  @ApiOkResponse({ type: ResponseModelOK })
  async analyze(@Body(new ZodValidationPipe(ScriptAnalyzeSchema)) dto: ScriptAnalyzeDto) {
    return { data: await this.scripts.analyze(dto) };
  }

  @Post('script/summary')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_summary', summary: 'Summarise a script (Phase 8 stub)' })
  async summary(@Body(new ZodValidationPipe(ScriptSummarySchema)) dto: ScriptSummaryDto) {
    return { data: await this.scripts.summary(dto) };
  }

  @Post('script/characters')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_characters', summary: 'Extract characters (Phase 8 stub)' })
  async characters(@Body(new ZodValidationPipe(ScriptCharactersSchema)) dto: ScriptCharactersDto) {
    return { data: await this.scripts.characters(dto) };
  }

  @Post('script/scenes')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_scenes', summary: 'Extract scenes (Phase 8 stub)' })
  async scenes(@Body(new ZodValidationPipe(ScriptScenesSchema)) dto: ScriptScenesDto) {
    return { data: await this.scripts.scenes(dto) };
  }

  @Post('script/props')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_props', summary: 'Extract props (Phase 8 stub)' })
  async props(@Body(new ZodValidationPipe(ScriptPropsSchema)) dto: ScriptPropsDto) {
    return { data: await this.scripts.props(dto) };
  }

  @Post('script/storyboards')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_storyboards', summary: 'Build storyboards (Phase 8 stub)' })
  async storyboards(@Body(new ZodValidationPipe(ScriptStoryboardsSchema)) dto: ScriptStoryboardsDto) {
    return { data: await this.scripts.storyboards(dto) };
  }

  @Post('script/split')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_split', summary: 'Chunk a long script (Phase 8 stub)' })
  async split(@Body(new ZodValidationPipe(ScriptSplitSchema)) dto: ScriptSplitDto) {
    return { data: await this.scripts.split(dto) };
  }

  @Post('prompt/optimize')
  @HttpCode(200)
  @ApiOperation({ operationId: 'prompt_optimize', summary: 'Rewrite a prompt (Phase 8 stub)' })
  async optimizePrompt(@Body(new ZodValidationPipe(PromptOptimizeSchema)) dto: PromptOptimizeDto) {
    return { data: await this.scripts.optimizePrompt(dto) };
  }

  @Post('style/recommend')
  @HttpCode(200)
  @ApiOperation({ operationId: 'style_recommend', summary: 'Recommend a style (Phase 8 stub)' })
  async recommendStyle(@Body(new ZodValidationPipe(StyleRecommendSchema)) dto: StyleRecommendDto) {
    return { data: await this.scripts.recommendStyle(dto) };
  }
}
