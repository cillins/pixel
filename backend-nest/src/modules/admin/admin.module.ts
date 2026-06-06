import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TasksModule } from '../tasks/tasks.module';
import { AdminUsersController } from './admin-users.controller';
import { AdminProjectsController } from './admin-projects.controller';
import { AdminDashboardController } from './admin-dashboard.controller';
import { AdminTasksController } from './admin-tasks.controller';
import { AdminSettingsController } from './admin-settings.controller';
import { AdminAuditLogsController } from './admin-audit-logs.controller';
import { AdminStorageController } from './admin-storage.controller';
import { AdminService } from './admin.service';
import { AdminAuditService } from './admin-audit.service';
import { AdminAuditLogsService } from './admin-audit-logs.service';
import { AdminStorageService } from './admin-storage.service';
import { AdminTasksService } from './admin-tasks.service';
import { AdminSettingsService } from './admin-settings.service';

@Module({
  imports: [AuthModule, TasksModule],
  controllers: [
    AdminUsersController,
    AdminProjectsController,
    AdminDashboardController,
    AdminTasksController,
    AdminSettingsController,
    AdminAuditLogsController,
    AdminStorageController,
  ],
  providers: [
    AdminService,
    AdminAuditService,
    AdminAuditLogsService,
    AdminStorageService,
    AdminTasksService,
    AdminSettingsService,
  ],
})
export class AdminModule {}
