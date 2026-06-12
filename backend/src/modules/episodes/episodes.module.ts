import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { EpisodesController } from './episodes.controller';
import { EpisodesRepository } from './episodes.repository';
import { EpisodesService } from './episodes.service';

@Module({
  imports: [AuthModule, ProjectsModule],
  controllers: [EpisodesController],
  providers: [EpisodesService, EpisodesRepository],
  exports: [EpisodesRepository],
})
export class EpisodesModule {}
