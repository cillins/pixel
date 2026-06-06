import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PromptTemplatesController } from './prompt-templates.controller';
import { PromptTemplatesService } from './prompt-templates.service';
import { PromptTemplatesRepository } from './prompt-templates.repository';

@Module({
  imports: [AuthModule],
  controllers: [PromptTemplatesController],
  providers: [PromptTemplatesService, PromptTemplatesRepository],
  exports: [PromptTemplatesService],
})
export class PromptTemplatesModule {}
