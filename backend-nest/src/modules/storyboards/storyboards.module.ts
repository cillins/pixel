import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { EpisodesModule } from '../episodes/episodes.module';
import { StoryboardsController } from './storyboards.controller';
import { StoryboardsRepository } from './storyboards.repository';
import { StoryboardsService } from './storyboards.service';

@Module({
  imports: [AuthModule, ProjectsModule, EpisodesModule],
  controllers: [StoryboardsController],
  providers: [StoryboardsService, StoryboardsRepository],
})
export class StoryboardsModule {}
