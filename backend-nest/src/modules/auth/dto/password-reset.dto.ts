import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

export const ForgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const VerifyResetTokenSchema = z.object({
  token: z.string().min(1),
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(1),
  new_password: z.string().min(6).max(200),
});

export class ForgotPasswordDto extends createZodDto(ForgotPasswordSchema) {}
export class VerifyResetTokenDto extends createZodDto(VerifyResetTokenSchema) {}
export class ResetPasswordDto extends createZodDto(ResetPasswordSchema) {}

export class ForgotPasswordResponseDto {
  @ApiProperty({ example: 'If the email exists, a reset link has been sent' })
  message!: string;
}

export class VerifyResetTokenResponseDto {
  @ApiProperty() valid!: boolean;
  @ApiProperty() user_id!: string;
  @ApiProperty({ nullable: true }) email!: string | null;
}

export class ResetPasswordResponseDto {
  @ApiProperty({ example: 'Password reset successful' }) message!: string;
  @ApiProperty() user_id!: string;
  @ApiProperty({ nullable: true }) email!: string | null;
}
