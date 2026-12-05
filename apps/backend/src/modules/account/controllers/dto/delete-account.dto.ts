import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

// BetterAuth's own limit for a password.
const PASSWORD_MAX_LENGTH = 128;
const CONFIRMATION_MAX_LENGTH = 20;

// #307, ADR-0036: how the owner confirms the deletion. Which of the two the
// account needs is the service's call (GET /account/deletion says it); the
// account to delete is always the session's.
export class DeleteAccountDto {
  @ApiPropertyOptional({
    description: 'The current password, for an account that has one',
  })
  @IsOptional()
  @IsString()
  @MaxLength(PASSWORD_MAX_LENGTH)
  password?: string;

  @ApiPropertyOptional({
    description:
      'The word SMAZAT (or DELETE), for an account that signs in only with Google',
  })
  @IsOptional()
  @IsString()
  @MaxLength(CONFIRMATION_MAX_LENGTH)
  confirmation?: string;
}
