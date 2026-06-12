import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { CanvasMetadataController } from './canvas-metadata.controller';
import { CanvasMetadataRepository } from './canvas-metadata.repository';
import { CanvasMetadataService } from './canvas-metadata.service';

@Module({
  imports: [AuthModule, ProjectsModule],
  controllers: [CanvasMetadataController],
  providers: [CanvasMetadataService, CanvasMetadataRepository],
})
export class CanvasMetadataModule {}
