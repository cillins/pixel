import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { ResponseModel } from '../../common/dto/response.dto';
import { JwtClaims } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { CanvasesService } from './canvases.service';
import { CanvasStateDto, CanvasStateResponseDto, CanvasStateSchema } from './dto/canvas.dto';

@ApiTags('canvas')
@Controller('v1/canvas')
export class CanvasesController {
  constructor(private readonly canvases: CanvasesService) {}

  @Get()
  @ApiOperation({ operationId: 'get_canvas_state', summary: 'Get canvas state by id (returns default if missing)' })
  @ApiOkResponse({ type: CanvasStateResponseDto, description: 'Successful Response' })
  async get(
    @Query('id') id: string = 'default',
    @Query('projectId') projectId?: string,
    @CurrentUser() claims?: JwtClaims | null,
  ): Promise<CanvasStateResponseDto> {
    return this.canvases.getOrDefault(id, projectId, claims?.sub ?? null);
  }

  @Post()
  @ApiOperation({ operationId: 'save_canvas_state', summary: 'Save canvas state (upsert)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async save(
    @Body(new ZodValidationPipe(CanvasStateSchema)) state: CanvasStateDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const result = await this.canvases.save(state, claims?.sub ?? null);
    return { data: result };
  }
}
