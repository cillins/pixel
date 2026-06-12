import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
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
 * LLM-driven script analysis endpoints.
 * Mirrors `backend/src/api/generations/script.py` paths exactly.
 */
@ApiTags('generations')
@Controller('v1')
export class ScriptController {
  constructor(private readonly scripts: ScriptService) {}

  /** Extract userId from the JWT-attached request (set by JwtAuthGuard). */
  private getUserId(req: { user?: { id?: string; sub?: string } }): string | undefined {
    return req.user?.id ?? req.user?.sub;
  }

  @Post('script/analyze')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_analyze', summary: 'Run the full script-analysis pipeline' })
  @ApiOkResponse({ type: ResponseModelOK })
  async analyze(@Body(new ZodValidationPipe(ScriptAnalyzeSchema)) dto: ScriptAnalyzeDto, @Req() req: any) {
    return { data: await this.scripts.analyze(dto, this.getUserId(req)) };
  }

  @Post('script/summary')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_summary', summary: 'Summarise a script' })
  async summary(@Body(new ZodValidationPipe(ScriptSummarySchema)) dto: ScriptSummaryDto, @Req() req: any) {
    return { data: await this.scripts.summary(dto, this.getUserId(req)) };
  }

  @Post('script/characters')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_characters', summary: 'Extract characters' })
  async characters(@Body(new ZodValidationPipe(ScriptCharactersSchema)) dto: ScriptCharactersDto, @Req() req: any) {
    return { data: await this.scripts.characters(dto, this.getUserId(req)) };
  }

  @Post('script/scenes')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_scenes', summary: 'Extract scenes' })
  async scenes(@Body(new ZodValidationPipe(ScriptScenesSchema)) dto: ScriptScenesDto, @Req() req: any) {
    return { data: await this.scripts.scenes(dto, this.getUserId(req)) };
  }

  @Post('script/props')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_props', summary: 'Extract props' })
  async props(@Body(new ZodValidationPipe(ScriptPropsSchema)) dto: ScriptPropsDto, @Req() req: any) {
    return { data: await this.scripts.props(dto, this.getUserId(req)) };
  }

  @Post('script/storyboards')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_storyboards', summary: 'Build storyboards' })
  async storyboards(@Body(new ZodValidationPipe(ScriptStoryboardsSchema)) dto: ScriptStoryboardsDto, @Req() req: any) {
    return { data: await this.scripts.storyboards(dto, this.getUserId(req)) };
  }

  @Post('script/split')
  @HttpCode(200)
  @ApiOperation({ operationId: 'script_split', summary: 'Chunk a long script' })
  async split(@Body(new ZodValidationPipe(ScriptSplitSchema)) dto: ScriptSplitDto, @Req() req: any) {
    return { data: await this.scripts.split(dto, this.getUserId(req)) };
  }

  @Post('prompt/optimize')
  @HttpCode(200)
  @ApiOperation({ operationId: 'prompt_optimize', summary: 'Rewrite a prompt for better generation' })
  async optimizePrompt(@Body(new ZodValidationPipe(PromptOptimizeSchema)) dto: PromptOptimizeDto, @Req() req: any) {
    return { data: await this.scripts.optimizePrompt(dto, this.getUserId(req)) };
  }

  @Post('style/recommend')
  @HttpCode(200)
  @ApiOperation({ operationId: 'style_recommend', summary: 'Recommend a visual style' })
  async recommendStyle(@Body(new ZodValidationPipe(StyleRecommendSchema)) dto: StyleRecommendDto, @Req() req: any) {
    return { data: await this.scripts.recommendStyle(dto, this.getUserId(req)) };
  }
}
