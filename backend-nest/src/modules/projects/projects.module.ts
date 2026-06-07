import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GenerationsModule } from '../generations/generations.module';
import { AssetsController } from './assets.controller';
import { AssetsService } from './assets.service';
import { AssetsRepository } from './assets.repository';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { ProjectsRepository } from './projects.repository';
import { ProjectInitService } from './project-init.service';

@Module({
  imports: [AuthModule, GenerationsModule],
  controllers: [ProjectsController, AssetsController],
  providers: [ProjectsService, ProjectsRepository, AssetsService, AssetsRepository, ProjectInitService],
  exports: [ProjectsRepository, AssetsService, AssetsRepository, ProjectInitService],
})
export class ProjectsModule {}
