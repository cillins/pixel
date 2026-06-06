import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtClaims } from '../auth/auth.service';
import { PromptTemplatesService } from './prompt-templates.service';
import {
  ApplyTemplateDto,
  ApplyTemplateResultDto,
  CreatePromptTemplateDto,
  CreatePromptTemplateSchema,
  ListPromptTemplatesQueryDto,
  ListPromptTemplatesQuerySchema,
  PromptCategoryDto,
  PromptTemplateDto,
  PromptTemplateListDto,
  UpdatePromptTemplateDto,
  UpdatePromptTemplateSchema,
} from './dto/prompt-templates.dto';

/**
 * Prompt templates API — 1:1 with `backend/src/api/prompt_templates.py`.
 *
 * ROUTE ORDER MATTERS: `init` and `categories` MUST be declared before
 * the `:id` parametrised routes. NestJS / path-to-regexp evaluates routes
 * in registration order and would otherwise interpret "init" / "categories"
 * as a template id. Same caveat as the tasks controller.
 */
@ApiTags('prompt-templates')
@UseGuards(JwtAuthGuard)
@Controller('v1/prompt-templates')
export class PromptTemplatesController {
  constructor(private readonly svc: PromptTemplatesService) {}

  // ===== literal routes — declared before :id =====

  @Post('init')
  @HttpCode(200)
  @ApiOperation({ operationId: 'init_prompt_templates', summary: 'Seed system default templates (idempotent)' })
  @ApiOkResponse({ description: 'Successful Response' })
  async init(@CurrentUser() _claims: JwtClaims | null) {
    // Any authenticated user can seed — the operation is idempotent
    // and only inserts the same 8 system presets (user_id=null).
    return { data: await this.svc.initDefaults() };
  }

  @Get('categories')
  @ApiOperation({ operationId: 'list_prompt_template_categories', summary: 'List template categories with counts' })
  @ApiOkResponse({ type: [PromptCategoryDto], description: 'Successful Response' })
  async categories() {
    return { data: await this.svc.categories() };
  }

  // ===== collection endpoints =====

  @Get()
  @ApiOperation({ operationId: 'list_prompt_templates', summary: 'List prompt templates (paginated)' })
  @ApiOkResponse({ type: PromptTemplateListDto, description: 'Successful Response' })
  async list(
    @Query(new ZodValidationPipe(ListPromptTemplatesQuerySchema))
    query: ListPromptTemplatesQueryDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    if (!claims) {
      // Guard should have caught this; defensive.
      return {
        data: { items: [], total: 0, page: query.page, page_size: query.page_size },
      };
    }
    return {
      data: await this.svc.list({
        userId: claims.sub,
        category: query.category,
        targetType: query.target_type,
        search: query.search,
        favoritesOnly: query.favorites_only,
        page: query.page,
        pageSize: query.page_size,
      }),
    };
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({ operationId: 'create_prompt_template', summary: 'Create a new template' })
  @ApiOkResponse({ type: PromptTemplateDto, description: 'Successful Response' })
  async create(
    @Body(new ZodValidationPipe(CreatePromptTemplateSchema)) dto: CreatePromptTemplateDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    if (!claims) {
      // Guard should reject — keep TS happy.
      throw new Error('Unauthorized');
    }
    return {
      data: await this.svc.create(claims.sub, {
        name: dto.name,
        description: dto.description,
        content: dto.content,
        category: dto.category,
        tags: dto.tags,
        targetType: dto.target_type,
        isPublic: dto.is_public,
      }),
    };
  }

  // ===== parametrised routes =====

  @Get(':id')
  @ApiOperation({ operationId: 'get_prompt_template', summary: 'Get template by id' })
  @ApiOkResponse({ type: PromptTemplateDto, description: 'Successful Response' })
  async get(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    if (!claims) throw new Error('Unauthorized');
    return { data: await this.svc.getById(id, claims.sub) };
  }

  @Put(':id')
  @ApiOperation({ operationId: 'update_prompt_template', summary: 'Update template fields' })
  @ApiOkResponse({ type: PromptTemplateDto, description: 'Successful Response' })
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdatePromptTemplateSchema)) dto: UpdatePromptTemplateDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    if (!claims) throw new Error('Unauthorized');
    return {
      data: await this.svc.update(id, claims.sub, {
        name: dto.name,
        description: dto.description,
        content: dto.content,
        category: dto.category,
        tags: dto.tags,
        targetType: dto.target_type,
        isPublic: dto.is_public,
      }),
    };
  }

  @Delete(':id')
  @ApiOperation({ operationId: 'delete_prompt_template', summary: 'Delete a template' })
  @ApiOkResponse({ description: 'Successful Response' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    if (!claims) throw new Error('Unauthorized');
    await this.svc.remove(id, claims.sub);
    return { data: { deleted: true } };
  }

  @Post(':id/favorite')
  @HttpCode(200)
  @ApiOperation({ operationId: 'toggle_prompt_template_favorite', summary: 'Toggle favourite on/off' })
  @ApiOkResponse({ description: 'Successful Response' })
  async favorite(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    if (!claims) throw new Error('Unauthorized');
    const isFavorite = await this.svc.toggleFavorite(id, claims.sub);
    return { data: { is_favorite: isFavorite } };
  }

  @Post(':id/apply')
  @HttpCode(200)
  @ApiOperation({ operationId: 'apply_prompt_template', summary: 'Render a template against a user prompt' })
  @ApiOkResponse({ type: ApplyTemplateResultDto, description: 'Successful Response' })
  async apply(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(/* same shape as ApplyTemplate */)) dto: ApplyTemplateDto,
    @CurrentUser() _claims: JwtClaims | null,
  ) {
    const enhanced = await this.svc.apply(id, dto.user_prompt);
    return { data: { original: dto.user_prompt, enhanced } };
  }
}
