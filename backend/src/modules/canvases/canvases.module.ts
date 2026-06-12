import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CanvasesController } from './canvases.controller';
import { CanvasesRepository } from './canvases.repository';
import { CanvasesService } from './canvases.service';

@Module({
  imports: [AuthModule],
  controllers: [CanvasesController],
  providers: [CanvasesService, CanvasesRepository],
  exports: [CanvasesService, CanvasesRepository],
})
export class CanvasesModule {}
