import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

export const RegisterSchema = z.object({
  username: z.string().min(3).max(64).regex(/^[a-zA-Z0-9_-]+$/, {
    message: 'Username may only contain letters, digits, underscores, and dashes',
  }),
  email: z.string().email().optional().nullable(),
  password: z.string().min(8).max(200),
});

export const LoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const RefreshSchema = z.object({
  refresh_token: z.string().min(1),
});

export class RegisterDto extends createZodDto(RegisterSchema) {}
export class LoginDto extends createZodDto(LoginSchema) {}
export class RefreshDto extends createZodDto(RefreshSchema) {}

export class UserPayloadDto {
  @ApiProperty() id!: string;
  @ApiProperty() username!: string;
  @ApiProperty({ nullable: true }) email!: string | null;
  @ApiProperty() is_active!: boolean;
  @ApiProperty() is_superuser!: boolean;
  @ApiProperty({ type: [String] }) roles!: string[];
  @ApiProperty({ type: [String] }) permissions!: string[];
}

export class AuthTokensDto {
  @ApiProperty() access_token!: string;
  @ApiProperty() refresh_token!: string;
  @ApiProperty() token_type!: 'bearer';
  @ApiProperty() expires_in!: number;
  @ApiProperty({ type: UserPayloadDto }) user!: UserPayloadDto;
}
