import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminUsersController } from './admin-users.controller';
import { AdminProjectsController } from './admin-projects.controller';
import { AdminDashboardController } from './admin-dashboard.controller';
import { AdminService } from './admin.service';
import { AdminAuditService } from './admin-audit.service';

@Module({
  imports: [AuthModule],
  controllers: [
    AdminUsersController,
    AdminProjectsController,
    AdminDashboardController,
  ],
  providers: [AdminService, AdminAuditService],
})
export class AdminModule {}
