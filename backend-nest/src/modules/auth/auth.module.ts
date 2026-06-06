import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UsersRepository } from './auth.repository';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PasswordResetService } from './password-reset.service';
import { EmailService } from './email.service';

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me';

@Module({
  imports: [
    JwtModule.register({
      secret: JWT_SECRET,
      signOptions: { algorithm: 'HS256' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, UsersRepository, PasswordResetService, EmailService, JwtAuthGuard],
  exports: [AuthService, UsersRepository, JwtAuthGuard, JwtModule],
})
export class AuthModule {}
